<script setup lang="ts">
import { computed } from "vue";
import { RotateCw } from "lucide-vue-next";
import { SceneMap } from "@/features/map";
import type { Guard } from "@/features/patrol";
import type { Actor } from "@/features/player";
import { echoArchive, phaseLink, phaseSeams } from "../model/echoLevel";
import { archive } from "@/features/map/model/level";
import { primeToEcho, rotateDirection, layerShortLabels } from "../lib/transform";
import { phaseMapOverlays } from "../lib/overlays";
import type { PhaseIntel, SilhouetteState } from "../model/types";

const props = defineProps<{
  actor: Actor;
  guards: readonly Guard[];
  intel: PhaseIntel;
  silhouette: SilhouetteState | null;
  secured: boolean;
}>();

const guardView = computed(() => props.guards.map((guard) => ({
  id: guard.route.id,
  cell: guard.cell,
  facing: guard.facing,
  mode: guard.mode,
  target: guard.target
})));

const echoGuardView = computed(() => props.guards.map((guard) => ({
  id: guard.route.id,
  cell: primeToEcho(guard.cell, phaseLink),
  facing: rotateDirection(guard.facing, phaseLink.turns),
  mode: guard.mode,
  target: null
})));

const primeOverlays = computed(() =>
  phaseMapOverlays("prime", props.intel, { silhouette: props.silhouette, actor: props.actor, link: phaseLink }));
const echoOverlays = computed(() =>
  phaseMapOverlays("echo", props.intel, { silhouette: props.silhouette, actor: props.actor, link: phaseLink }));

const primePlayer = computed(() => props.actor.layer === "prime" ? props.actor : null);
const echoPlayer = computed(() => props.actor.layer === "echo" ? props.actor : null);
const emptyVisibility = new Set<string>();
</script>

<template>
  <section class="phase-board" data-phase-board aria-labelledby="phase-board-heading">
    <div class="phase-board-head">
      <h2 id="phase-board-heading">相位双链图</h2>
      <span class="phase-link-hint"><RotateCw :size="13" />坐标 180° 旋转相连 · {{ phaseSeams.length }} 道对应相位缝</span>
    </div>
    <div class="phase-maps">
      <figure class="phase-map-column" data-phase-map="prime">
        <figcaption><i class="layer-dot prime" />{{ layerShortLabels.prime }} · {{ archive.name }}</figcaption>
        <SceneMap :level="archive" :player="primePlayer" :guards="guardView" :visibility="emptyVisibility"
          :secured="secured" :seams="primeOverlays.seams" :halves="primeOverlays.halves"
          :markers="primeOverlays.markers" compact />
      </figure>
      <figure class="phase-map-column" data-phase-map="echo">
        <figcaption><i class="layer-dot echo" />{{ layerShortLabels.echo }} · {{ echoArchive.name }}</figcaption>
        <SceneMap :level="echoArchive" :player="echoPlayer" :guards="echoGuardView" :visibility="emptyVisibility"
          :secured="secured" :seams="echoOverlays.seams" :halves="echoOverlays.halves"
          :markers="echoOverlays.markers" compact />
      </figure>
    </div>
    <p class="phase-board-note">
      <span><i class="half-key matched" />已配对半边</span>
      <span><i class="half-key unpaired" />未对上的半边</span>
      <span><b class="reason-key">位/向/阶</b>该半边曾因位置、方向或阶段不符被排除</span>
    </p>
  </section>
</template>
