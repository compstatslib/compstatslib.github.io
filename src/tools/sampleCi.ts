import type { SampleCiSimulation } from "@compstats/core";
import {
  POPULATION_CHOICES,
  type PopulationChoice,
  type PopulationId,
} from "./populations";

/**
 * The CI-coverage cell (PLAN-001 Phase 6, widened by PLAN-005). One
 * `plotSampleCi` call draws one whole simulation, so a stored seed makes the
 * cell's picture reproducible on resume; a Resample control just patches in a
 * fresh seed.
 */
export interface SampleCiCellOptions {
  /**
   * Which shape the simulated population takes. It is one of
   * `SAMPLE_CI_POPULATION_CHOICES`, the eight this tool shares with the
   * sampling tool, so a student can ask both tools about one shape.
   */
  readonly population: PopulationId;
  readonly numSamples: number;
  readonly sampleSize: number;
  readonly seed: number;
}

/**
 * The population select of this tool: every shape but the Cauchy.
 *
 * `plotSampleCi` opens its window at the population mean, half a population
 * standard deviation each side. A Cauchy population has neither a mean nor a
 * standard deviation, so the window would come from a sample figure that
 * swings by orders of magnitude between simulations, and the picture would
 * have nothing steady to draw in.
 *
 * The shape would teach nothing here in any case. PLAN-005 measured all eight
 * shapes against this tool and found that **skew** breaks a normal-theory
 * interval. A symmetric heavy tail makes the interval over-cover, because an
 * extreme value grows the sample standard deviation faster than it moves the
 * sample mean. A Cauchy population would only do more of that.
 */
export const SAMPLE_CI_POPULATION_CHOICES: readonly PopulationChoice[] =
  POPULATION_CHOICES.filter((choice) => choice.id !== "cauchy");

/** Whether an id names a shape this tool offers. */
function isSampleCiPopulation(id: unknown): id is PopulationId {
  return SAMPLE_CI_POPULATION_CHOICES.some((choice) => choice.id === id);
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
 * library drew a standard normal, which is what the default names. A cell that
 * names the Cauchy shape falls back the same way, because this tool does not
 * offer it.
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
    population: isSampleCiPopulation(saved.population)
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
