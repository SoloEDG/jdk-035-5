<script setup lang="ts">
import { computed } from "vue";
import { ArrowLeftRight, ChevronUp, Cpu, Crosshair, Flag, Ghost, Radio, ScanLine } from "lucide-vue-next";
import { cellKey, sameCell, type Cell, type Direction } from "@/shared/grid";
import type { GuardMode, Level } from "@/shared/world";
import type { MapHalfOverlay, MapMarkerOverlay, MapSeamOverlay } from "../model/overlays";

const props = withDefaults(defineProps<{
  level: Level;
  player: { cell: Cell; facing: Direction } | null;
  guards: readonly { id: string; cell: Cell; facing: Direction; mode: GuardMode; target: Cell | null }[];
  visibility: Set<string>;
  secured: boolean;
  seams?: readonly MapSeamOverlay[];
  halves?: readonly MapHalfOverlay[];
  markers?: readonly MapMarkerOverlay[];
  compact?: boolean;
}>(), {
  player: null,
  seams: () => [],
  halves: () => [],
  markers: () => [],
  compact: false
});

const facingAngle: Record<Direction, number> = { north: 0, east: 90, south: 180, west: 270 };
const reasonGlyph: Record<string, string> = { position: "位", orientation: "向", phase: "阶" };
const reasonTitle: Record<string, string> = {
  position: "旋转后位置不符",
  orientation: "方向不符",
  phase: "出现阶段不符"
};

const cells = computed(() => props.level.tiles.map((tile, i) => {
  const cell = { x: i % props.level.columns, y: Math.floor(i / props.level.columns) };
  const key = cellKey(cell);
  return {
    key, tile,
    guard: props.guards.find((guard) => sameCell(guard.cell, cell)),
    signal: props.guards.some((guard) => guard.target && sameCell(guard.target, cell)),
    visible: props.visibility.has(key),
    player: !!props.player && sameCell(props.player.cell, cell),
    objective: !props.secured && sameCell(props.level.objective, cell),
    exit: sameCell(props.level.exit, cell),
    seam: props.seams.find((seam) => sameCell(seam.cell, cell)) ?? null,
    halves: props.halves.filter((half) => sameCell(half.anchor, cell)),
    markers: props.markers.filter((marker) => sameCell(marker.cell, cell))
  };
}));

const playerCoordinate = computed(() => props.player
  ? `${String.fromCharCode(65 + props.player.cell.y)}${props.player.cell.x + 1}`
  : "相位投影层");
</script>

<template>
  <div class="map-frame" :class="{ compact }">
    <div class="map-ruler map-ruler-x" aria-hidden="true">
      <span v-for="column in level.columns" :key="column">{{ String(column).padStart(2, '0') }}</span>
    </div>
    <div class="map-ruler map-ruler-y" aria-hidden="true">
      <span v-for="row in level.rows" :key="row">{{ String.fromCharCode(64 + row) }}</span>
    </div>
    <div class="map-grid" :style="{ '--columns': level.columns }" role="img"
      :aria-label="`行动地图 · ${level.name}，玩家位于 ${playerCoordinate}`">
      <div v-for="cell in cells" :key="cell.key" class="tile"
        :class="[cell.tile, { 'in-sight': cell.visible }]"
        :data-cell="cell.key" :data-terrain="cell.tile" :data-visible="cell.visible || undefined">
        <i v-if="cell.tile === 'shelf'" class="shelf-lines" aria-hidden="true" />
        <ScanLine v-if="cell.exit" class="tile-icon exit-marker" :class="{ ready: secured }" />
        <Flag v-if="cell.exit" class="tile-icon exit-flag" :class="{ ready: secured }" />
        <Cpu v-if="cell.objective" class="tile-icon objective-marker" />
        <Radio v-if="cell.signal" class="tile-icon clue-marker" />

        <span v-if="cell.seam" class="seam-marker" :data-seam="cell.seam.id"
          :title="`相位缝 ${cell.seam.id} · ${cell.seam.label ?? ''}`" :aria-label="`相位缝 ${cell.seam.id}`">
          <ArrowLeftRight :size="compact ? 11 : 15" /><i>{{ cell.seam.id }}</i>
        </span>

        <span v-for="marker in cell.markers" :key="marker.id" class="phase-marker"
          :class="marker.kind" :data-phase-marker="marker.kind"
          :style="marker.facing ? { '--facing': `${facingAngle[marker.facing]}deg` } : undefined"
          :title="marker.label">
          <Ghost v-if="marker.kind === 'silhouette'" :size="compact ? 13 : 18" />
          <Crosshair v-else-if="marker.kind === 'beacon'" :size="compact ? 13 : 18" />
          <span v-else class="projection-ring" />
        </span>

        <span v-if="cell.halves.length" class="half-layer">
          <span v-for="half in cell.halves" :key="half.id" class="half-fragment"
            :class="[half.side, half.state]" :data-half="half.id" :data-half-state="half.state"
            :data-half-phase="half.phase" :data-reasons="(half.reasons ?? []).join(' ') || undefined"
            :title="`无身份${half.side === 'left' ? '左' : '右'}半边 · 阶段${half.phase ?? 0}${(half.reasons ?? []).length ? ' · 曾因' + (half.reasons ?? []).map((r) => reasonTitle[r] ?? r).join('、') + '被排除配对' : ''}`">
            半
            <i v-if="half.reasons?.length" class="half-reasons">
              <b v-for="reason in half.reasons" :key="reason" :data-reason-glyph="reason">{{ reasonGlyph[reason] ?? reason }}</b>
            </i>
          </span>
        </span>

        <div v-if="cell.guard" class="unit guard" :class="cell.guard.mode" :data-guard="cell.guard.id"
          :style="{ '--facing': `${facingAngle[cell.guard.facing]}deg` }">
          <ChevronUp class="indicator" aria-hidden="true" /><span>{{ cell.guard.id }}</span>
        </div>
        <div v-if="cell.player && player" class="unit player"
          :style="{ '--facing': `${facingAngle[player.facing]}deg` }" data-player>
          <ChevronUp class="indicator" aria-hidden="true" /><span />
        </div>
      </div>
    </div>
  </div>
</template>
