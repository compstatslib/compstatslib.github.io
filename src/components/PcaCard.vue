<script setup lang="ts">
// The PCA card (PLAN-001 Phase 7): app-owned selects over the library's
// plotPca, with a data-driven window (the library's own default is a fixed
// −50..50 teaching frame). The parent owns persistence — every option change
// is emitted; redraws happen here.
import { computed, onMounted, ref, watch } from "vue";
import { plotPca } from "@compstats/core";
import type { DataFrame } from "@compstats/core";
import { createDataCard } from "../tools/dataCard";
import { missingRowsNote } from "../tools/moderation3d";
import {
  canPlotPca,
  pcaColumns,
  pcaPoints,
  pcaWindow,
  sanitizePcaOptions,
  type PcaCellOptions,
} from "../tools/pca";

const props = defineProps<{
  frame: DataFrame;
  saved: Partial<PcaCellOptions>;
  height?: number;
  /** Workbench focus view (PLAN-003 Q5): controls beside the plot. */
  layout?: "stacked" | "beside";
}>();
const emit = defineEmits<{ change: [options: PcaCellOptions] }>();

const card = createDataCard(sanitizePcaOptions, canPlotPca, props.frame, props.saved, (options) =>
  emit("change", options),
);
const columns = computed(() => pcaColumns(props.frame));
const surface = ref<HTMLCanvasElement | null>(null);
const error = ref<string | null>(null);
const stats = ref<string | null>(null);
const missing = ref<string | null>(null);

function draw() {
  const canvas = surface.value;
  if (canvas === null || !card.canPlot.value) return;
  canvas.width = canvas.clientWidth || 640;
  canvas.height = props.height ?? 420;
  try {
    const points = pcaPoints(props.frame, card.options.value);
    const { xlim, ylim } = pcaWindow(points);
    const result = plotPca(canvas, points, {
      meancenter: card.options.value.meancenter ?? true,
      xlim,
      ylim,
    });
    stats.value =
      result === null
        ? null
        : `PC1 sd ${result.sdev[0].toFixed(2)}, PC2 sd ${result.sdev[1].toFixed(2)}`;
    missing.value =
      result === null ? null : missingRowsNote(result.scores.map((score) => score.x));
    error.value = null;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause);
  }
}

onMounted(draw);
watch(card.options, draw);
watch(() => props.height, draw);
watch(
  () => props.frame,
  async (frame) => {
    await card.setFrame(frame);
    draw();
  },
);

const selection = (event: Event): string => (event.target as HTMLSelectElement).value;
const checked = (event: Event): boolean => (event.target as HTMLInputElement).checked;
</script>

<template>
  <section class="pca-card" :class="layout ?? 'stacked'">
    <p v-if="!card.canPlot.value" class="error">
      This dataset needs at least two numeric columns for a PCA.
    </p>
    <template v-else>
      <div class="controls">
        <label>
          x
          <select :value="card.options.value.x" @change="card.set({ x: selection($event) })">
            <option v-for="name in columns" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          y
          <select :value="card.options.value.y" @change="card.set({ y: selection($event) })">
            <option v-for="name in columns" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          <input
            :checked="card.options.value.meancenter ?? true"
            type="checkbox"
            @change="card.set({ meancenter: checked($event) })"
          />
          anchor arrows on the mean
        </label>
      </div>
      <canvas ref="surface" class="surface"></canvas>
      <p v-if="error" class="error">{{ error }}</p>
      <template v-else>
        <p v-if="missing" class="note">{{ missing }}</p>
        <p v-if="stats" class="note">{{ stats }}</p>
      </template>
    </template>
  </section>
</template>

<style scoped>
/* Chrome (border, padding, header) belongs to the hosting card. */
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 8px;
}
.controls label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}
.surface {
  display: block;
  width: 100%;
  border: 1px solid #e3e7ea;
  border-radius: 8px;
  box-shadow: 0 1px 2px rgba(30, 36, 42, 0.06), 0 4px 12px rgba(30, 36, 42, 0.08);
}
.note {
  font-size: 13px;
  color: #5d6670;
}
.error {
  font-size: 14px;
  color: #b04a2f;
  background: #fdf3f0;
  border: 1px solid #e8bcae;
  border-radius: 6px;
  padding: 10px 12px;
}
/* The workbench focus view (PLAN-003 Q5): plot left, controls in a
   right-hand column, notes under the plot. Same markup as stacked. */
.beside {
  display: grid;
  grid-template-areas:
    "plot controls"
    "foot controls";
  grid-template-columns: minmax(0, 1fr) 240px;
  grid-template-rows: auto auto;
  align-items: start;
  column-gap: 16px;
}
.beside .controls {
  grid-area: controls;
  flex-direction: column;
  align-items: stretch;
  margin-bottom: 0;
}
.beside .surface {
  grid-area: plot;
}
.beside .note,
.beside .error {
  grid-area: foot;
  margin-top: 8px;
}
</style>
