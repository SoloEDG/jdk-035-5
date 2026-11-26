import type { Cell } from "@/shared/grid";
import { halfAnchor, primeToEcho, rotateDirection } from "../lib/transform";
import { buildTraversalSegment } from "../lib/match";
import { PHASE_CROSS, PHASE_LAND } from "../lib/phenomena";
import { phaseLink, phaseSeams } from "./echoLevel";
import type {
  CrossingTruth,
  HalfFragment,
  HalfSide,
  LayerId,
  SourceRef
} from "./types";

function half(
  id: string,
  layer: LayerId,
  side: HalfSide,
  primeRoot: Cell,
  primeFacing: HalfFragment["facing"],
  phase: number
): HalfFragment {
  const root = layer === "prime" ? primeRoot : primeToEcho(primeRoot, phaseLink);
  const facing = layer === "prime" ? primeFacing : rotateDirection(primeFacing, phaseLink.turns);
  return { id, layer, side, root, anchor: halfAnchor(root, facing, side), facing, phase };
}

/** 直接构造一个 echo 片段，允许故意写错旋转结果以触发排除原因。 */
function echoHalfRaw(
  id: string,
  side: HalfSide,
  root: Cell,
  facing: HalfFragment["facing"],
  phase: number
): HalfFragment {
  return { id, layer: "echo", side, root, anchor: halfAnchor(root, facing, side), facing, phase };
}

function crossingFor(primeRoot: Cell, facing: HalfFragment["facing"], seamId: string, core = true): CrossingTruth {
  const segment = buildTraversalSegment(primeRoot, facing, PHASE_CROSS, phaseSeams);
  return { segmentKey: segment.key, seamId, turn: 1, phase: PHASE_CROSS, carrierHasCore: core };
}

export interface CasebookCase {
  id: string;
  title: string;
  point: string;
  fragments: HalfFragment[];
  crossings: CrossingTruth[];
  sourceIndex: Record<string, SourceRef>;
  /** 期望面板强调的结论，仅用于样式 / 自检。 */
  expected: "reroute" | "exclude" | "withhold";
}

function sourceIndexFor(groups: readonly { phenomenonId: string; sourceId: string; kind: "silhouette" | "crossing"; ids: readonly string[] }[]): Record<string, SourceRef> {
  const index: Record<string, SourceRef> = {};
  for (const group of groups) {
    for (const id of group.ids) {
      index[id] = { phenomenonId: group.phenomenonId, sourceId: group.sourceId, kind: group.kind };
    }
  }
  return index;
}

const seamAlpha = phaseSeams[0].prime; // (8,6)
const seamGamma = phaseSeams[2].prime; // (5,9)

export const phaseCasebook: readonly CasebookCase[] = [
  {
    id: "case-aligned",
    title: "同源穿缝 · 两半对应",
    point: "旋转后位置、方向、阶段全部相符，且确有真人穿缝 → 守卫改道。",
    expected: "reroute",
    fragments: [
      half("aligned-p-left", "prime", "left", seamAlpha, "east", PHASE_CROSS),
      half("aligned-e-right", "echo", "right", seamAlpha, "east", PHASE_CROSS)
    ],
    crossings: [crossingFor(seamAlpha, "east", "α")],
    sourceIndex: sourceIndexFor([
      { phenomenonId: "cross-1", sourceId: "player", kind: "crossing", ids: ["aligned-p-left", "aligned-e-right"] }
    ])
  },
  {
    id: "case-position",
    title: "旋转后位置不符",
    point: "echo 半边逆旋转后的锚点与 prime 对不上，该配对排除。",
    expected: "exclude",
    fragments: [
      half("pos-p", "prime", "left", { x: 5, y: 3 }, "east", PHASE_CROSS),
      // 正确应为 R180(5,3)=(12,8)，故意下移一格到 (12,9)
      echoHalfRaw("pos-e", "right", { x: 12, y: 9 }, "west", PHASE_CROSS)
    ],
    crossings: [],
    sourceIndex: {}
  },
  {
    id: "case-orientation",
    title: "方向不符",
    point: "位置与阶段一致，但旋转后的朝向不一致，该配对排除。",
    expected: "exclude",
    fragments: [
      half("dir-p", "prime", "left", { x: 7, y: 8 }, "south", PHASE_CROSS),
      // 正确朝向应为 north，故意写成 east
      echoHalfRaw("dir-e", "right", primeToEcho({ x: 7, y: 8 }, phaseLink), "east", PHASE_CROSS)
    ],
    crossings: [],
    sourceIndex: {}
  },
  {
    id: "case-phase",
    title: "出现阶段不符",
    point: "位置、方向都对，但一个出现在穿行阶段、另一个出现在落地阶段，排除。",
    expected: "exclude",
    fragments: [
      half("phase-p", "prime", "left", { x: 12, y: 2 }, "north", PHASE_CROSS),
      echoHalfRaw("phase-e", "right", primeToEcho({ x: 12, y: 2 }, phaseLink), "south", PHASE_LAND)
    ],
    crossings: [],
    sourceIndex: {}
  },
  {
    id: "case-mixed",
    title: "剪影与真人 · 不得凑对",
    point: "两组同源半边各自成立，却支持两段不同轨迹；解释最多半边的配对集合不连贯，守卫不改道。",
    expected: "withhold",
    fragments: [
      half("mix-s-p", "prime", "left", { x: 3, y: 3 }, "east", PHASE_LAND),
      half("mix-s-e", "echo", "right", { x: 3, y: 3 }, "east", PHASE_LAND),
      half("mix-c-p", "prime", "left", seamGamma, "east", PHASE_CROSS),
      half("mix-c-e", "echo", "right", seamGamma, "east", PHASE_CROSS)
    ],
    crossings: [crossingFor(seamGamma, "east", "γ")],
    sourceIndex: sourceIndexFor([
      { phenomenonId: "silhouette", sourceId: "silhouette", kind: "silhouette", ids: ["mix-s-p", "mix-s-e"] },
      { phenomenonId: "cross-1", sourceId: "player", kind: "crossing", ids: ["mix-c-p", "mix-c-e"] }
    ])
  }
];
