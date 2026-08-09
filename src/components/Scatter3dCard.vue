<script setup lang="ts">
// The scatter analysis card (PLAN-001 tasks 3.1a/3.2): app-owned controls
// over the tested createScatter3dCard controller. The parent owns
// persistence — every option change is emitted; redraws go through
// Plotly.react, so the camera survives a control change (uirevision).
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { plotScatter3d } from "@compstats/core/3d";
import type {
  PlotlyRelayoutUpdate,
  Scatter3dHandle,
  Scatter3dSpecOptions,
} from "@compstats/core/3d";
import type { DataFrame } from "@compstats/core";
import { createScatter3dCard } from "../tools/scatter3dCard";
import { scatter3dViewportHeight } from "../tools/scatter3d";

const props = defineProps<{
  frame: DataFrame;
  saved: Scatter3dSpecOptions;
  height?: number;
  /** Workbench focus view (PLAN-003 Q5): controls beside the plot. */
  layout?: "stacked" | "beside";
}>();
const emit = defineEmits<{ change: [options: Scatter3dSpecOptions] }>();

const card = createScatter3dCard(props.frame, props.saved, (options) =>
  emit("change", options),
);

const viewportHeight = computed(() =>
  scatter3dViewportHeight(props.height ?? 420, card.options.value.aspect),
);

const surface = ref<HTMLDivElement | null>(null);
const note = ref<string | null>(null);
const error = ref<string | null>(null);
let handle: Scatter3dHandle | null = null;

async function draw() {
  if (surface.value === null || !card.canPlot.value) return;
  try {
    handle = await plotScatter3d(surface.value, props.frame, card.options.value);
    // Tint the 3D viewport so its clipping bounds are visible against the
    // white page, and size the plot to the card's viewport — Plotly stays at
    // its 450px default height otherwise. The library's plot options and
    // PlotlyRelayoutUpdate type expose neither background nor size settings
    // yet (PLAN-001 Q8), hence the cast.
    await handle.plotly.relayout(surface.value, {
      "scene.bgcolor": "#eef3f6",
      height: viewportHeight.value,
    } as unknown as PlotlyRelayoutUpdate);
    note.value = handle.note;
    error.value = null;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause);
  }
}

onMounted(draw);
watch(card.options, draw);
watch(
  () => props.frame,
  async (frame) => {
    await card.setFrame(frame);
    await draw();
  },
);
watch(viewportHeight, async () => {
  await nextTick();
  await draw();
});
onBeforeUnmount(() => {
  if (handle !== null && surface.value !== null) handle.plotly.purge(surface.value);
});

const selection = (event: Event): string => (event.target as HTMLSelectElement).value;
const slider = (event: Event): number => Number((event.target as HTMLInputElement).value);

function setAspect(index: number, value: number): void {
  const aspect = [...(card.options.value.aspect ?? [1, 1, 1])];
  aspect[index] = value;
  card.set({ aspect });
}
</script>

<template>
  <section class="scatter3d-card" :class="layout ?? 'stacked'">
    <p v-if="!card.canPlot.value" class="error">
      This dataset needs at least three numeric columns for a 3D scatterplot.
    </p>
    <template v-else>
      <div class="controls">
        <label>
          x
          <select :value="card.options.value.x" @change="card.set({ x: selection($event) })">
            <option v-for="name in card.choices.value.axes" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          y
          <select :value="card.options.value.y" @change="card.set({ y: selection($event) })">
            <option v-for="name in card.choices.value.axes" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          z
          <select :value="card.options.value.z" @change="card.set({ z: selection($event) })">
            <option v-for="name in card.choices.value.axes" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          color
          <select
            :value="card.options.value.color ?? ''"
            @change="card.set({ color: selection($event) || undefined })"
          >
            <option value="">none</option>
            <option v-for="name in card.choices.value.color" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          size
          <input
            :value="card.options.value.size ?? 4"
            type="range"
            min="1"
            max="12"
            step="1"
            @input="card.set({ size: slider($event) })"
          />
        </label>
        <label>
          opacity
          <input
            :value="card.options.value.opacity ?? 0.85"
            type="range"
            min="0.1"
            max="1"
            step="0.05"
            @input="card.set({ opacity: slider($event) })"
          />
        </label>
        <label class="aspect">
          aspect
          <input
            v-for="(axis, index) in ['x', 'y', 'z']"
            :key="axis"
            :value="card.options.value.aspect?.[index] ?? 1"
            :title="`${axis} proportion`"
            type="range"
            min="0.2"
            max="3"
            step="0.1"
            @input="setAspect(index, slider($event))"
          />
        </label>
        <!-- The workbench hangs its exits here, under the last control
             (PLAN-008 Q1). A notebook cell passes nothing. -->
        <slot name="under-controls" />
      </div>
      <div ref="surface" class="surface" :style="{ height: `${viewportHeight}px` }"></div>
      <p v-if="error" class="error">{{ error }}</p>
      <p v-else-if="note" class="note">{{ note }}</p>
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
  font-size: var(--fs-base);
}
.controls label.aspect input {
  width: 56px;
}
.surface {
  border: 1px solid #e3e7ea;
  border-radius: 8px;
  box-shadow: 0 1px 2px rgba(30, 36, 42, 0.06), 0 4px 12px rgba(30, 36, 42, 0.08);
  overflow: hidden;
}
.note {
  font-size: var(--fs-md);
  color: #5d6670;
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
.beside .note,
.beside .error {
  grid-area: foot;
  margin-top: 8px;
}
</style>
