import type { SampleCiSimulation } from "@compstats/core";
import { isPopulationId, type PopulationId } from "./populations";

/**
 * The CI-coverage cell (PLAN-001 Phase 6, widened by PLAN-005). One
 * `plotSampleCi` call draws one whole simulation, so a stored seed makes the
 * cell's picture reproducible on resume; a Resample control just patches in a
 * fresh seed.
 */
export interface SampleCiCellOptions {
  /**
   * Which shape the simulated population takes. The sampling tool offers the
   * same eight, so a student can ask both tools about one shape.
   */
  readonly population: PopulationId;
  readonly numSamples: number;
  readonly sampleSize: number;
  readonly seed: number;
}

/** Ranges the card's number inputs offer; the library caps nothing itself. */
export const SAMPLE_CI_RANGES = {
  numSamples: { min: 10, max: 500 },
  sampleSize: { min: 2, max: 1000 },
} as const;

export function newSampleCiSeed(): number {
  return Math.floor(Math.random() * 0x100000000);
}

export function defaultSampleCiOptions(seed?: number): SampleCiCellOptions {
  return {
    population: "normal",
    numSamples: 100,
    sampleSize: 100,
    seed: seed ?? newSampleCiSeed(),
  };
}

/**
 * Repair saved options: the population must be one of the listed shapes,
 * sizes clamp into the card's ranges as whole numbers, a broken size falls
 * back to its default, and a broken seed is drawn fresh (the picture cannot
 * be reproduced anyway without one).
 *
 * A cell saved before the population field carries none. It needs no special
 * case: the card that wrote it never set the library's `distribution`, so the
 * library drew a standard normal, which is what the default names.
 */
export function sanitizeSampleCiOptions(
  saved: Partial<SampleCiCellOptions>,
): SampleCiCellOptions {
  const defaults = defaultSampleCiOptions();
  const size = (field: "numSamples" | "sampleSize"): number => {
    const value = saved[field];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return defaults[field];
    }
    const { min, max } = SAMPLE_CI_RANGES[field];
    return Math.round(Math.min(Math.max(value, min), max));
  };
  const seed =
    typeof saved.seed === "number" && Number.isFinite(saved.seed)
      ? Math.floor(saved.seed)
      : newSampleCiSeed();

  return {
    population: isPopulationId(saved.population)
      ? saved.population
      : defaults.population,
    numSamples: size("numSamples"),
    sampleSize: size("sampleSize"),
    seed,
  };
}

/** How many intervals missed the population mean, per confidence level. */
export interface SampleCiMisses {
  readonly total: number;
  readonly at95: number;
  readonly at99: number;
}

/**
 * Count the misses at each level separately. The library's own
 * `excludesPopulationMean` is R's four-way OR over both intervals, which the
 * teaching readout cannot split, so this reads the two intervals directly.
 *
 * A sample of one gives NaN bounds, whose comparisons are all false — the
 * interval counts as covering, which is what R does when it drops NA from its
 * `bad` set.
 */
export function sampleCiMisses(simulation: SampleCiSimulation): SampleCiMisses {
  const misses = (low: number, high: number): boolean =>
    low > simulation.populationMean || high < simulation.populationMean;

  return {
    total: simulation.intervals.length,
    at95: simulation.intervals.filter(({ ci95 }) => misses(ci95.low, ci95.high))
      .length,
    at99: simulation.intervals.filter(({ ci99 }) => misses(ci99.low, ci99.high))
      .length,
  };
}

/** The card's readout: one line per confidence level, in the same words. */
export function sampleCiMissLines(simulation: SampleCiSimulation): string[] {
  const { total, at95, at99 } = sampleCiMisses(simulation);
  const line = (missed: number, level: number, alpha: string): string =>
    `${missed} of ${total} intervals miss the population mean at ${level}% confidence (α=${alpha}).`;

  return [line(at95, 95, "0.05"), line(at99, 99, "0.01")];
}
