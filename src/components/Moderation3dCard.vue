<script setup lang="ts">
// The moderation-surface card (PLAN-001 Phase 5): app-owned controls over the
// tested createModeration3dCard controller, on the scatter card's pattern.
// The parent owns persistence — every option change is emitted; redraws go
// through Plotly.react, so a camera drag survives a control change
// (uirevision) until a rotation slider asks for a new view.
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { plotModeration3d } from "@compstats/core/3d";
import type {
  Moderation3dHandle,
  PlotlyRelayoutUpdate,
} from "@compstats/core/3d";
import type { DataFrame } from "@compstats/core";
import { createModeration3dCard } from "../tools/moderation3dCard";
import { missingRowsNote, type Moderation3dOptions } from "../tools/moderation3d";

const props = defineProps<{
  frame: DataFrame;
  saved: Partial<Moderation3dOptions>;
  height?: number;
  /** Workbench focus view (PLAN-003 Q5): controls beside the plot. */
  layout?: "stacked" | "beside";
}>();
const emit = defineEmits<{ change: [options: Moderation3dOptions] }>();

const card = createModeration3dCard(props.frame, props.saved, (options) =>
  emit("change", options),
);

const surface = ref<HTMLDivElement | null>(null);
const note = ref<string | null>(null);
const missing = ref<string | null>(null);
const error = ref<string | null>(null);
let handle: Moderation3dHandle | null = null;

async function draw() {
  if (surface.value === null || !card.canPlot.value) return;
  try {
    handle = await plotModeration3d(surface.value, props.frame, card.options.value);
    // Tint the 3D viewport so its clipping bounds are visible against the
    // white page, and size the plot to the card's viewport — Plotly stays at
    // its 450px default height otherwise. Same upstream gap as the scatter
    // card (PLAN-001 Q8), hence the cast.
    await handle.plotly.relayout(surface.value, {
      "scene.bgcolor": "#eef3f6",
      height: props.height ?? 420,
    } as unknown as PlotlyRelayoutUpdate);
    note.value = handle.note;
    missing.value = missingRowsNote(handle.surface.fitted);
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
watch(
  () => props.height,
  async () => {
    await nextTick();
    await draw();
  },
);
onBeforeUnmount(() => {
  if (handle !== null && surface.value !== null) handle.plotly.purge(surface.value);
});

const selection = (event: Event): string => (event.target as HTMLSelectElement).value;
const slider = (event: Event): number => Number((event.target as HTMLInputElement).value);
const checked = (event: Event): boolean => (event.target as HTMLInputElement).checked;
</script>

<template>
  <section class="moderation3d-card" :class="layout ?? 'stacked'">
    <p v-if="!card.canPlot.value" class="error">
      This dataset needs at least three numeric columns for a moderation
      surface.
    </p>
    <template v-else>
      <div class="controls">
        <label>
          outcome
          <select
            :value="card.options.value.outcome"
            @change="card.set({ outcome: selection($event) })"
          >
            <option v-for="name in card.columns.value" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          predictor
          <select :value="card.options.value.iv" @change="card.set({ iv: selection($event) })">
            <option v-for="name in card.columns.value" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          moderator
          <select :value="card.options.value.mod" @change="card.set({ mod: selection($event) })">
            <option v-for="name in card.columns.value" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          <input
            :checked="card.options.value.interaction ?? true"
            type="checkbox"
            @change="card.set({ interaction: checked($event) })"
          />
          interaction
        </label>
        <label>
          turn
          <input
            :value="card.options.value.zRot ?? 40"
            title="Turn about the vertical axis, in degrees"
            type="range"
            min="0"
            max="360"
            step="5"
            @input="card.set({ zRot: slider($event) })"
          />
        </label>
        <label>
          tilt
          <input
            :value="card.options.value.xRot ?? -70"
            title="Camera tilt, in degrees: −90 is level with the floor"
            type="range"
            min="-90"
            max="0"
            step="5"
            @input="card.set({ xRot: slider($event) })"
          />
        </label>
        <!-- The workbench hangs its exits here, under the last control
             (PLAN-008 Q1). A notebook cell passes nothing. -->
        <slot name="under-controls" />
      </div>
      <div ref="surface" class="surface" :style="{ height: `${props.height ?? 420}px` }"></div>
      <p v-if="error" class="error">{{ error }}</p>
      <template v-else>
        <p v-if="missing" class="note">{{ missing }}</p>
        <p v-if="note" class="note">{{ note }}</p>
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
  font-size: var(--fs-base);
}
.controls input[type="range"] {
  width: 90px;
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
