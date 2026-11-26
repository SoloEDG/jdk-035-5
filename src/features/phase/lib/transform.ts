import type { Cell, Direction } from "@/shared/grid";
import type { LayerId, PhaseTransform } from "../model/types";

export const LAYER_A: LayerId = "prime";
export const LAYER_B: LayerId = "echo";

export function otherLayer(layer: LayerId): LayerId {
  return layer === "prime" ? "echo" : "prime";
}

export const layerLabels: Record<LayerId, string> = {
  prime: "表相层 A",
  echo: "相位层 B"
};

export const layerShortLabels: Record<LayerId, string> = {
  prime: "A · 表相",
  echo: "B · 相位"
};

/**
 * 在源网格（宽 W、高 H）上把格子按顺时针 quarterTurns 个直角旋转。
 * 0: (x,y)->(x,y)
 * 1: 90°CW  (x,y)->(H-1-y, x)，目标尺寸 H × W
 * 2: 180°   (x,y)->(W-1-x, H-1-y)，目标尺寸 W × H
 * 3: 270°CW (x,y)->(y, W-1-x)，目标尺寸 H × W
 */
export function rotateCell(cell: Cell, quarterTurns: number, width: number, height: number): Cell {
  const k = ((quarterTurns % 4) + 4) % 4;
  const { x, y } = cell;
  if (k === 1) return { x: height - 1 - y, y: x };
  if (k === 2) return { x: width - 1 - x, y: height - 1 - y };
  if (k === 3) return { x: y, y: width - 1 - x };
  return { x, y };
}

const facingOrder: readonly Direction[] = ["north", "east", "south", "west"];

/** 旋转方向（顺时针 quarterTurns 个直角）。 */
export function rotateDirection(facing: Direction, quarterTurns: number): Direction {
  const k = ((quarterTurns % 4) + 4) % 4;
  const index = facingOrder.indexOf(facing);
  return facingOrder[(index + k) % 4];
}

export function createTransform(columns: number, rows: number, turns: 0 | 1 | 2 | 3 = 2): PhaseTransform {
  const swapped = turns === 1 || turns === 3;
  return {
    turns,
    primeColumns: columns,
    primeRows: rows,
    echoColumns: swapped ? rows : columns,
    echoRows: swapped ? columns : rows
  };
}

export function primeToEcho(cell: Cell, link: PhaseTransform): Cell {
  return rotateCell(cell, link.turns, link.primeColumns, link.primeRows);
}

export function echoToPrime(cell: Cell, link: PhaseTransform): Cell {
  // 逆旋转：以 echo 尺寸为源，旋转 (4 - turns)。
  return rotateCell(cell, (4 - link.turns) % 4, link.echoColumns, link.echoRows);
}

export function counterpart(cell: Cell, from: LayerId, link: PhaseTransform): Cell {
  return from === "prime" ? primeToEcho(cell, link) : echoToPrime(cell, link);
}

/** 视觉上“相对朝向的左手边”偏移（屏幕坐标 y 向下）。 */
export function leftVector(facing: Direction): Cell {
  // dir=(dx,dy) -> 左手垂直向量 (dy,-dx)
  const map: Record<Direction, Cell> = {
    east: { x: 0, y: -1 },
    north: { x: -1, y: 0 },
    west: { x: 0, y: 1 },
    south: { x: 1, y: 0 }
  };
  return map[facing];
}

export function rightVector(facing: Direction): Cell {
  const left = leftVector(facing);
  return { x: -left.x, y: -left.y };
}

export function halfAnchor(root: Cell, facing: Direction, side: "left" | "right"): Cell {
  const offset = side === "left" ? leftVector(facing) : rightVector(facing);
  return { x: root.x + offset.x, y: root.y + offset.y };
}
