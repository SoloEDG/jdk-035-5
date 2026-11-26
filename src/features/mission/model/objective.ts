import { sameCell, type Cell } from "@/shared/grid";
import type { Level, MissionPhase } from "@/shared/world";
import type { LayerId } from "@/features/phase/model/types";

export interface Objective {
  readonly phase: MissionPhase;
  readonly securedAt: number | null;
}

export interface ObjectiveOptions {
  /** 实体当前真实所在的相位层。核心只在表相层取得，撤离按当前层出口判定。 */
  readonly layer?: LayerId;
}

export function markObjective(
  level: Level,
  current: Objective,
  trace: readonly Cell[],
  caught: boolean,
  turn: number,
  options: ObjectiveOptions = {}
): Objective {
  if (caught) return { ...current, phase: "caught" };
  const layer = options.layer ?? "prime";
  let next = current;
  for (const cell of trace) {
    // 核心是实体携带物：只有真人在表相层踩到核心格才取得；剪影永不进入 trace。
    if (next.phase === "retrieve" && layer === "prime" && sameCell(cell, level.objective)) {
      next = { phase: "extract", securedAt: turn };
    }
    // 撤离只认真实实体当前落地的那一层的出口；旋转对应的另一层出口 / 剪影落点都不算。
    if (next.phase === "extract" && sameCell(cell, level.exit)) return { ...next, phase: "escaped" };
  }
  return next;
}

export const phaseLabels: Record<MissionPhase, string> = {
  retrieve: "目标待取得", extract: "前往撤离点", escaped: "撤离成功", caught: "行动中止"
};
