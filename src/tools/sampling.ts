import { rnorm, seededRng } from "@compstats/core";
import type { SamplingState } from "@compstats/core";

/**
 * The sampling-distribution cell (PLAN-001 Phase 6): the two select values
 * plus the accumulated statistic history, which the library hands back from
 * every draw and takes in again (`PlotSamplingOptions.state`). The draw
 * stream itself is deliberately unseeded, as in the library's own demo —
 * pressing Sample after a reload gives new samples; the accumulated history
 * is what resumes.
 */
export interface SamplingCellOptions {
  readonly sampleSize: number;
  readonly reps: number;
  readonly state?: SamplingState;
}

/** The upstream gadget's select rows, in its order. */
export const SAMPLE_SIZE_CHOICES: readonly number[] = [
  10, 100, 500, 1000, 5000, 10000,
];
export const REPS_CHOICES: readonly number[] = [1, 5, 10, 50, 100];

export function defaultSamplingOptions(): SamplingCellOptions {
  return { sampleSize: 10, reps: 1 };
}

function wellFormedState(state: unknown): state is SamplingState {
  if (typeof state !== "object" || state === null) {
    return false;
  }
  const { xMin, xMax, sampleTheta } = state as Partial<SamplingState>;
  return (
    typeof xMin === "number" &&
    Number.isFinite(xMin) &&
    typeof xMax === "number" &&
    Number.isFinite(xMax) &&
    Array.isArray(sampleTheta) &&
    sampleTheta.every(
      (theta) => typeof theta === "number" && Number.isFinite(theta),
    )
  );
}

/**
 * Repair saved options: each select value must be one of its listed choices
 * (anything else returns to the default), and the accumulated state survives
 * only when every field of it is a finite number.
 */
export function sanitizeSamplingOptions(
  saved: Partial<SamplingCellOptions>,
): SamplingCellOptions {
  const defaults = defaultSamplingOptions();
  return {
    sampleSize: SAMPLE_SIZE_CHOICES.includes(saved.sampleSize as number)
      ? (saved.sampleSize as number)
      : defaults.sampleSize,
    reps: REPS_CHOICES.includes(saved.reps as number)
      ? (saved.reps as number)
      : defaults.reps,
    ...(wellFormedState(saved.state) && { state: saved.state }),
  };
}

let population: readonly number[] | null = null;

/**
 * The population every sampling cell draws from: the library demo's own
 * seeded bimodal mix — R's `c(rnorm(1e5, 4), rnorm(1e5, -4))` at seed 42 —
 * built once and shared, so every cell and every reload shows the same
 * shape.
 */
export function samplingPopulation(): readonly number[] {
  if (population === null) {
    const rng = seededRng(42);
    population = [
      ...rnorm(rng, 50000, { mean: 4, sd: 1 }),
      ...rnorm(rng, 50000, { mean: -4, sd: 1 }),
    ];
  }
  return population;
}
