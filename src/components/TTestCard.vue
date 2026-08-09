<script setup lang="ts">
// The t-test power card (PLAN-001 Phase 6): app-owned sliders over the
// library's plotTTest, which redraws the whole canvas cheaply per call and
// returns plain stats. Deterministic — the options are the whole picture.
import { onMounted, ref, watch } from "vue";
import { plotTTest } from "@compstats/core";
import { createSimCard } from "../tools/simCard";
import {
  T_TEST_RANGES,
  sanitizeTTestOptions,
  type TTestCellOptions,
} from "../tools/tTest";

const props = defineProps<{
  saved: Partial<TTestCellOptions>;
  height?: number;
  /** Workbench focus view (PLAN-003 Q5): controls beside the plot. */
  layout?: "stacked" | "beside";
}>();
const emit = defineEmits<{ change: [options: TTestCellOptions] }>();

const card = createSimCard(sanitizeTTestOptions, props.saved, (options) =>
  emit("change", options),
);
const surface = ref<HTMLCanvasElement | null>(null);
const error = ref<string | null>(null);
const power = ref<number | null>(null);

const SLIDERS = [
  { field: "diff", label: "difference" },
  { field: "sd", label: "std dev" },
  { field: "n", label: "sample size" },
  { field: "alpha", label: "alpha" },
] as const;

function draw() {
  const canvas = surface.value;
  if (canvas === null) return;
  canvas.width = canvas.clientWidth || 640;
  canvas.height = props.height ?? 420;
  try {
    power.value = plotTTest(canvas, card.options.value).power;
    error.value = null;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause);
  }
}

onMounted(draw);
watch(card.options, draw);
watch(() => props.height, draw);

const slider = (event: Event): number => Number((event.target as HTMLInputElement).value);
const checked = (event: Event): boolean => (event.target as HTMLInputElement).checked;
</script>

<template>
  <section class="ttest-card" :class="layout ?? 'stacked'">
    <div class="controls">
      <label v-for="{ field, label } in SLIDERS" :key="field">
        {{ label }}
        <input
          :value="card.options.value[field]"
          type="range"
          :min="T_TEST_RANGES[field].min"
          :max="T_TEST_RANGES[field].max"
          :step="T_TEST_RANGES[field].step"
          @input="card.set({ [field]: slider($event) })"
        />
        <span class="readout">{{ card.options.value[field] }}</span>
      </label>
      <label>
        <input
          :checked="card.options.value.errorMatrix ?? false"
          type="checkbox"
          @change="card.set({ errorMatrix: checked($event) })"
        />
        error matrix
      </label>
      <!-- The workbench hangs its exits here, under the last control
           (PLAN-008 Q1). A notebook cell passes nothing. -->
      <slot name="under-controls" />
    </div>
    <canvas ref="surface" class="surface"></canvas>
    <p v-if="error" class="error">{{ error }}</p>
    <p v-else-if="power !== null" class="note">power = {{ power.toFixed(3) }}</p>
  </section>
</template>

<style scoped>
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
.readout {
  font-family: var(--font-mono);
  font-size: var(--fs-sm);
  color: var(--ink2);
  min-width: 3ch;
}
.surface {
  display: block;
  width: 100%;
  border: 1px solid #e3e7ea;
  border-radius: 8px;
  box-shadow: 0 1px 2px rgba(30, 36, 42, 0.06), 0 4px 12px rgba(30, 36, 42, 0.08);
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
