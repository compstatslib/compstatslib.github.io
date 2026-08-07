<script setup lang="ts">
// The logit sandbox (PLAN-001 Phase 9): the gadget's wide 0..50 window, with
// clicks on the plot adding outcomes (Q11: on-plot interactions stay on the
// plot). The clicks mirror the library's interactiveLogit gadget: only a
// click inside the plot area lands, its x is clamped into the window, and
// its y is rounded to the 0 or 1 the logistic core requires. Wired through
// the library's own exported pieces — logitScale, eventPixel, pixelInArea —
// so the window stays defined in one place upstream.
import { onMounted, ref, watch } from "vue";
import {
  eventPixel,
  logitScale,
  pixelInArea,
  plotLogit,
} from "@compstats/core";
import type { LegendLocation } from "@compstats/core";
import { createSimCard } from "../tools/simCard";
import {
  logitSandboxRightEdge,
  sanitizeLogitSandboxOptions,
  type LogitSandboxCellOptions,
} from "../tools/logitSandbox";

const props = defineProps<{
  saved: Partial<LogitSandboxCellOptions>;
  height?: number;
  /** Workbench focus view (PLAN-003 Q5): controls beside the plot. */
  layout?: "stacked" | "beside";
}>();
const emit = defineEmits<{ change: [options: LogitSandboxCellOptions] }>();

const card = createSimCard(sanitizeLogitSandboxOptions, props.saved, (options) =>
  emit("change", options),
);
const surface = ref<HTMLCanvasElement | null>(null);
const error = ref<string | null>(null);
const separated = ref(false);

const LEGEND_CHOICES: readonly LegendLocation[] = [
  "topleft",
  "topright",
  "bottomleft",
  "bottomright",
];

function draw() {
  const canvas = surface.value;
  if (canvas === null) return;
  canvas.width = canvas.clientWidth || 640;
  canvas.height = props.height ?? 420;
  try {
    const fit = plotLogit(canvas, card.options.value.points, {
      regression: card.options.value.regression ?? true,
      stats: card.options.value.stats ?? true,
      minX: 0,
      maxX: logitSandboxRightEdge(card.options.value.points),
      legendLoc: card.options.value.legendLoc,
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

const checked = (event: Event): boolean => (event.target as HTMLInputElement).checked;
const selection = (event: Event): string => (event.target as HTMLSelectElement).value;
</script>

<template>
  <section class="logit-sandbox-card" :class="layout ?? 'stacked'">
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
      <button
        type="button"
        :disabled="card.options.value.points.length === 0"
        @click="card.set({ points: [] })"
      >
        clear points
      </button>
      <span class="readout">{{ card.options.value.points.length }} points</span>
    </div>
    <canvas ref="surface" class="surface clickable" @click="addPoint"></canvas>
    <p v-if="error" class="error">{{ error }}</p>
    <template v-else>
      <p class="note">
        Click inside the axes: a click above the half line lands as a 1
        outcome, below it as a 0, and the curve refits on every click.
      </p>
      <p v-if="separated" class="note">
        The outcomes are perfectly separated, so the curve is as steep as the
        fit allows and the coefficients are not settled estimates.
      </p>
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
