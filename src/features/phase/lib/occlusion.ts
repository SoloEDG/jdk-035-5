import { terrainAt } from "@/features/map/lib/layout";
import { terrainRules } from "@/features/map/model/terrain";
import type { Level } from "@/shared/world";
import { halfAnchor, primeToEcho, rotateDirection } from "./transform";
import type {
  HalfFragment,
  HalfOcclusion,
  Phenomenon,
  SourceRef
} from "../model/types";

export interface ObservationResult {
  readonly fragments: HalfFragment[];
  readonly occlusion: HalfOcclusion[];
  readonly sourceIndex: Record<string, SourceRef>;
}

const sides = ["left", "right"] as const;
const layers = ["prime", "echo"] as const;

/**
 * 从两层各自的墙体遮挡结果生成守卫能拿到的“无身份半边”。
 * 同一个现象在 A/B 两层有旋转对应的根与朝向，但因为两层墙体不同，
 * 露出的半边可能不同。来源身份只写进 sourceIndex（模拟真相），
 * 不会进入 HalfFragment —— 守卫看到的片段没有身份。
 */
export function collectObservations(
  phenomena: readonly Phenomenon[],
  primeLevel: Level,
  echoLevel: Level,
  link: Parameters<typeof primeToEcho>[1]
): ObservationResult {
  const fragments: HalfFragment[] = [];
  const occlusion: HalfOcclusion[] = [];
  const sourceIndex: Record<string, SourceRef> = {};

  for (const phenomenon of phenomena) {
    for (const layer of layers) {
      const level = layer === "prime" ? primeLevel : echoLevel;
      const root = layer === "prime"
        ? phenomenon.root
        : primeToEcho(phenomenon.root, link);
      const facing = layer === "prime"
        ? phenomenon.facing
        : rotateDirection(phenomenon.facing, link.turns);

      for (const side of sides) {
        const anchor = halfAnchor(root, facing, side);
        const terrain = terrainAt(level, anchor);
        const visible = !terrainRules[terrain].opaque;
        occlusion.push({
          phenomenonId: phenomenon.id,
          layer,
          side,
          anchor,
          visible,
          cover: visible ? null : anchor
        });
        if (!visible) continue;

        const id = `${phenomenon.id}:${layer}:${side}`;
        fragments.push({ id, layer, side, root, anchor, facing, phase: phenomenon.phase });
        sourceIndex[id] = {
          phenomenonId: phenomenon.id,
          sourceId: phenomenon.sourceId,
          kind: phenomenon.kind
        };
      }
    }
  }

  return { fragments, occlusion, sourceIndex };
}
