<script setup lang="ts">
// The logistic-regression card (PLAN-001 Phase 7): app-owned selects over
// the library's plotLogit, whose window already follows the data. The parent
// owns persistence — every option change is emitted; redraws happen here.
import { computed, onMounted, ref, watch } from "vue";
import { plotLogit } from "@compstats/core";
import type { DataFrame, LegendLocation } from "@compstats/core";
import { createDataCard } from "../tools/dataCard";
import { missingRowsNote } from "../tools/moderation3d";
import {
  binaryColumns,
  canPlotLogit,
  logitPoints,
  logitPredictorColumns,
  sanitizeLogitOptions,
  type LogitCellOptions,
} from "../tools/logit";

const props = defineProps<{
  frame: DataFrame;
  saved: Partial<LogitCellOptions>;
  height?: number;
  /** Workbench focus view (PLAN-003 Q5): controls beside the plot. */
  layout?: "stacked" | "beside";
}>();
const emit = defineEmits<{ change: [options: LogitCellOptions] }>();

const card = createDataCard(sanitizeLogitOptions, canPlotLogit, props.frame, props.saved, (options) =>
  emit("change", options),
);
const predictors = computed(() => logitPredictorColumns(props.frame));
const outcomes = computed(() => binaryColumns(props.frame));
const surface = ref<HTMLCanvasElement | null>(null);
const error = ref<string | null>(null);
const missing = ref<string | null>(null);
const separated = ref(false);

const LEGEND_CHOICES: readonly LegendLocation[] = [
  "topleft",
  "topright",
  "bottomleft",
  "bottomright",
];

function draw() {
  const canvas = surface.value;
  if (canvas === null || !card.canPlot.value) return;
  canvas.width = canvas.clientWidth || 640;
  canvas.height = props.height ?? 420;
  try {
    const fit = plotLogit(canvas, logitPoints(props.frame, card.options.value), {
      legendLoc: card.options.value.legendLoc,
    });
    missing.value = fit === null ? null : missingRowsNote(fit.fitted);
    separated.value = fit?.saturated ?? false;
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
</script>

<template>
  <section class="logit-card" :class="layout ?? 'stacked'">
    <p v-if="!card.canPlot.value" class="error">
      This dataset needs a column of only 0s and 1s to predict, plus a numeric
      predictor.
    </p>
    <template v-else>
      <div class="controls">
        <label>
          outcome (0/1)
          <select :value="card.options.value.y" @change="card.set({ y: selection($event) })">
            <option v-for="name in outcomes" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          predictor
          <select :value="card.options.value.x" @change="card.set({ x: selection($event) })">
            <option v-for="name in predictors" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          stats corner
          <select
            :value="card.options.value.legendLoc ?? 'topleft'"
            @change="card.set({ legendLoc: selection($event) as LegendLocation })"
          >
            <option v-for="loc in LEGEND_CHOICES" :key="loc">{{ loc }}</option>
          </select>
        </label>
      </div>
      <canvas ref="surface" class="surface"></canvas>
      <p v-if="error" class="error">{{ error }}</p>
      <template v-else>
        <p v-if="missing" class="note">{{ missing }}</p>
        <p v-if="separated" class="note">
          The outcomes are perfectly separated, so the curve is as steep as the
          fit allows and the coefficients are not settled estimates.
        </p>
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
