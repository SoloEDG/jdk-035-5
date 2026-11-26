export type {
  LayerId,
  HalfSide,
  MismatchReason,
  PhaseTransform,
  SeamLink,
  HalfFragment,
  TraversalSegment,
  PairVerdict,
  InferenceResult,
  Phenomenon,
  PhenomenonKind,
  SourceRef,
  HalfOcclusion,
  SourceAudit,
  CrossingTruth,
  DiversionResolution,
  DiversionStatus,
  PhaseIntel,
  SilhouetteState
} from "./model/types";
export { movePhaseLabels } from "./model/types";
export {
  phaseLink,
  phaseSeams,
  echoArchive,
  levelForLayer,
  seamAt
} from "./model/echoLevel";
export {
  otherLayer,
  layerLabels,
  layerShortLabels,
  createTransform,
  primeToEcho,
  echoToPrime,
  counterpart,
  rotateDirection,
  halfAnchor
} from "./lib/transform";
export { evaluatePairings, resolveDiversion, buildTraversalSegment, auditSources } from "./lib/match";
export { collectObservations } from "./lib/occlusion";
export { reconstructIntel, emptyIntel } from "./lib/reconstruct";
export {
  PHASE_START,
  PHASE_CROSS,
  PHASE_LAND,
  THROW_RANGE,
  throwLanding,
  createSilhouette,
  silhouettePhenomenon,
  crossingPhenomenon
} from "./lib/phenomena";
export { phaseCasebook } from "./model/casebook";
export { phaseMapOverlays, phaseLabel } from "./lib/overlays";
export { mismatchReasonLabels, mismatchReasonShort, diversionStatusLabels } from "./lib/labels";
export { default as PhaseBoard } from "./ui/PhaseBoard.vue";
export { default as PairingPanel } from "./ui/PairingPanel.vue";
export { default as CasebookPanel } from "./ui/CasebookPanel.vue";
export { default as PhaseControls } from "./ui/PhaseControls.vue";
