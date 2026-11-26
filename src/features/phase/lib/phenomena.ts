import { addCell, directions, type Cell, type Direction } from "@/shared/grid";
import { isWalkable } from "@/features/map/lib/layout";
import type { Level } from "@/shared/world";
import type { Phenomenon, SilhouetteState } from "../model/types";

/** 出现 / 移动阶段编号：0 起影、1 穿行、2 落地。 */
export const PHASE_START = 0;
export const PHASE_CROSS = 1;
export const PHASE_LAND = 2;

export const THROW_RANGE = 4;

/** 沿朝向把剪影投到射程内最后一个可通行格（墙前落地）。 */
export function throwLanding(level: Level, origin: Cell, facing: Direction): Cell | null {
  const vector = directions[facing];
  let cursor = origin;
  let landing: Cell | null = null;
  for (let step = 0; step < THROW_RANGE; step++) {
    const next = addCell(cursor, vector);
    if (!isWalkable(level, next)) break;
    landing = next;
    cursor = next;
  }
  return landing;
}

export function createSilhouette(rootPrime: Cell, facingPrime: Direction, turn: number): SilhouetteState {
  return { id: "silhouette", root: rootPrime, facing: facingPrime, phase: PHASE_LAND, bornTurn: turn };
}

export function silhouettePhenomenon(silhouette: SilhouetteState): Phenomenon {
  return {
    id: silhouette.id,
    kind: "silhouette",
    sourceId: silhouette.id,
    root: silhouette.root,
    facing: silhouette.facing,
    phase: silhouette.phase,
    turn: silhouette.bornTurn
  };
}

export function crossingPhenomenon(input: {
  turn: number;
  seamId: string;
  rootPrime: Cell;
  facingPrime: Direction;
  carrierHasCore: boolean;
}): Phenomenon {
  return {
    id: `cross-t${input.turn}`,
    kind: "crossing",
    sourceId: "player",
    root: input.rootPrime,
    facing: input.facingPrime,
    phase: PHASE_CROSS,
    turn: input.turn,
    seamId: input.seamId,
    carrierHasCore: input.carrierHasCore
  };
}
