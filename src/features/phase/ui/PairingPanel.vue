<script setup lang="ts">
import { computed } from "vue";
import { ShieldQuestion, Waypoints } from "lucide-vue-next";
import type { DiversionResolution, PhaseIntel } from "../model/types";
import { diversionStatusLabels } from "../lib/labels";
import VerdictList from "./VerdictList.vue";

const props = defineProps<{
  intel: PhaseIntel;
  lastReroute?: DiversionResolution | null;
}>();

const matchedPairIds = computed(() => new Set(props.intel.inference.matches.map((pair) => pair.id)));
const freshReroute = computed(() => props.intel.resolution.status === "reroute");
const persistentReroute = computed(() => !freshReroute.value && props.lastReroute?.status === "reroute");
const showReroute = computed(() => freshReroute.value || persistentReroute.value);
const bannerClass = computed(() =>
  freshReroute.value ? "reroute" : persistentReroute.value ? "reroute persistent" : props.intel.resolution.status);
const bannerTitle = computed(() =>
  persistentReroute.value ? "上轮确认真实穿越 · 守卫已改道" : diversionStatusLabels[props.intel.resolution.status]);
const bannerSummary = computed(() =>
  persistentReroute.value && props.lastReroute ? props.lastReroute.summary : props.intel.resolution.summary);
const rerouteGuard = computed(() =>
  (freshReroute.value ? props.intel.resolution.guardId : props.lastReroute?.guardId) ?? null);
</script>

<template>
  <section class="status-section phase-panel" aria-labelledby="phase-pair-heading" data-pairing-panel>
    <div class="section-heading">
      <h2 id="phase-pair-heading"><Waypoints :size="15" />相位配对推断</h2>
      <span class="phase-counts" data-half-counts>
        A {{ intel.inference.primeCount }} · B {{ intel.inference.echoCount }} · 解释 {{ intel.inference.explainedHalves }} 半
      </span>
    </div>

    <p class="pairing-rule" data-pairing-rule>
      两层墙体分别裁切剪影与真人穿缝留下的半影，守卫只得到无身份半边和出现阶段。按旋转坐标归一化后，优先选取解释最多已见半边的配对；只有这些配对全部支持同一段真实穿越时才改道。
    </p>

    <div class="reroute-banner" :data-reroute="showReroute ? 'true' : 'false'"
      :data-resolution="freshReroute ? 'reroute' : intel.resolution.status"
      :data-persistent-reroute="persistentReroute || undefined"
      :class="bannerClass">
      <ShieldQuestion :size="16" />
      <div>
        <strong>{{ bannerTitle }}</strong>
        <p>{{ bannerSummary }}</p>
        <p v-if="persistentReroute" class="persistent-note">当前轮推断：{{ diversionStatusLabels[intel.resolution.status] }}</p>
        <p v-if="showReroute && rerouteGuard" class="reroute-guard" data-diverted-guard>
          守卫 <b>{{ rerouteGuard }}</b> 已改道前往截查点<template v-if="persistentReroute">（依据上一轮一致配对，行动持续中）</template>。
        </p>
      </div>
    </div>

    <div class="pairing-meta">
      <span>候选配对 <b>{{ intel.verdicts.length }}</b></span>
      <span>相符 <b>{{ intel.inference.candidates.length }}</b></span>
      <span>最大配对 <b data-max-pairs>{{ intel.inference.maxPairs }}</b></span>
      <span>未解释半边 <b>{{ intel.inference.unmatched.length }}</b></span>
    </div>

    <VerdictList :verdicts="intel.verdicts" :fragments="intel.fragments"
      :matched-pair-ids="matchedPairIds" :audits="intel.audits" />
  </section>
</template>
