<script setup lang="ts">
// The matrix-inverse card (PLAN-001 Phase 6): four sliders over the
// library's plotMatrixInverse. Quirk carried from R: a singular matrix
// draws nothing (solve() errors before plot() runs) — sizing the canvas
// clears it, and the card shows its own notice instead.
import { computed, onMounted, ref, watch } from "vue";
import { plotMatrixInverse } from "@compstats/core";
import type { MatrixInversion } from "@compstats/core";
import { createSimCard } from "../tools/simCard";
import {
  MATRIX_RANGE,
  sanitizeMatrixInverseOptions,
  type MatrixInverseCellOptions,
} from "../tools/matrixInverse";

const props = defineProps<{
  saved: Partial<MatrixInverseCellOptions>;
  height?: number;
  /** Workbench focus view (PLAN-003 Q5): controls beside the plot. */
  layout?: "stacked" | "beside";
}>();
const emit = defineEmits<{ change: [options: MatrixInverseCellOptions] }>();

const card = createSimCard(sanitizeMatrixInverseOptions, props.saved, (options) =>
  emit("change", options),
);
const surface = ref<HTMLCanvasElement | null>(null);
const error = ref<string | null>(null);
const result = ref<MatrixInversion | null>(null);

const FIELDS = ["x1", "y1", "x2", "y2"] as const;

const singularNote = computed(() =>
  result.value?.singularity !== null && result.value !== null
    ? "This matrix is singular: its columns overlap, so it has no inverse."
    : null,
);

function draw() {
  const canvas = surface.value;
  if (canvas === null) return;
  // Sizing resets the bitmap, so a singular no-op draw leaves a blank
  // canvas rather than a stale picture.
  canvas.width = canvas.clientWidth || 640;
  canvas.height = props.height ?? 420;
  try {
    result.value = plotMatrixInverse(canvas, card.options.value);
    error.value = null;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause);
  }
}

onMounted(draw);
watch(card.options, draw);
watch(() => props.height, draw);

const slider = (event: Event): number => Number((event.target as HTMLInputElement).value);
</script>

<template>
  <section class="matrix-card" :class="layout ?? 'stacked'">
    <div class="controls">
      <label v-for="field in FIELDS" :key="field">
        {{ field }}
        <input
          :value="card.options.value[field]"
          type="range"
          :min="MATRIX_RANGE.min"
          :max="MATRIX_RANGE.max"
          :step="MATRIX_RANGE.step"
          @input="card.set({ [field]: slider($event) })"
        />
        <span class="readout">{{ card.options.value[field].toFixed(1) }}</span>
      </label>
      <!-- The workbench hangs its exits here, under the last control
           (PLAN-008 Q1). A notebook cell passes nothing. -->
      <slot name="under-controls" />
    </div>
    <canvas ref="surface" class="surface"></canvas>
    <p v-if="error" class="error">{{ error }}</p>
    <p v-else-if="singularNote" class="error">{{ singularNote }}</p>
    <p v-else-if="result" class="note">
      determinant = {{ result.determinant.toFixed(3) }}
    </p>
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
  min-width: 4ch;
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
