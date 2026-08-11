<script setup lang="ts">
// The sampling-distribution card (PLAN-001 Phase 6): selects and a Sample
// button over the library's plotSampling. The accumulated statistic history
// (SamplingState) persists on the cell and is threaded back into every
// draw; the draw stream itself is unseeded, as in the library's own demo —
// a reload resumes the history, and the next press draws fresh samples.
// Draws are explicit (no options watcher): a press already painted its
// picture, and repainting on the state patch would blank the sample panel.
// PLAN-004 adds the population and statistic selects. A change of either one
// empties the pile: a pile that mixes two populations, or two statistics,
// means nothing, and the frozen window would belong to the old population.
import { computed, onMounted, ref, watch } from "vue";
import { plotSampling, type SamplingState } from "@compstats/core";
import { createSimCard } from "../tools/simCard";
import {
  REPS_CHOICES,
  SAMPLE_SIZE_CHOICES,
  STATISTIC_CHOICES,
  samplingMark,
  samplingPopulation,
  samplingStatistic,
  sanitizeSamplingOptions,
  type SamplingCellOptions,
  type StatisticId,
} from "../tools/sampling";
import {
  POPULATION_CHOICES,
  type PopulationId,
} from "../tools/populations";

const props = defineProps<{
  saved: Partial<SamplingCellOptions>;
  height?: number;
  /** Workbench focus view (PLAN-003 Q5): controls beside the plot. */
  layout?: "stacked" | "beside";
}>();
const emit = defineEmits<{ change: [options: SamplingCellOptions] }>();

const card = createSimCard(sanitizeSamplingOptions, props.saved, (options) =>
  emit("change", options),
);
const surface = ref<HTMLCanvasElement | null>(null);
const error = ref<string | null>(null);
const collected = ref(card.options.value.state?.sampleTheta.length ?? 0);

function sized(): HTMLCanvasElement | null {
  const canvas = surface.value;
  if (canvas === null) return null;
  canvas.width = canvas.clientWidth || 640;
  canvas.height = props.height ?? 420;
  return canvas;
}

/** How the readout counts the pile: "sample medians". */
const counted = computed(
  () =>
    STATISTIC_CHOICES.find(
      (choice) => choice.id === card.options.value.statistic,
    )?.counted ?? "statistics",
);

/**
 * The state the next draw starts from.
 *
 * A cell with no pile yet still passes a state, because that is where the
 * library reads the window of all three panels. Each population carries the
 * window that shows it best (PLAN-004), and the range of the values would
 * squeeze a long-tailed shape into a corner.
 */
function startingState(): SamplingState {
  const { population, state } = card.options.value;
  if (state !== undefined) {
    return state;
  }
  const { window } = samplingPopulation(population);
  return { xMin: window.min, xMax: window.max, sampleTheta: [] };
}

/** Repaint population and history without drawing new samples. */
function repaint() {
  const canvas = sized();
  if (canvas === null) return;
  const { population, statistic, sampleSize } = card.options.value;
  try {
    const shape = samplingPopulation(population);
    plotSampling(canvas, shape.values, {
      sampleSize,
      reps: 0,
      state: startingState(),
      densityWindow: shape.densityWindow,
      mark: samplingMark(population, statistic),
    });
    error.value = null;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause);
  }
}

async function sample() {
  const canvas = sized();
  if (canvas === null) return;
  const { population, statistic, sampleSize, reps } = card.options.value;
  try {
    const shape = samplingPopulation(population);
    const result = plotSampling(canvas, shape.values, {
      sampleSize,
      reps,
      theta: samplingStatistic(statistic),
      state: startingState(),
      densityWindow: shape.densityWindow,
      // PLAN-009. The app owns the shapes, so the app says what is true of
      // them. The library computes the other two marks from what it drew.
      mark: samplingMark(population, statistic),
    });
    collected.value = result.state.sampleTheta.length;
    error.value = null;
    await card.set({ state: result.state });
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause);
  }
}

async function reset() {
  await card.set({ state: undefined });
  collected.value = 0;
  repaint();
}

/** Change the population or the statistic, and empty the pile with it. */
async function choose(patch: Partial<SamplingCellOptions>) {
  await card.set({ ...patch, state: undefined });
  collected.value = 0;
  repaint();
}

onMounted(repaint);
watch(() => props.height, repaint);

const selection = (event: Event): number =>
  Number((event.target as HTMLSelectElement).value);
const picked = (event: Event): string =>
  (event.target as HTMLSelectElement).value;
</script>

<template>
  <section class="sampling-card" :class="layout ?? 'stacked'">
    <div class="controls">
      <label>
        population
        <select
          :value="card.options.value.population"
          @change="choose({ population: picked($event) as PopulationId })"
        >
          <option
            v-for="choice in POPULATION_CHOICES"
            :key="choice.id"
            :value="choice.id"
          >
            {{ choice.label }}
          </option>
        </select>
      </label>
      <label>
        statistic
        <select
          :value="card.options.value.statistic"
          @change="choose({ statistic: picked($event) as StatisticId })"
        >
          <option
            v-for="choice in STATISTIC_CHOICES"
            :key="choice.id"
            :value="choice.id"
          >
            {{ choice.label }}
          </option>
        </select>
      </label>
      <label>
        sample size
        <select
          :value="card.options.value.sampleSize"
          @change="card.set({ sampleSize: selection($event) })"
        >
          <option v-for="size in SAMPLE_SIZE_CHOICES" :key="size" :value="size">
            {{ size }}
          </option>
        </select>
      </label>
      <label>
        repetitions
        <select
          :value="card.options.value.reps"
          @change="card.set({ reps: selection($event) })"
        >
          <option v-for="reps in REPS_CHOICES" :key="reps" :value="reps">
            {{ reps }}
          </option>
        </select>
      </label>
      <button class="action" @click="sample">Sample</button>
      <button class="action" @click="reset">Reset</button>
      <span class="readout">{{ counted }} collected: {{ collected }}</span>
      <!-- The workbench hangs its exits here, under the last control
           (PLAN-008 Q1). A notebook cell passes nothing. -->
      <slot name="under-controls" />
    </div>
    <canvas ref="surface" class="surface"></canvas>
    <p v-if="error" class="error">{{ error }}</p>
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
