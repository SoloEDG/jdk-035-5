<script setup lang="ts">
import { auditSources, evaluatePairings, resolveDiversion } from "../lib/match";
import { phaseLink, phaseSeams } from "../model/echoLevel";
import { phaseCasebook } from "../model/casebook";
import { diversionStatusLabels } from "../lib/labels";
import VerdictList from "./VerdictList.vue";

const cases = phaseCasebook.map((entry) => {
  const inference = evaluatePairings(entry.fragments, phaseLink, phaseSeams);
  const resolution = resolveDiversion(inference, entry.crossings);
  const matchedPairIds = new Set(inference.matches.map((pair) => pair.id));
  const audits = auditSources(inference.matches, entry.sourceIndex);
  return { entry, inference, resolution, matchedPairIds, audits };
});
</script>

<template>
  <section class="casebook-section" data-phase-casebook aria-labelledby="casebook-heading">
    <div class="section-heading">
      <h2 id="casebook-heading">配对排除规则 · 基准推演</h2>
      <span class="phase-counts">同一推断引擎的确定性样例</span>
    </div>
    <div class="case-grid">
      <article v-for="item in cases" :key="item.entry.id" class="case-card"
        :data-case="item.entry.id" :data-case-status="item.resolution.status">
        <header>
          <h3>{{ item.entry.title }}</h3>
          <span class="case-status" :class="item.resolution.status">{{ diversionStatusLabels[item.resolution.status] }}</span>
        </header>
        <p class="case-point">{{ item.entry.point }}</p>
        <VerdictList :verdicts="item.inference.verdicts" :fragments="item.entry.fragments"
          :matched-pair-ids="item.matchedPairIds" :audits="item.audits" />
      </article>
    </div>
  </section>
</template>
