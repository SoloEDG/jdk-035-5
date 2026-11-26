import type { Cell } from "@/shared/grid";
import { counterpart, primeToEcho, rotateDirection } from "./transform";
import { phaseSeams } from "../model/echoLevel";
import { movePhaseLabels, type LayerId, type PhaseIntel, type SilhouetteState } from "../model/types";
import type { Actor } from "@/features/player";
import type { MapHalfOverlay, MapMarkerOverlay, MapSeamOverlay } from "@/features/map/model/overlays";

export interface PhaseOverlays {
  seams: MapSeamOverlay[];
  halves: MapHalfOverlay[];
  markers: MapMarkerOverlay[];
}

/** 把相位推断结果适配成某一层 SceneMap 能渲染的通用覆盖物。 */
export function phaseMapOverlays(
  layer: LayerId,
  intel: PhaseIntel,
  options: { silhouette?: SilhouetteState | null; actor?: Actor | null; link: Parameters<typeof primeToEcho>[1] }
): PhaseOverlays {
  const seams: MapSeamOverlay[] = phaseSeams.map((seam) => ({
    id: seam.id,
    label: seam.label,
    cell: layer === "prime" ? seam.prime : seam.echo
  }));

  const halves: MapHalfOverlay[] = intel.fragments
    .filter((fragment) => fragment.layer === layer)
    .map((fragment) => {
      const reasons = new Set<string>();
      for (const verdict of intel.verdicts) {
        if (verdict.compatible) continue;
        if (verdict.primeId === fragment.id || verdict.echoId === fragment.id) {
          verdict.reasons.forEach((reason) => reasons.add(reason));
        }
      }
      return {
        id: fragment.id,
        anchor: fragment.anchor,
        side: fragment.side,
        phase: fragment.phase,
        state: intel.inference.matchedFragmentIds.has(fragment.id) ? "matched" : "unpaired",
        reasons: [...reasons]
      };
    });

  const markers: MapMarkerOverlay[] = [];

  if (options.silhouette) {
    const sil = options.silhouette;
    const cell: Cell = layer === "prime" ? sil.root : primeToEcho(sil.root, options.link);
    const facing = layer === "prime" ? sil.facing : rotateDirection(sil.facing, options.link.turns);
    markers.push({ id: "silhouette", cell, kind: "silhouette", facing, label: "剪影" });
  }

  const actor = options.actor ?? null;
  if (actor && actor.layer !== layer) {
    markers.push({
      id: "projection",
      cell: counterpart(actor.cell, actor.layer, options.link),
      kind: "projection",
      facing: layer === "prime"
        ? rotateDirection(actor.facing, (4 - options.link.turns) % 4)
        : rotateDirection(actor.facing, options.link.turns),
      label: "坐标投影"
    });
  }

  if (intel.resolution.status === "reroute" && intel.resolution.target) {
    const target = intel.resolution.target;
    markers.push({
      id: "reroute-beacon",
      cell: layer === "prime" ? target : primeToEcho(target, options.link),
      kind: "beacon",
      label: "改道点"
    });
  }

  return { seams, halves, markers };
}

export function phaseLabel(phase: number): string {
  return movePhaseLabels[phase] ?? `阶段${phase}`;
}
