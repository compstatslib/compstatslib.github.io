<script setup lang="ts">
// The merged logistic-regression card (PLAN-003 Q17): one tool, two sources.
// The sketch side keeps the gadget's wide 0..50 window: only a click inside
// the plot area lands, its x is clamped into the window, and its y is
// rounded to the 0 or 1 the logistic core requires (the interactiveLogit
// rules as written). The data side fits a chosen predictor and 0/1 outcome;
// the library's window already follows the data. The display toggles serve
// both sides (Q17f). Both sides persist in the options; the Source control
// only flips which one draws (Q17a).
import { computed, onMounted, ref, watch } from "vue";
import { eventPixel, logitScale, pixelInArea, plotLogit } from "@compstats/core";
import type { DataFrame, LegendLocation } from "@compstats/core";
import { createDualCard } from "../tools/dualCard";
import { missingRowsNote } from "../tools/moderation3d";
import {
  binaryColumns,
  canPlotLogit,
  logitPoints,
  logitPredictorColumns,
  logitSandboxRightEdge,
  sanitizeLogitOptions,
  type LogitCellOptions,
} from "../tools/logit";

const props = defineProps<{
  frame?: DataFrame;
  saved: Partial<LogitCellOptions>;
  height?: number;
  /** Workbench focus view (PLAN-003 Q5): controls beside the plot. */
  layout?: "stacked" | "beside";
}>();
const emit = defineEmits<{ change: [options: LogitCellOptions] }>();

const card = createDualCard(sanitizeLogitOptions, canPlotLogit, props.frame, props.saved, (options) =>
  emit("change", options),
);
const sketch = computed(() => card.options.value.source === "sketch");
const predictors = computed(() =>
  props.frame ? logitPredictorColumns(props.frame) : [],
);
const outcomes = computed(() => (props.frame ? binaryColumns(props.frame) : []));
const hasColumns = computed(
  () => card.options.value.x !== undefined && card.options.value.y !== undefined,
);
const drawable = computed(
  () => sketch.value || (card.canPlotData.value && hasColumns.value),
);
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
  if (canvas === null || !drawable.value) return;
  canvas.width = canvas.clientWidth || 640;
  canvas.height = props.height ?? 420;
  const options = card.options.value;
  const show = {
    regression: options.regression ?? true,
    stats: options.stats ?? true,
    legendLoc: options.legendLoc,
  };
  try {
    let fit;
    if (sketch.value) {
      fit = plotLogit(canvas, options.points, {
        ...show,
        minX: 0,
        maxX: logitSandboxRightEdge(options.points),
      });
      missing.value = null;
    } else {
      fit = plotLogit(
        canvas,
        logitPoints(props.frame!, { x: options.x!, y: options.y! }),
        show,
      );
      missing.value = fit === null ? null : missingRowsNote(fit.fitted);
    }
    separated.value = fit?.saturated ?? false;
    error.value = null;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause);
  }
}

function addPoint(event: MouseEvent) {
  if (!sketch.value) return;
  const canvas = surface.value;
  const ctx = canvas?.getContext("2d");
  if (canvas === null || !ctx) return;
  const points = card.options.value.points;
  const rightEdge = logitSandboxRightEdge(points);
  const pixel = eventPixel(canvas, { ctx, width: canvas.width, height: canvas.height }, event);
  const scale = logitScale(canvas.width, canvas.height, points, {
    minX: 0,
    maxX: rightEdge,
  });
  if (!pixelInArea(scale.area, pixel)) return;
  void card.set({
    points: [
      ...points,
      {
        x: clamp(scale.toWorldX(pixel.x), 0, rightEdge),
        y: Math.round(clamp(scale.toWorldY(pixel.y), 0, 1)),
      },
    ],
  });
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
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
  <section class="logit-card" :class="layout ?? 'stacked'">
    <div class="controls">
      <div class="seg">
        <button type="button" :class="{ on: sketch }" @click="card.set({ source: 'sketch' })">
          Sketch
        </button>
        <button type="button" :class="{ on: !sketch }" @click="card.set({ source: 'data' })">
          Dataset
        </button>
      </div>
      <template v-if="!sketch && card.canPlotData.value">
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
      </template>
      <label>
        <input
          :checked="card.options.value.regression ?? true"
          type="checkbox"
          @change="card.set({ regression: checked($event) })"
        />
        fit curve
      </label>
      <label>
        <input
          :checked="card.options.value.stats ?? true"
          type="checkbox"
          @change="card.set({ stats: checked($event) })"
        />
        statistics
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
      <template v-if="sketch">
        <button
          type="button"
          :disabled="card.options.value.points.length === 0"
          @click="card.set({ points: [] })"
        >
          clear points
        </button>
        <span class="readout">{{ card.options.value.points.length }} points</span>
      </template>
    </div>
    <p v-if="!sketch && frame && !card.canPlotData.value" class="error">
      This dataset needs a column of only 0s and 1s to predict, plus a numeric
      predictor.
    </p>
    <p v-else-if="!sketch && !frame" class="pick">
      This side fits your own columns. Pick a dataset to continue.
    </p>
    <template v-else>
      <canvas
        ref="surface"
        class="surface"
        :class="{ clickable: sketch }"
        @click="addPoint"
      ></canvas>
      <p v-if="error" class="error">{{ error }}</p>
      <template v-else>
        <p v-if="sketch" class="note">
          Click inside the axes: a click above the half line lands as a 1
          outcome, below it as a 0, and the curve refits on every click.
        </p>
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
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.controls label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}
.controls button {
  font-size: 13px;
  padding: 3px 10px;
  border: 1px solid #cdd4da;
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
}
.controls button:disabled {
  color: #9aa3ab;
  cursor: default;
}
.seg {
  display: flex;
  gap: 2px;
  background: var(--fill-lite);
  border: 1px solid var(--line);
  border-radius: 7px;
  padding: 2px;
}
.controls .seg button {
  flex: 1;
  min-width: 72px;
  border: 1px solid transparent;
  border-radius: 5px;
  background: none;
  color: var(--ink2);
  font-size: 12.5px;
}
.controls .seg button.on {
  color: var(--accent);
  background: var(--surface);
  border-color: var(--line);
  font-weight: 600;
}
.readout {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--ink2);
}
.surface {
  display: block;
  width: 100%;
  border: 1px solid #e3e7ea;
  border-radius: 8px;
  box-shadow: 0 1px 2px rgba(30, 36, 42, 0.06), 0 4px 12px rgba(30, 36, 42, 0.08);
}
.clickable {
  cursor: crosshair;
}
.note {
  font-size: 13px;
  color: #5d6670;
}
.pick {
  font-size: 14px;
  color: var(--ink2);
  background: var(--surface);
  border: 1px dashed var(--line);
  border-radius: 8px;
  padding: 24px 16px;
  text-align: center;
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
.beside .surface,
.beside .pick {
  grid-area: plot;
}
.beside .note,
.beside .error {
  grid-area: foot;
  margin-top: 8px;
}
</style>
