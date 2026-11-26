<script setup lang="ts">
import { computed } from "vue";
import { Check, GitMerge, X } from "lucide-vue-next";
import type { HalfFragment, PairVerdict, SourceAudit } from "../model/types";
import { mismatchReasonLabels } from "../lib/labels";

const props = defineProps<{
  verdicts: readonly PairVerdict[];
  fragments: readonly HalfFragment[];
  matchedPairIds: ReadonlySet<string>;
  audits?: readonly SourceAudit[];
  emptyText?: string;
}>();

const byId = computed(() => new Map(props.fragments.map((fragment) => [fragment.id, fragment])));
const auditByPair = computed(() => new Map((props.audits ?? []).map((audit) => [audit.pairId, audit])));

function coord(id: string): string {
  const fragment = byId.value.get(id);
  if (!fragment) return id;
  return `${fragment.layer === "prime" ? "A" : "B"}${String.fromCharCode(65 + fragment.root.y)}${fragment.root.x + 1}`;
}

const rows = computed(() => [...props.verdicts].sort((a, b) => {
  const score = (v: PairVerdict) => (props.matchedPairIds.has(v.id) ? 0 : v.compatible ? 1 : 2);
  return score(a) - score(b) || a.id.localeCompare(b.id);
}));
</script>

<template>
  <ul v-if="rows.length" class="verdict-list">
    <li v-for="verdict in rows" :key="verdict.id" class="verdict-row"
      :class="{ ok: verdict.compatible, selected: matchedPairIds.has(verdict.id), excluded: !verdict.compatible }"
      :data-pairing="verdict.id" :data-compatible="verdict.compatible || undefined"
      :data-selected="matchedPairIds.has(verdict.id) || undefined"
      :data-reasons="verdict.reasons.join(' ') || undefined">
      <div class="verdict-head">
        <span class="verdict-pair-coords">{{ coord(verdict.primeId) }} <GitMerge :size="12" /> {{ coord(verdict.echoId) }}</span>
        <component :is="verdict.compatible ? Check : X" :size="14" class="verdict-icon" />
      </div>
      <div class="verdict-tags">
        <span v-if="matchedPairIds.has(verdict.id)" class="tag tag-selected">入选最大配对</span>
        <span v-else-if="verdict.compatible" class="tag tag-ok">相符未入选</span>
        <span v-for="reason in verdict.reasons" :key="reason" class="tag tag-reason" :data-reason="reason">
          {{ mismatchReasonLabels[reason] }}
        </span>
        <span v-if="auditByPair.get(verdict.id)?.crossObject" class="tag tag-cross" data-cross-object>异源半边</span>
        <span v-else-if="auditByPair.get(verdict.id)?.sameSource" class="tag tag-same">同源</span>
      </div>
    </li>
  </ul>
  <p v-else class="verdict-empty">{{ emptyText ?? "本轮尚无跨层候选配对。投出剪影或沿相位缝换层后，这里会列出每个配对的判定。" }}</p>
</template>
