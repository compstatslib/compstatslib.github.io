<script setup lang="ts">
// The CI-coverage card (PLAN-001 Phase 6): number inputs over the library's
// plotSampleCi. One call draws one whole simulation from the cell's stored
// seed, so the picture survives a reload exactly; Resample stores a fresh
// seed, which is a new picture.
import { computed, onMounted, ref, watch } from "vue";
import { plotSampleCi, seededRng } from "@compstats/core";
import type { SampleCiSimulation } from "@compstats/core";
import { createSimCard } from "../tools/simCard";
import {
  SAMPLE_CI_POPULATION_CHOICES,
  SAMPLE_CI_RANGES,
  newSampleCiSeed,
  sampleCiMissLines,
  sanitizeSampleCiOptions,
  type SampleCiCellOptions,
} from "../tools/sampleCi";
import { populationDraws, type PopulationId } from "../tools/populations";

const props = defineProps<{
  saved: Partial<SampleCiCellOptions>;
  height?: number;
  /** Workbench focus view (PLAN-003 Q5): controls beside the plot. */
  layout?: "stacked" | "beside";
}>();
const emit = defineEmits<{ change: [options: SampleCiCellOptions] }>();

const card = createSimCard(sanitizeSampleCiOptions, props.saved, (options) =>
  emit("change", options),
);
const surface = ref<HTMLCanvasElement | null>(null);
const error = ref<string | null>(null);
const simulation = ref<SampleCiSimulation | null>(null);

// One line per confidence level: the same sentence twice tells the reader
// that the wider interval misses less often.
const missNotes = computed(() =>
  simulation.value === null ? [] : sampleCiMissLines(simulation.value),
);

function draw() {
  const canvas = surface.value;
  if (canvas === null) return;
  canvas.width = canvas.clientWidth || 640;
  canvas.height = props.height ?? 420;
  const { population, numSamples, sampleSize, seed } = card.options.value;
  try {
    simulation.value = plotSampleCi(canvas, {
      numSamples,
      sampleSize,
      distribution: populationDraws(population),
      rng: seededRng(seed),
    });
    error.value = null;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause);
  }
}

onMounted(draw);
watch(card.options, draw);
watch(() => props.height, draw);

const entry = (event: Event): number => Number((event.target as HTMLInputElement).value);
const picked = (event: Event): string =>
  (event.target as HTMLSelectElement).value;
</script>

<template>
  <section class="sampleci-card" :class="layout ?? 'stacked'">
    <div class="controls">
      <label>
        population
        <select
          :value="card.options.value.population"
          @change="card.set({ population: picked($event) as PopulationId })"
        >
          <option
            v-for="choice in SAMPLE_CI_POPULATION_CHOICES"
            :key="choice.id"
            :value="choice.id"
          >
            {{ choice.label }}
          </option>
        </select>
      </label>
      <label>
        samples
        <input
          :value="card.options.value.numSamples"
          type="number"
          :min="SAMPLE_CI_RANGES.numSamples.min"
          :max="SAMPLE_CI_RANGES.numSamples.max"
          @change="card.set({ numSamples: entry($event) })"
        />
      </label>
      <label>
        sample size
        <input
          :value="card.options.value.sampleSize"
          type="number"
          :min="SAMPLE_CI_RANGES.sampleSize.min"
          :max="SAMPLE_CI_RANGES.sampleSize.max"
          @change="card.set({ sampleSize: entry($event) })"
        />
      </label>
      <button class="action" @click="card.set({ seed: newSampleCiSeed() })">
        Resample
      </button>
      <!-- The workbench hangs its exits here, under the last control
           (PLAN-008 Q1). A notebook cell passes nothing. -->
      <slot name="under-controls" />
    </div>
    <canvas ref="surface" class="surface"></canvas>
    <p v-if="error" class="error">{{ error }}</p>
    <div v-else-if="missNotes.length > 0" class="note">
      <p v-for="(line, index) in missNotes" :key="index">{{ line }}</p>
    </div>
  </section>
</template>

<style scoped>
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 8px;
  align-items: center;
}
.controls label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-base);
}
.controls input[type="number"] {
  width: 70px;
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 3px 6px;
  font-size: var(--fs-md);
}
.controls select {
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 3px 6px;
  font-size: var(--fs-md);
  background: var(--surface);
}
.action {
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--surface);
  font-size: var(--fs-md);
  padding: 4px 10px;
  cursor: pointer;
}
.action:hover {
  background: var(--fill-lite);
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
.note p {
  margin: 2px 0;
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
