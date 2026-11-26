import { directions, sameCell, type Cell } from "@/shared/grid";
import { echoToPrime, rotateDirection } from "./transform";
import type {
  CrossingTruth,
  DiversionResolution,
  HalfFragment,
  InferenceResult,
  MismatchReason,
  PairVerdict,
  PhaseTransform,
  SeamLink,
  SourceAudit,
  SourceRef,
  TraversalSegment
} from "../model/types";

/** 由 prime 归一化的根 / 朝向 / 阶段构造一段“穿越片段”和稳定键。 */
export function buildTraversalSegment(
  root: Cell,
  facing: HalfFragment["facing"],
  phase: number,
  seams: readonly SeamLink[]
): TraversalSegment {
  const vector = directions[facing];
  const from: Cell = { x: root.x - vector.x, y: root.y - vector.y };
  const seam = seams.find((candidate) =>
    (sameCell(candidate.prime, root) || sameCell(candidate.prime, from))
  ) ?? null;
  const seamId = seam?.id ?? null;
  const key = `${seamId ?? "edge"}@${from.x},${from.y}>${root.x},${root.y}#${facing}:p${phase}`;
  return { key, seamId, from, to: root, facing, phase };
}

function verdictFor(
  prime: HalfFragment,
  echo: HalfFragment,
  link: PhaseTransform,
  seams: readonly SeamLink[]
): PairVerdict {
  const normalizedEchoRoot = echoToPrime(echo.root, link);
  const normalizedEchoFacing = rotateDirection(echo.facing, (4 - link.turns) % 4);

  const positionMatch = sameCell(normalizedEchoRoot, prime.root);
  const orientationMatch = normalizedEchoFacing === prime.facing;
  const phaseMatch = echo.phase === prime.phase;

  const reasons: MismatchReason[] = [];
  if (!positionMatch) reasons.push("position");
  if (!orientationMatch) reasons.push("orientation");
  if (!phaseMatch) reasons.push("phase");

  const compatible = reasons.length === 0;
  return {
    id: `${prime.id}__${echo.id}`,
    primeId: prime.id,
    echoId: echo.id,
    compatible,
    reasons,
    normalizedEchoRoot,
    normalizedEchoFacing,
    segment: compatible ? buildTraversalSegment(prime.root, prime.facing, prime.phase, seams) : null
  };
}

/**
 * 确定性的二分图最大匹配（Kuhn 增广路）。
 * 目标是让“被解释的已见半边”数量最大（每对解释两条半边）。
 */
function maximumMatching(
  prime: readonly HalfFragment[],
  echo: readonly HalfFragment[],
  edges: readonly PairVerdict[]
): PairVerdict[] {
  const primeIndex = new Map(prime.map((fragment, index) => [fragment.id, index]));
  const echoIndex = new Map(echo.map((fragment, index) => [fragment.id, index]));
  const verdictAt: (PairVerdict | null)[][] =
    Array.from({ length: prime.length }, () => Array<PairVerdict | null>(echo.length).fill(null));
  const adjacency: number[][] = prime.map(() => []);

  for (const edge of edges) {
    const pi = primeIndex.get(edge.primeId);
    const ei = echoIndex.get(edge.echoId);
    if (pi === undefined || ei === undefined || !edge.compatible) continue;
    verdictAt[pi][ei] = edge;
    adjacency[pi].push(ei);
  }
  adjacency.forEach((list) => list.sort((a, b) => echo[a].id.localeCompare(echo[b].id)));

  const matchRight = new Array<number>(echo.length).fill(-1);
  const augment = (u: number, seen: boolean[]): boolean => {
    for (const v of adjacency[u]) {
      if (seen[v]) continue;
      seen[v] = true;
      if (matchRight[v] === -1 || augment(matchRight[v], seen)) {
        matchRight[v] = u;
        return true;
      }
    }
    return false;
  };

  for (let u = 0; u < prime.length; u++) augment(u, new Array(echo.length).fill(false));

  const matched: PairVerdict[] = [];
  for (let v = 0; v < echo.length; v++) {
    const u = matchRight[v];
    if (u >= 0) {
      const verdict = verdictAt[u][v];
      if (verdict) matched.push(verdict);
    }
  }
  return matched.sort((a, b) => a.id.localeCompare(b.id));
}

function complementarySides(matches: readonly PairVerdict[], byId: ReadonlyMap<string, HalfFragment>): number {
  return matches.filter((pair) => byId.get(pair.primeId)?.side !== byId.get(pair.echoId)?.side).length;
}

/**
 * 推断两层仍能相互对应的观察片段。
 * 1) 枚举所有跨层配对并给出相符性 / 排除原因；
 * 2) 取解释最多半边的最大匹配；
 * 3) 若存在某个“单一段”的匹配也能达到同样的最大配对数，优先采用它
 *    —— 此时所有入选配对都支持同一段穿越（连贯）；
 *    否则最大解释必然混用了多段 / 多个物体，判定为不连贯，不据此改道。
 */
export function evaluatePairings(
  fragments: readonly HalfFragment[],
  link: PhaseTransform,
  seams: readonly SeamLink[]
): InferenceResult {
  const prime = fragments.filter((f) => f.layer === "prime").sort((a, b) => a.id.localeCompare(b.id));
  const echo = fragments.filter((f) => f.layer === "echo").sort((a, b) => a.id.localeCompare(b.id));
  const byId = new Map(fragments.map((fragment) => [fragment.id, fragment]));

  const verdicts: PairVerdict[] = [];
  for (const p of prime) for (const e of echo) verdicts.push(verdictFor(p, e, link, seams));
  const candidates = verdicts.filter((v) => v.compatible);

  const globalMatches = maximumMatching(prime, echo, candidates);
  const maxPairs = globalMatches.length;

  let matches = globalMatches;
  let coherent = false;
  let coherentSegment: TraversalSegment | null = null;

  if (maxPairs > 0) {
    const bySegment = new Map<string, { segment: TraversalSegment; edges: PairVerdict[] }>();
    for (const edge of candidates) {
      const segment = edge.segment;
      if (!segment) continue;
      const group = bySegment.get(segment.key) ?? { segment, edges: [] };
      group.edges.push(edge);
      bySegment.set(segment.key, group);
    }

    const coherentCandidates = [...bySegment.values()]
      .map((group) => ({ group, matching: maximumMatching(prime, echo, group.edges) }))
      .filter((entry) => entry.matching.length === maxPairs)
      .sort((a, b) => {
        const sideDelta = complementarySides(b.matching, byId) - complementarySides(a.matching, byId);
        if (sideDelta !== 0) return sideDelta;
        return a.group.segment.key.localeCompare(b.group.segment.key);
      });

    if (coherentCandidates.length > 0) {
      const best = coherentCandidates[0];
      matches = best.matching;
      coherent = true;
      coherentSegment = best.group.segment;
    }
  }

  const matchedFragmentIds = new Set<string>(matches.flatMap((pair) => [pair.primeId, pair.echoId]));
  const unmatched = fragments.map((f) => f.id).filter((id) => !matchedFragmentIds.has(id)).sort();

  return {
    primeCount: prime.length,
    echoCount: echo.length,
    verdicts,
    candidates,
    matches,
    matchedFragmentIds,
    unmatched,
    maxPairs,
    explainedHalves: matchedFragmentIds.size,
    coherent,
    coherentSegment
  };
}

/** 地面真相对账：指出哪些配对其实跨越了不同物体（守卫推理时不使用）。 */
export function auditSources(
  matches: readonly PairVerdict[],
  sourceIndex: Readonly<Record<string, SourceRef>>
): SourceAudit[] {
  return matches.map((pair) => {
    const primeSource = sourceIndex[pair.primeId] ?? null;
    const echoSource = sourceIndex[pair.echoId] ?? null;
    const sameSource = !!primeSource && !!echoSource && primeSource.phenomenonId === echoSource.phenomenonId;
    return {
      pairId: pair.id,
      sameSource,
      crossObject: !sameSource,
      primeKind: primeSource?.kind ?? null,
      echoKind: echoSource?.kind ?? null,
      primeSourceId: primeSource?.sourceId ?? null,
      echoSourceId: echoSource?.sourceId ?? null
    };
  });
}

/**
 * 只有当最大配对集合连贯地支持“同一段”，且该段确有真人穿缝的地面真值时，
 * 才下达守卫改道指令。纯剪影即使被完整拼合也过不了真实性校验。
 */
export function resolveDiversion(
  inference: InferenceResult,
  crossings: readonly CrossingTruth[]
): DiversionResolution {
  if (inference.matches.length === 0) {
    return {
      status: "idle",
      segment: null,
      target: null,
      crossing: null,
      guardId: null,
      summary: inference.verdicts.length === 0
        ? "双层尚无半边观察。"
        : "没有任何跨层半边能够对应。"
    };
  }

  if (!inference.coherent || !inference.coherentSegment) {
    return {
      status: "withhold-incoherent",
      segment: null,
      target: null,
      crossing: null,
      guardId: null,
      summary: "最多半边的配对集合跨越了不止一段轨迹，不能把不同物体的半边凑成发现，守卫不改道。"
    };
  }

  const segment = inference.coherentSegment;
  const crossing = crossings.find((item) => item.segmentKey === segment.key) ?? null;
  if (!crossing) {
    return {
      status: "withhold-unreal",
      segment,
      target: null,
      crossing: null,
      guardId: null,
      summary: "两层半边可以拼合同一段轨迹，但该段只有剪影、没有真实实体穿缝；剪影不携芯，守卫不改道。"
    };
  }

  return {
    status: "reroute",
    segment,
    target: segment.to,
    crossing,
    guardId: null,
    summary: "双层配对全部支持同一段真实穿越，守卫改道前往截查。"
  };
}
