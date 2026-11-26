import type { Level } from "@/shared/world";
import { collectObservations } from "./occlusion";
import { auditSources, evaluatePairings, resolveDiversion } from "./match";
import type {
  CrossingTruth,
  PhaseIntel,
  PhaseTransform,
  Phenomenon,
  SeamLink
} from "../model/types";

export function reconstructIntel(input: {
  phenomena: readonly Phenomenon[];
  primeLevel: Level;
  echoLevel: Level;
  link: PhaseTransform;
  seams: readonly SeamLink[];
  crossings: readonly CrossingTruth[];
}): PhaseIntel {
  const observation = collectObservations(input.phenomena, input.primeLevel, input.echoLevel, input.link);
  const inference = evaluatePairings(observation.fragments, input.link, input.seams);
  const audits = auditSources(inference.matches, observation.sourceIndex);
  const resolution = resolveDiversion(inference, input.crossings);
  return {
    fragments: observation.fragments,
    occlusion: observation.occlusion,
    sourceIndex: observation.sourceIndex,
    verdicts: inference.verdicts,
    inference,
    audits,
    resolution
  };
}

export function emptyIntel(link: PhaseTransform, seams: readonly SeamLink[]): PhaseIntel {
  const inference = evaluatePairings([], link, seams);
  return {
    fragments: [],
    occlusion: [],
    sourceIndex: {},
    verdicts: [],
    inference,
    audits: [],
    resolution: resolveDiversion(inference, [])
  };
}
