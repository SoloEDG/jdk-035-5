<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef } from "vue";
import { Aperture, RotateCcw } from "lucide-vue-next";
import { archive, MapLegend, SceneMap } from "@/features/map";
import { keyboardIntent, PlayerControls } from "@/features/player";
import { PatrolPanel } from "@/features/patrol";
import { AlertPanel, visibleCells } from "@/features/alert";
import { EventLog, MissionPanel, phaseLabels } from "@/features/mission";
import type { Command, Stance } from "@/shared/world";
import {
  CasebookPanel,
  PairingPanel,
  PhaseBoard,
  PhaseControls,
  levelForLayer,
  phaseLink,
  phaseMapOverlays,
  primeToEcho,
  rotateDirection,
  seamAt
} from "@/features/phase";
import { applyCommand, startSession } from "./session";

const session = shallowRef(startSession());
const finished = computed(() => session.value.objective.phase === "escaped" || session.value.objective.phase === "caught");

const activeLevel = computed(() => levelForLayer(session.value.actor.layer));

const mapGuards = computed(() => {
  const layer = session.value.actor.layer;
  return session.value.guards.map((guard) => ({
    id: guard.route.id,
    cell: layer === "prime" ? guard.cell : primeToEcho(guard.cell, phaseLink),
    facing: layer === "prime" ? guard.facing : rotateDirection(guard.facing, phaseLink.turns),
    mode: guard.mode,
    target: layer === "prime" ? guard.target : null
  }));
});

const visibility = computed(() => visibleCells(activeLevel.value, mapGuards.value));

const mapOverlays = computed(() => phaseMapOverlays(session.value.actor.layer, session.value.phase, {
  silhouette: session.value.silhouette,
  actor: session.value.actor,
  link: phaseLink
}));

const canShift = computed(() => !!seamAt(session.value.actor.cell, session.value.actor.layer));
const divertedGuardId = computed(() => {
  const id = session.value.lastReroute?.guardId
    ?? (session.value.phase.resolution.status === "reroute" ? session.value.phase.resolution.guardId : null);
  if (!id) return null;
  // 守卫完成搜索、回到巡逻后，撤下“相位改道”标记。
  const guard = session.value.guards.find((item) => item.route.id === id);
  return guard && (guard.mode === "investigate" || guard.mode === "search") ? id : null;
});

function send(command: Command) {
  session.value = applyCommand(session.value, command);
}

function setStance(stance: Stance) {
  if (finished.value) return;
  session.value = { ...session.value, actor: { ...session.value.actor, stance } };
}

function onKeydown(event: KeyboardEvent) {
  const intent = keyboardIntent(event);
  if (!intent?.command && !intent?.stance) return;
  event.preventDefault();
  if (intent.command) send(intent.command);
  if (intent.stance) setStance(intent.stance);
}

onMounted(() => window.addEventListener("keydown", onKeydown));
onUnmounted(() => window.removeEventListener("keydown", onKeydown));
</script>

<template>
  <header class="masthead">
    <div class="masthead-inner">
      <div class="wordmark"><Aperture :size="23" /><span>NIGHT CIRCUIT</span><small>午夜回路 · 相位双链</small></div>
      <button class="reset" type="button" @click="session = startSession()"><RotateCcw :size="15" />重开</button>
    </div>
  </header>
  <main class="workspace">
    <div class="heading">
      <h1>{{ activeLevel.name }}</h1>
      <div class="heading-meta">
        <span class="layer-badge" :data-layer="session.actor.layer" data-phase-layer-heading>
          {{ session.actor.layer === 'prime' ? '表相层 A' : '相位层 B' }}
        </span>
        <span class="turn" data-turn>回合 <b>{{ String(session.turn).padStart(2, '0') }}</b></span>
      </div>
    </div>
    <div class="workspace-columns">
      <section class="board" aria-label="行动区">
        <SceneMap :level="activeLevel" :player="session.actor" :guards="mapGuards" :visibility="visibility"
          :secured="session.objective.securedAt !== null"
          :seams="mapOverlays.seams" :halves="mapOverlays.halves" :markers="mapOverlays.markers" />
        <MapLegend />
        <PlayerControls :actor="session.actor" :finished="finished" @command="send" @stance="setStance" />
        <PhaseControls :layer="session.actor.layer" :can-shift="canShift" :finished="finished"
          :has-silhouette="session.silhouette !== null" @shift="send({ type: 'shift' })"
          @cast="send({ type: 'cast' })" />
        <p v-if="!canShift && !finished" class="seam-hint" data-seam-hint>走到标有 <b>⇄</b> 的相位缝格后，按 Q 沿对应缝换层。</p>
        <p v-if="finished" class="outcome" :class="session.objective.phase" role="status">{{ phaseLabels[session.objective.phase] }}</p>

        <PhaseBoard :actor="session.actor" :guards="session.guards" :intel="session.phase"
          :silhouette="session.silhouette" :secured="session.objective.securedAt !== null" />
        <CasebookPanel />
      </section>
      <aside class="telemetry" aria-label="任务情报">
        <MissionPanel :objective="session.objective" />
        <AlertPanel :readings="session.readings" />
        <PairingPanel :intel="session.phase" :last-reroute="session.lastReroute" />
        <PatrolPanel :guards="session.guards" :diverted-guard-id="divertedGuardId" />
        <EventLog :events="session.log" />
      </aside>
    </div>
  </main>
</template>
