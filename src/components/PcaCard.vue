<script setup lang="ts">
// The merged PCA card (PLAN-003 Q17): one tool, two sources. The sketch side
// keeps the library's fixed −50..50 teaching window; a click is taken as it
// comes — no clamp and no plot-area test — because a point outside the
// window is real state, clipped from view while it counts towards the
// components (the interactivePca gadget's documented rule). The data side
// plots two chosen columns on a data-driven window (pcaWindow). Both sides
// persist in the options; the Source control only flips which one draws
// (Q17a).
import { computed, onMounted, ref, watch } from "vue";
import { eventPixel, pcaScale, plotPca } from "@compstats/core";
import type { DataFrame } from "@compstats/core";
import { createDualCard } from "../tools/dualCard";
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
  frame?: DataFrame;
  saved: Partial<PcaCellOptions>;
  height?: number;
  /** Workbench focus view (PLAN-003 Q5): controls beside the plot. */
  layout?: "stacked" | "beside";
}>();
const emit = defineEmits<{ change: [options: PcaCellOptions] }>();

const card = createDualCard(sanitizePcaOptions, canPlotPca, props.frame, props.saved, (options) =>
  emit("change", options),
);
const sketch = computed(() => card.options.value.source === "sketch");
const columns = computed(() => (props.frame ? pcaColumns(props.frame) : []));
const hasColumns = computed(
  () => card.options.value.x !== undefined && card.options.value.y !== undefined,
);
const drawable = computed(
  () => sketch.value || (card.canPlotData.value && hasColumns.value),
);
const surface = ref<HTMLCanvasElement | null>(null);
const error = ref<string | null>(null);
const stats = ref<string | null>(null);
const missing = ref<string | null>(null);

function draw() {
  const canvas = surface.value;
  if (canvas === null || !drawable.value) return;
  canvas.width = canvas.clientWidth || 640;
  canvas.height = props.height ?? 420;
  const options = card.options.value;
  const meancenter = options.meancenter ?? true;
  try {
    let result;
    if (sketch.value) {
      result = plotPca(canvas, options.points, { meancenter });
      missing.value = null;
    } else {
      const points = pcaPoints(props.frame!, { x: options.x!, y: options.y! });
      result = plotPca(canvas, points, { meancenter, ...pcaWindow(points) });
      missing.value =
        result === null ? null : missingRowsNote(result.scores.map((score) => score.x));
    }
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
  if (!sketch.value) return;
  const canvas = surface.value;
  const ctx = canvas?.getContext("2d");
  if (canvas === null || !ctx) return;
  const pixel = eventPixel(canvas, { ctx, width: canvas.width, height: canvas.height }, event);
  const scale = pcaScale(canvas.width, canvas.height);
  void card.set({
    points: [
      ...card.options.value.points,
      { x: scale.toWorldX(pixel.x), y: scale.toWorldY(pixel.y) },
    ],
  });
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
      </template>
      <label>
        <input
          :checked="card.options.value.meancenter ?? true"
          type="checkbox"
          @change="card.set({ meancenter: checked($event) })"
        />
        anchor arrows on the mean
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
      This dataset needs at least two numeric columns for a PCA.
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
          Click to add points; from the third point the component arrows appear
          and turn with every click.
        </p>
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
