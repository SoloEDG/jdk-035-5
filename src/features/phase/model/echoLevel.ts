import type { Cell } from "@/shared/grid";
import type { Level, Terrain } from "@/shared/world";
import { archive } from "@/features/map/model/level";
import { createTransform, primeToEcho, rotateDirection } from "../lib/transform";
import type { SeamLink } from "./types";

/**
 * 相位层 B「逆旋回廊」。与表相层同为 18×12，坐标由 180° 旋转相连，
 * 但墙体是另一套相位构造 —— 因此同一物体在两层会得到不同的遮挡结果。
 */
const echoBlueprint = [
  "##################",
  "#E..............P#",
  "#....##..........#",
  "#.SS....MM.......#",
  "#........###.....#",
  "#...M.........SS.#",
  "#.......##...MM..#",
  "#..SS....#.......#",
  "#SS..........SS..#",
  "#...#........#...#",
  "#....M..~~~......#",
  "##################"
];

const terrainByCode: Record<string, Terrain> = {
  "#": "wall", "S": "shelf", "M": "metal", "~": "mat"
};

function findMarker(code: string): Cell {
  for (const [y, row] of echoBlueprint.entries()) {
    const x = row.indexOf(code);
    if (x >= 0) return { x, y };
  }
  throw new Error(`Missing echo marker: ${code}`);
}

const columns = echoBlueprint[0].length;
if (echoBlueprint.some((row) => row.length !== columns)) throw new Error("Echo map rows must have equal widths");

/** 两层之间的旋转坐标链接：180°。 */
export const phaseLink = createTransform(archive.columns, archive.rows, 2);

/** 相位缝：prime 格与它旋转后的 echo 格一一对应。 */
export const phaseSeams: readonly SeamLink[] = [
  { id: "α", label: "初隙", prime: { x: 8, y: 6 }, echo: primeToEcho({ x: 8, y: 6 }, phaseLink) },
  { id: "β", label: "回隙", prime: { x: 13, y: 3 }, echo: primeToEcho({ x: 13, y: 3 }, phaseLink) },
  { id: "γ", label: "深隙", prime: { x: 5, y: 9 }, echo: primeToEcho({ x: 5, y: 9 }, phaseLink) }
];

/** prime 格 -> 所在相位缝（若该格就是缝格）。 */
export function seamAt(cell: Cell, layer: "prime" | "echo"): SeamLink | null {
  return phaseSeams.find((seam) => {
    const candidate = layer === "prime" ? seam.prime : seam.echo;
    return candidate.x === cell.x && candidate.y === cell.y;
  }) ?? null;
}

export const echoArchive: Level = {
  name: "逆旋回廊",
  columns,
  rows: echoBlueprint.length,
  tiles: echoBlueprint.flatMap((row) => Array.from(row, (code) => terrainByCode[code] ?? "floor")),
  start: findMarker("P"),
  objective: { x: 3, y: 8 }, // 与表相核心 T=(14,3) 旋转对应：R180 -> (3,8)
  exit: findMarker("E"),
  // 守卫岗哨按同一旋转映射到相位层，作为双层遮挡 / 视野的对应传感器。
  routes: archive.routes.map((route) => ({
    id: route.id,
    label: route.label,
    facing: rotateDirection(route.facing, phaseLink.turns),
    points: route.points.map((point) => primeToEcho(point, phaseLink))
  }))
};

export function levelForLayer(layer: "prime" | "echo"): Level {
  return layer === "prime" ? archive : echoArchive;
}
