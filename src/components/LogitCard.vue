<script setup lang="ts">
// The logistic-regression card as a pure point editor (PLAN-003 Q18): one
// set of points, however they got there. A click adds one; a data load
// arrives from outside as a new `saved` prop (the workbench panel or the
// notebook cell own the load UI). Without an origin the card keeps the
// gadget's wide 0..50 sketch window; with one, the library's window follows
// the points and the click math uses the same window, so clicks land
// correctly after a load. The 0/1 rails hold in both windows: a click above
// the half line lands as a 1, below it as a 0. Clearing belongs to the same
// data chrome, not here: points and a loaded dataset are one thing to the
// user, so one control drops both.
import { computed, onMounted, ref, watch } from "vue";
import { eventPixel, logitScale, pixelInArea, plotLogit } from "@compstats/core";
import type { LegendLocation } from "@compstats/core";
import { createSimCard } from "../tools/simCard";
import { originLabel } from "../tools/points";
import {
  logitSandboxRightEdge,
  sanitizeLogitOptions,
  type LogitCellOptions,
} from "../tools/logit";

const props = defineProps<{
  saved: Partial<LogitCellOptions>;
  height?: number;
  /** Workbench focus view (PLAN-003 Q5): controls beside the plot. */
  layout?: "stacked" | "beside";
}>();
const emit = defineEmits<{ change: [options: LogitCellOptions] }>();

const card = createSimCard(sanitizeLogitOptions, props.saved, (options) =>
  emit("change", options),
);
// External loads (Q18) patch the cell options outside the card; adopt them
// without echoing a change back.
watch(
  () => props.saved,
  (saved) => {
    const next = sanitizeLogitOptions(saved);
    if (JSON.stringify(next) !== JSON.stringify(card.options.value)) {
      card.options.value = next;
    }
  },
);

const origin = computed(() => card.options.value.origin);
const surface = ref<HTMLCanvasElement | null>(null);
const error = ref<string | null>(null);
const separated = ref(false);

const LEGEND_CHOICES: readonly LegendLocation[] = [
  "topleft",
  "topright",
  "bottomleft",
  "bottomright",
];

// With an origin the library's own window follows the points (Q18d); without
// one the sketch keeps the gadget's wide 0..50 teaching window.
function windowOf(options: LogitCellOptions) {
  return options.origin
    ? {}
    : { minX: 0, maxX: logitSandboxRightEdge(options.points) };
}

function draw() {
  const canvas = surface.value;
  if (canvas === null) return;
  canvas.width = canvas.clientWidth || 640;
  canvas.height = props.height ?? 420;
  const options = card.options.value;
  try {
    const fit = plotLogit(canvas, options.points, {
      regression: options.regression ?? true,
      stats: options.stats ?? true,
      legendLoc: options.legendLoc,
      ...windowOf(options),
    });
    separated.value = fit?.saturated ?? false;
    error.value = null;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause);
  }
}

function addPoint(event: MouseEvent) {
  const canvas = surface.value;
  const ctx = canvas?.getContext("2d");
  if (canvas === null || !ctx) return;
  const options = card.options.value;
  const pixel = eventPixel(canvas, { ctx, width: canvas.width, height: canvas.height }, event);
  const scale = logitScale(canvas.width, canvas.height, options.points, windowOf(options));
  if (!pixelInArea(scale.area, pixel)) return;
  // The sketch window clamps a click to its edges, as R does; a loaded
  // window has no fixed edges to clamp to.
  const edge = options.origin ? undefined : logitSandboxRightEdge(options.points);
  const x = scale.toWorldX(pixel.x);
  void card.set({
    points: [
      ...options.points,
      {
        x: edge === undefined ? x : clamp(x, 0, edge),
        y: Math.round(clamp(scale.toWorldY(pixel.y), 0, 1)),
      },
    ],
    ...(options.origin && {
      origin: { ...options.origin, edited: options.origin.edited + 1 },
    }),
  });
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

onMounted(draw);
watch(card.options, draw);
watch(() => props.height, draw);

const selection = (event: Event): string => (event.target as HTMLSelectElement).value;
const checked = (event: Event): boolean => (event.target as HTMLInputElement).checked;
</script>

<template>
  <section class="logit-card" :class="layout ?? 'stacked'">
    <div class="controls">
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
      <span class="readout">{{ card.options.value.points.length }} points</span>
      <!-- The workbench hangs its exits here, under the last control
           (PLAN-008 Q1). A notebook cell passes nothing. -->
      <slot name="under-controls" />
    </div>
    <canvas ref="surface" class="surface clickable" @click="addPoint"></canvas>
    <div class="foot">
      <p v-if="error" class="error">{{ error }}</p>
      <template v-else>
        <p v-if="origin" class="note">{{ originLabel(origin) }}</p>
        <p class="note">
          Click inside the axes: a click above the half line lands as a 1
          outcome, below it as a 0, and the curve refits on every click.
        </p>
        <p v-if="separated" class="note">
          The outcomes are perfectly separated, so the curve is as steep as the
          fit allows and the coefficients are not settled estimates.
        </p>
      </template>
    </div>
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
  font-size: var(--fs-base);
}
.controls button {
  font-size: var(--fs-md);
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
.readout {
  font-family: var(--font-mono);
  font-size: var(--fs-sm);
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
  font-size: var(--fs-md);
  color: #5d6670;
  margin: 0 0 4px;
}
.foot {
  margin-top: 8px;
}
.error {
  font-size: var(--fs-base);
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
.beside .foot {
  grid-area: foot;
}
</style>
