import type { Cell, Direction } from "@/shared/grid";

/** 与地图特性解耦的覆盖层视图模型，相位模块负责把领域数据适配成这些结构。 */
export interface MapSeamOverlay {
  readonly id: string;
  readonly cell: Cell;
  readonly label?: string;
}

export interface MapHalfOverlay {
  readonly id: string;
  readonly anchor: Cell;
  readonly side?: "left" | "right";
  readonly state?: "matched" | "unpaired";
  readonly phase?: number;
  readonly reasons?: readonly string[];
}

export interface MapMarkerOverlay {
  readonly id: string;
  readonly cell: Cell;
  readonly kind: "silhouette" | "projection" | "beacon";
  readonly facing?: Direction;
  readonly label?: string;
}
