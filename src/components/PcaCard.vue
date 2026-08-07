<script setup lang="ts">
// The PCA card as a pure point editor (PLAN-003 Q18): one set of points,
// however they got there. A click adds one; a data load arrives from outside
// as a new `saved` prop (the workbench panel or the notebook cell own the
// load UI). Without an origin the card keeps the library's fixed −50..50
// teaching window; with one, the window fits the points and the click math
// uses the same limits, so clicks land correctly after a load. A click is
// taken as it comes — no clamp and no plot-area test — because a point
// outside the window is real state, clipped from view while it counts
// towards the components (the interactivePca gadget's documented rule).
// Clearing the points also clears the origin — the card returns to a pure
// sketch.
import { computed, onMounted, ref, watch } from "vue";
import { eventPixel, pcaScale, plotPca } from "@compstats/core";
import { createSimCard } from "../tools/simCard";
import { originLabel } from "../tools/points";
import {
  pcaWindow,
  sanitizePcaOptions,
  type PcaCellOptions,
} from "../tools/pca";

const props = defineProps<{
  saved: Partial<PcaCellOptions>;
  height?: number;
  /** Workbench focus view (PLAN-003 Q5): controls beside the plot. */
  layout?: "stacked" | "beside";
}>();
const emit = defineEmits<{ change: [options: PcaCellOptions] }>();

const card = createSimCard(sanitizePcaOptions, props.saved, (options) =>
  emit("change", options),
);
// External loads (Q18) patch the cell options outside the card; adopt them
// without echoing a change back.
watch(
  () => props.saved,
  (saved) => {
    const next = sanitizePcaOptions(saved);
    if (JSON.stringify(next) !== JSON.stringify(card.options.value)) {
      card.options.value = next;
    }
  },
);

const origin = computed(() => card.options.value.origin);
const surface = ref<HTMLCanvasElement | null>(null);
const error = ref<string | null>(null);
const stats = ref<string | null>(null);

// With an origin the window fits the points (Q18d); the pad drift a click in
// the margin causes is invisible next to snapping back to −50..50.
function windowOf(options: PcaCellOptions) {
  return options.origin ? pcaWindow(options.points) : {};
}

function draw() {
  const canvas = surface.value;
  if (canvas === null) return;
  canvas.width = canvas.clientWidth || 640;
  canvas.height = props.height ?? 420;
  const options = card.options.value;
  try {
    const result = plotPca(canvas, options.points, {
      meancenter: options.meancenter ?? true,
      ...windowOf(options),
    });
    stats.value =
      result === null
        ? null
        : `PC1 sd ${result.sdev[0].toFixed(2)}, PC2 sd ${result.sdev[1].toFixed(2)}`;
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
  const scale = pcaScale(canvas.width, canvas.height, windowOf(options));
  void card.set({
    points: [
      ...options.points,
      { x: scale.toWorldX(pixel.x), y: scale.toWorldY(pixel.y) },
    ],
    ...(options.origin && {
      origin: { ...options.origin, edited: options.origin.edited + 1 },
    }),
  });
}

onMounted(draw);
watch(card.options, draw);
watch(() => props.height, draw);

const checked = (event: Event): boolean => (event.target as HTMLInputElement).checked;
</script>

<template>
  <section class="pca-card" :class="layout ?? 'stacked'">
    <div class="controls">
      <label>
        <input
          :checked="card.options.value.meancenter ?? true"
          type="checkbox"
          @change="card.set({ meancenter: checked($event) })"
        />
        anchor arrows on the mean
      </label>
      <button
        type="button"
        :disabled="card.options.value.points.length === 0"
        @click="card.set({ points: [], origin: undefined })"
      >
        clear points
      </button>
      <span class="readout">{{ card.options.value.points.length }} points</span>
    </div>
    <canvas ref="surface" class="surface clickable" @click="addPoint"></canvas>
    <div class="foot">
      <p v-if="error" class="error">{{ error }}</p>
      <template v-else>
        <p v-if="origin" class="note">{{ originLabel(origin) }}</p>
        <p class="note">
          Click to add points; from the third point the component arrows appear
          and turn with every click.
        </p>
        <p v-if="stats" class="note">{{ stats }}</p>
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
  margin: 0 0 4px;
}
.foot {
  margin-top: 8px;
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
.beside .foot {
  grid-area: foot;
}
</style>
