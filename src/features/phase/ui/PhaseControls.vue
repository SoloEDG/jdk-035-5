<script setup lang="ts">
import { ArrowLeftRight, Ghost } from "lucide-vue-next";
import type { LayerId } from "../model/types";
import { layerShortLabels } from "../lib/transform";

defineProps<{
  layer: LayerId;
  canShift: boolean;
  finished: boolean;
  hasSilhouette: boolean;
}>();
const emit = defineEmits<{ shift: []; cast: [] }>();
</script>

<template>
  <fieldset class="phase-controls" :disabled="finished" aria-label="相位行动">
    <button type="button" class="phase-button shift" data-action="phase-shift"
      :disabled="finished || !canShift" :aria-pressed="false"
      :title="canShift ? `沿当前相位缝换层 (Q)` : '需要站在相位缝格（⇄）上才能换层'">
      <ArrowLeftRight :size="15" />
      沿相位缝换层
      <kbd>Q</kbd>
    </button>
    <button type="button" class="phase-button cast" data-action="cast-silhouette"
      :disabled="finished" :aria-pressed="hasSilhouette"
      title="沿当前朝向投出两侧可见的剪影 (F)，剪影不携芯">
      <Ghost :size="15" />
      {{ hasSilhouette ? '重投剪影' : '投出剪影' }}
      <kbd>F</kbd>
    </button>
    <span class="phase-layer-tag" :data-phase-layer="layer">当前 · {{ layerShortLabels[layer] }}</span>
  </fieldset>
</template>
