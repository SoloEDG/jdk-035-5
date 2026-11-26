import { sameCell, type Cell, type Direction } from "@/shared/grid";
import type { Command, Footstep, GuardPerception, RunEvent } from "@/shared/world";
import { archive } from "@/features/map";
import { createActor, resolveCommand, stances, type Actor } from "@/features/player";
import { advanceGuards, createGuards, respondToClues, type Guard } from "@/features/patrol";
import { measure } from "@/features/alert";
import { describeTurn, initialEvent, markObjective, type Objective } from "@/features/mission";
import {
  echoArchive,
  levelForLayer,
  phaseLink,
  phaseSeams,
  seamAt
} from "@/features/phase/model/echoLevel";
import { echoToPrime, otherLayer, rotateDirection, layerLabels } from "@/features/phase";
import {
  PHASE_CROSS,
  createSilhouette,
  crossingPhenomenon,
  silhouettePhenomenon,
  throwLanding
} from "@/features/phase";
import { buildTraversalSegment } from "@/features/phase";
import { emptyIntel, reconstructIntel } from "@/features/phase";
import type {
  CrossingTruth,
  DiversionResolution,
  PhaseIntel,
  Phenomenon,
  SilhouetteState
} from "@/features/phase";

export interface Session {
  readonly turn: number;
  readonly actor: Actor;
  readonly guards: readonly Guard[];
  readonly readings: readonly GuardPerception[];
  readonly objective: Objective;
  readonly log: readonly RunEvent[];
  readonly silhouette: SilhouetteState | null;
  readonly phase: PhaseIntel;
  readonly lastReroute: DiversionResolution | null;
}

export function startSession(): Session {
  return {
    turn: 0,
    actor: createActor(archive.start),
    guards: createGuards(archive),
    readings: [],
    objective: { phase: "retrieve", securedAt: null },
    log: [initialEvent],
    silhouette: null,
    phase: emptyIntel(phaseLink, phaseSeams),
    lastReroute: null
  };
}

function nearestGuardId(guards: readonly Guard[], target: Cell): string | null {
  let bestId: string | null = null;
  let bestDistance = Infinity;
  for (const guard of guards) {
    const distance = Math.abs(guard.cell.x - target.x) + Math.abs(guard.cell.y - target.y);
    if (distance < bestDistance || (distance === bestDistance && (bestId === null || guard.route.id < bestId))) {
      bestDistance = distance;
      bestId = guard.route.id;
    }
  }
  return bestId;
}

function coordinateLabel(cell: Cell): string {
  return `${String.fromCharCode(65 + cell.y)}${cell.x + 1}`;
}

export function applyCommand(session: Session, command: Command): Session {
  if (session.objective.phase === "escaped" || session.objective.phase === "caught") return session;

  const layer = session.actor.layer;
  const activeLevel = levelForLayer(layer);

  let actor: Actor = session.actor;
  let stepTrace: readonly Cell[] = [];
  let footsteps: readonly Footstep[] = [];
  let nextSilhouette = session.silhouette;
  let casted = false;
  let shifted: { seamId: string; primeRoot: Cell; primeFacing: Direction; fromLayer: typeof layer } | null = null;

  if (command.type === "shift") {
    const seam = seamAt(actor.cell, layer);
    if (!seam) return session;
    const oldFacing = actor.facing;
    const destination = layer === "prime" ? seam.echo : seam.prime;
    const newLayer = otherLayer(layer);
    const newFacing = layer === "prime"
      ? rotateDirection(oldFacing, phaseLink.turns)
      : rotateDirection(oldFacing, (4 - phaseLink.turns) % 4);
    const primeFacing = layer === "prime"
      ? oldFacing
      : rotateDirection(oldFacing, (4 - phaseLink.turns) % 4);
    actor = { ...actor, cell: destination, layer: newLayer, facing: newFacing };
    stepTrace = [destination];
    shifted = { seamId: seam.id, primeRoot: seam.prime, primeFacing, fromLayer: layer };
  } else if (command.type === "cast") {
    const direction = command.direction ?? actor.facing;
    // 前向被墙贴脸挡住时，剪影改为在实体当前格展开，保证投出动作总能生效。
    const landingLocal = throwLanding(activeLevel, actor.cell, direction) ?? actor.cell;
    const rootPrime = layer === "prime" ? landingLocal : echoToPrime(landingLocal, phaseLink);
    const facingPrime = layer === "prime"
      ? direction
      : rotateDirection(direction, (4 - phaseLink.turns) % 4);
    nextSilhouette = createSilhouette(rootPrime, facingPrime, session.turn + 1);
    casted = true;
    stepTrace = [actor.cell];
  } else {
    if (command.type !== "move" && command.type !== "wait") return session;
    // 物理守卫只在表相层占据格子；相位层移动不被表相守卫卡位。
    const occupied = layer === "prime" ? session.guards.map((guard) => guard.cell) : [];
    const movement = resolveCommand(activeLevel, actor, command, occupied);
    if (!movement) return session;
    actor = movement.actor;
    stepTrace = movement.crossed;
    footsteps = movement.footsteps;
  }

  const turn = session.turn + 1;
  const onPrime = actor.layer === "prime";

  const contactBefore = onPrime && session.guards.some((guard) => sameCell(guard.cell, actor.cell));
  const movedGuards = contactBefore ? session.guards : advanceGuards(archive, session.guards);
  const sensors = movedGuards.map((guard) => ({ id: guard.route.id, cell: guard.cell, facing: guard.facing }));
  // 进入相位层后，表相守卫失去物理视野 / 脚步声，暴露点自然衰减。
  const sightTrace = onPrime ? (stepTrace.length ? stepTrace : [actor.cell]) : [];
  const readings = measure(
    archive,
    sensors,
    sightTrace,
    onPrime ? footsteps : [],
    session.readings,
    stances[actor.stance].sightGain
  );
  const responded = respondToClues(movedGuards, readings);
  const identified = responded
    .filter((guard, index) => guard.mode === "investigate" && movedGuards[index].mode !== guard.mode)
    .map((guard) => guard.route.id);
  let guards = responded;

  // —— 相位半边观测 → 跨层配对推断 → 真实性校验 → 改道 ——
  const phenomena: Phenomenon[] = [];
  if (nextSilhouette) phenomena.push(silhouettePhenomenon(nextSilhouette));
  const crossings: CrossingTruth[] = [];
  if (shifted) {
    const carrierHasCore = session.objective.phase === "extract";
    phenomena.push(crossingPhenomenon({
      turn,
      seamId: shifted.seamId,
      rootPrime: shifted.primeRoot,
      facingPrime: shifted.primeFacing,
      carrierHasCore
    }));
    const segment = buildTraversalSegment(shifted.primeRoot, shifted.primeFacing, PHASE_CROSS, phaseSeams);
    crossings.push({ segmentKey: segment.key, seamId: shifted.seamId, turn, phase: PHASE_CROSS, carrierHasCore });
  }

  let phase: PhaseIntel = reconstructIntel({
    phenomena,
    primeLevel: archive,
    echoLevel: echoArchive,
    link: phaseLink,
    seams: phaseSeams,
    crossings
  });

  let lastReroute = session.lastReroute;
  if (phase.resolution.status === "reroute" && phase.resolution.target) {
    const target = phase.resolution.target;
    const guardId = nearestGuardId(guards, target);
    if (guardId) {
      guards = guards.map((guard) =>
        guard.route.id === guardId
          ? { ...guard, mode: "investigate" as const, target, searchLeft: 0 }
          : guard
      );
      const resolution: DiversionResolution = { ...phase.resolution, guardId };
      phase = { ...phase, resolution };
      lastReroute = resolution;
    }
  }

  const caught = contactBefore
    || (onPrime && guards.some((guard) => sameCell(guard.cell, actor.cell)))
    || readings.some((reading) => reading.points >= 100);

  const levelAfter = levelForLayer(actor.layer);
  const objectiveTrace = stepTrace.length ? stepTrace : [actor.cell];
  const objective = markObjective(levelAfter, session.objective, objectiveTrace, !!caught, turn, { layer: actor.layer });

  const baseLog = describeTurn({ turn, before: session.objective, after: objective, observations: readings, identified });
  const extra: RunEvent[] = [];
  if (casted) {
    extra.push({ turn, tone: "neutral", text: "投出两侧同步显形的剪影：守卫只能捡到无身份半边与出现阶段；剪影不携芯。" });
  }
  if (shifted) {
    const coreText = session.objective.phase === "extract" ? "实体携核心" : "实体未携核心";
    extra.push({
      turn,
      tone: session.objective.phase === "extract" ? "objective" : "neutral",
      text: `沿 ${shifted.seamId} 号相位缝${layerLabels[shifted.fromLayer]}→${layerLabels[actor.layer]}换层，${coreText}真实落地于 ${coordinateLabel(actor.cell)}。`
    });
    if (phase.resolution.status === "reroute" && phase.resolution.guardId) {
      extra.push({
        turn,
        tone: "alert",
        text: `双层半边配对一致且确认真实穿越，守卫 ${phase.resolution.guardId} 改道前往 ${coordinateLabel(phase.resolution.target ?? actor.cell)}。`
      });
    } else {
      extra.push({ turn, tone: "neutral", text: `相位推断：${phase.resolution.summary}` });
    }
  }

  const log = [...session.log, ...baseLog, ...extra].slice(-24);

  return {
    turn,
    actor,
    guards,
    readings,
    objective,
    log,
    silhouette: nextSilhouette,
    phase,
    lastReroute
  };
}
