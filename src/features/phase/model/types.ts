import type { Cell, Direction } from "@/shared/grid";

/** 相位层：表相 A（prime）与相位 B（echo），由旋转坐标相连。 */
export type LayerId = "prime" | "echo";

/** 一个无身份半边在其所属物体上的左右位置（相对移动方向）。 */
export type HalfSide = "left" | "right";

/** 配对被排除的三类原因：旋转后位置 / 方向 / 出现阶段不符。 */
export type MismatchReason = "position" | "orientation" | "phase";

/** prime -> echo 的顺时针直角旋转链接。 */
export interface PhaseTransform {
  readonly turns: 0 | 1 | 2 | 3;
  readonly primeColumns: number;
  readonly primeRows: number;
  readonly echoColumns: number;
  readonly echoRows: number;
}

/** 一对旋转对应的相位缝。 */
export interface SeamLink {
  readonly id: string;
  readonly label: string;
  readonly prime: Cell;
  readonly echo: Cell;
}

/**
 * 守卫拿到的“无身份半边”观察片段。
 * 这里刻意不包含任何来源 / 身份字段 —— 守卫无法分辨它来自剪影还是真人。
 * root 是物体的共同锚点（本层坐标），anchor 是该半边实际露出的格子。
 */
export interface HalfFragment {
  readonly id: string;
  readonly layer: LayerId;
  readonly side: HalfSide;
  readonly root: Cell;
  readonly anchor: Cell;
  readonly facing: Direction;
  readonly phase: number;
}

/** 一段可被证据支持的“真实穿越”有向片段（统一归一化到 prime 坐标）。 */
export interface TraversalSegment {
  readonly key: string;
  readonly seamId: string | null;
  readonly from: Cell;
  readonly to: Cell;
  readonly facing: Direction;
  readonly phase: number;
}

export interface PairVerdict {
  readonly id: string;
  readonly primeId: string;
  readonly echoId: string;
  readonly compatible: boolean;
  readonly reasons: readonly MismatchReason[];
  /** 归一化后用于比较的期望值，供地图 / 面板解释。 */
  readonly normalizedEchoRoot: Cell;
  readonly normalizedEchoFacing: Direction;
  readonly segment: TraversalSegment | null;
}

export interface InferenceResult {
  readonly primeCount: number;
  readonly echoCount: number;
  readonly verdicts: readonly PairVerdict[];
  readonly candidates: readonly PairVerdict[];
  /** 优先解释最多已见半边后选出的最大配对集合。 */
  readonly matches: readonly PairVerdict[];
  readonly matchedFragmentIds: ReadonlySet<string>;
  readonly unmatched: readonly string[];
  readonly maxPairs: number;
  readonly explainedHalves: number;
  /** 最大配对集合中的配对是否全部支持同一段穿越。 */
  readonly coherent: boolean;
  readonly coherentSegment: TraversalSegment | null;
}

/** 模拟侧才掌握的真相来源；推理器与守卫都不会读取它。 */
export type PhenomenonKind = "silhouette" | "crossing";

export interface Phenomenon {
  readonly id: string;
  readonly kind: PhenomenonKind;
  readonly sourceId: string;
  /** 统一使用 prime 归一化坐标与方向。 */
  readonly root: Cell;
  readonly facing: Direction;
  readonly phase: number;
  readonly turn: number;
  readonly seamId?: string | null;
  readonly carrierHasCore?: boolean;
}

export interface SourceRef {
  readonly phenomenonId: string;
  readonly sourceId: string;
  readonly kind: PhenomenonKind;
}

export interface HalfOcclusion {
  readonly phenomenonId: string;
  readonly layer: LayerId;
  readonly side: HalfSide;
  readonly anchor: Cell;
  readonly visible: boolean;
  /** 遮住该半边的墙 / 架格子；越界时为边界外格子。 */
  readonly cover: Cell | null;
}

export interface SourceAudit {
  readonly pairId: string;
  readonly sameSource: boolean;
  readonly crossObject: boolean;
  readonly primeKind: PhenomenonKind | null;
  readonly echoKind: PhenomenonKind | null;
  readonly primeSourceId: string | null;
  readonly echoSourceId: string | null;
}

/** 真人穿缝的地面真值，用于最终确认“同一段真实穿越”。 */
export interface CrossingTruth {
  readonly segmentKey: string;
  readonly seamId: string;
  readonly turn: number;
  readonly phase: number;
  readonly carrierHasCore: boolean;
}

export type DiversionStatus =
  | "idle"
  | "reroute"
  | "withhold-incoherent"
  | "withhold-unreal";

export interface DiversionResolution {
  readonly status: DiversionStatus;
  readonly segment: TraversalSegment | null;
  readonly target: Cell | null;
  readonly crossing: CrossingTruth | null;
  readonly guardId: string | null;
  readonly summary: string;
}

export interface PhaseIntel {
  readonly fragments: readonly HalfFragment[];
  readonly occlusion: readonly HalfOcclusion[];
  readonly sourceIndex: Readonly<Record<string, SourceRef>>;
  readonly verdicts: readonly PairVerdict[];
  readonly inference: InferenceResult;
  readonly audits: readonly SourceAudit[];
  readonly resolution: DiversionResolution;
}

export interface SilhouetteState {
  readonly id: string;
  readonly root: Cell;
  readonly facing: Direction;
  readonly phase: number;
  readonly bornTurn: number;
}

/** 移动 / 出现阶段：起影、穿行、落地。 */
export const movePhaseLabels = ["起影", "穿行", "落地"] as const;
