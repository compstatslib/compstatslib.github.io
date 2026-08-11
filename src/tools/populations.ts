/**
 * The population shapes the app offers, as generator functions.
 *
 * The library owns the statistics and the generators. This module owns the
 * choice a teacher makes: which shapes to offer, what to call them, and in
 * what order — the same class of choice as `src/data/demos.ts`.
 *
 * Every shape is a `DistributionFn`, the library's own `(rng, n) => number[]`.
 * That is the type `simulateSampleCi` already takes as `distribution`, so one
 * list serves two tools: the sampling tool calls a shape once at a fixed seed
 * and keeps the bag, and the CI-coverage tool hands the shape straight to the
 * library, which draws a fresh population per simulation.
 *
 * Because the two tools ask for different counts — 100 000 and 10 000 — no
 * shape may assume one. Each splits its count so the parts always add up to
 * the whole, and each reduces to exactly the draw PLAN-004 made at 100 000.
 */

import { rcauchy, rlnorm, rnorm, rt, runif } from "@compstats/core";
import type { DistributionFn } from "@compstats/core";

/** Ids of the populations the app can draw from (PLAN-004). */
export type PopulationId =
  | "normal"
  | "rightSkew"
  | "leftSkew"
  | "bimodal"
  | "multimodal"
  | "uniform"
  | "heavyTail"
  | "ratings"
  | "cauchy";

/** One row of a population select. */
export interface PopulationChoice {
  readonly id: PopulationId;
  readonly label: string;
}

/**
 * The population select, in teaching order: the shape a reader expects, then
 * the two skews, then the shapes with more than one peak, then the flat one,
 * then the two that break a reader's expectations.
 */
export const POPULATION_CHOICES: readonly PopulationChoice[] = [
  { id: "normal", label: "Normal" },
  { id: "rightSkew", label: "Skewed right" },
  { id: "leftSkew", label: "Skewed left" },
  { id: "bimodal", label: "Bimodal" },
  { id: "multimodal", label: "Multimodal, lopsided" },
  { id: "uniform", label: "Uniform" },
  { id: "heavyTail", label: "Heavy tails" },
  { id: "ratings", label: "Ratings, 1 to 7" },
  { id: "cauchy", label: "Cauchy, no mean" },
];

/** Whether an id names one of the listed populations. */
export function isPopulationId(id: unknown): id is PopulationId {
  return POPULATION_CHOICES.some((choice) => choice.id === id);
}

// Each parameter below is exported, because the sampling tool derives the true
// value of every statistic in every shape from them (PLAN-009). A number that
// moved here and not there would put a false mark on the population panel, so
// the two must read one set of parameters.

/**
 * The spread of the normal behind the two skewed populations. Half a unit
 * leans the shape far enough to read, and keeps the right tail short enough
 * for a trimmed window to hold the peak.
 */
export const SKEW_SDLOG = 0.5;

/** Where the left-skewed population mirrors the right-skewed one. */
export const SKEW_MIRROR = 4;

/** The centers of the two bimodal peaks. */
export const BIMODAL_CENTERS = [4, -4] as const;

/** The three multimodal peaks: center, spread, and share of the count. */
export const MULTIMODAL_PEAKS = [
  { mean: 0, sd: 0.6, share: 0.45 },
  { mean: 3, sd: 0.9, share: 0.3 },
  { mean: 7, sd: 0.5, share: 0.25 },
] as const;

/** The range of the uniform population. */
export const UNIFORM_RANGE = { min: 0, max: 10 } as const;

/**
 * Degrees of freedom of the heavy-tailed population.
 *
 * The sampling tool's closed forms for this shape are written for two degrees
 * of freedom. Another value needs another derivation.
 */
export const HEAVY_TAIL_DF = 2;

/**
 * How far a heavy-tailed draw may reach. A draw past this is thrown away and
 * drawn again, which touches about four values in ten thousand.
 */
export const HEAVY_TAIL_LIMIT = 30;

/** How often each rating from 1 to 7 appears. The middle ones are common. */
export const RATING_SHARES: readonly number[] = [
  0.05, 0.08, 0.12, 0.2, 0.25, 0.2, 0.1,
];

/**
 * The highest rating on the scale. A caller that draws the ratings population
 * needs it to set the edges of the scale, half a rating outside 1 and this.
 */
export const RATING_COUNT = RATING_SHARES.length;

/**
 * Return the generator of one population shape.
 *
 * @param id Which shape to draw.
 * @returns A `DistributionFn`. It always returns exactly the count asked for.
 */
export function populationDraws(id: PopulationId): DistributionFn {
  switch (id) {
    case "normal":
      return (rng, n) => rnorm(rng, n);
    case "rightSkew":
      return (rng, n) => rlnorm(rng, n, { sdlog: SKEW_SDLOG });
    case "leftSkew":
      // The mirror image of the right-skewed population. The mirror point is
      // far enough out that the trimmed window the sampling tool reads this
      // in stays above zero: a window that reached below zero would clip both
      // spread statistics, which are positive by definition. A few draws in a
      // thousand still land past the mirror and go negative, and the window
      // cuts those off.
      return (rng, n) =>
        rlnorm(rng, n, { sdlog: SKEW_SDLOG }).map(
          (value) => SKEW_MIRROR - value,
        );
    case "bimodal":
      // The library demo's own mix — R's `c(rnorm(1e5, 4), rnorm(1e5, -4))`
      // at seed 42, halved to hold the count. Cells written before PLAN-004
      // drew from this, so the draws stay exactly as they were.
      return (rng, n) => {
        const first = Math.ceil(n / 2);
        return [
          ...rnorm(rng, first, { mean: BIMODAL_CENTERS[0], sd: 1 }),
          ...rnorm(rng, n - first, { mean: BIMODAL_CENTERS[1], sd: 1 }),
        ];
      };
    case "multimodal":
      // Three peaks of different heights at uneven spacing, so neither half
      // of the picture mirrors the other.
      return (rng, n) => {
        const counts = shareCounts(
          MULTIMODAL_PEAKS.map((peak) => peak.share),
          n,
        );
        return MULTIMODAL_PEAKS.flatMap((peak, index) =>
          rnorm(rng, counts[index] as number, { mean: peak.mean, sd: peak.sd }),
        );
      };
    case "uniform":
      return (rng, n) => runif(rng, n, UNIFORM_RANGE);
    case "heavyTail":
      return heavyTail;
    case "ratings":
      return ratings;
    case "cauchy":
      // The standard Cauchy, untrimmed. Nothing holds its range, and that is
      // the point: see the comment on `heavyTail` for the shape beside it.
      return (rng, n) => rcauchy(rng, n);
  }
}

/**
 * A heavy-tailed population: Student t on two degrees of freedom, with the
 * most extreme draws thrown away and drawn again.
 *
 * Two degrees of freedom give a population with no finite variance. A sample
 * mean from it scatters about twice as widely as a sample median of the same
 * sample, and it lands far from the center often enough to see. Three degrees
 * of freedom lose that: the two statistics then scatter almost alike, and the
 * tool would teach nothing the normal population does not.
 *
 * The limit on a draw is a drawing constraint, not a statistical one. The
 * library sets the density grid over the range of the values, on 512 points,
 * as R's `density()` does. Untouched, this population reaches past ±300, one
 * grid step is then more than a unit wide, and the population panel draws a
 * jagged line. The limit holds the range near ±30 and the picture stays
 * smooth. It costs about 0.04% of the draws and leaves the lesson standing.
 *
 * The `cauchy` shape beside it teaches the other half of the lesson, and it
 * needs no limit: the sampling tool freezes its density grid on the drawn
 * window instead. This population keeps its limit all the same, because a
 * truncated shape has a finite variance and so its sample mean does narrow at
 * 1/sqrt(n). That is a lesson about efficiency, and it is not a weak form of
 * the Cauchy one.
 */
const heavyTail: DistributionFn = (rng, n) => {
  const batches: number[][] = [];
  let held = 0;
  while (held < n) {
    const batch = rt(rng, n, HEAVY_TAIL_DF).filter(
      (value) => Math.abs(value) <= HEAVY_TAIL_LIMIT,
    );
    batches.push(batch);
    held += batch.length;
  }
  return batches.flat().slice(0, n);
};

/**
 * A discrete population: whole ratings from 1 to 7, in fixed proportions.
 *
 * A rating scale is a bag of whole values in known shares, so this needs no
 * generator and ignores the one it is given. Two consequences follow, and
 * both are wanted: the bag is the same on every draw, and a CI-coverage
 * simulation over it varies only in which values the samples take.
 */
const ratings: DistributionFn = (_rng, n) => {
  const counts = shareCounts(RATING_SHARES, n);
  return counts.flatMap((count, index) =>
    new Array<number>(count).fill(index + 1),
  );
};

/**
 * Split a count into parts of the given shares, adding up to the whole.
 *
 * Rounding each share on its own loses or gains a value, and a
 * `DistributionFn` must return the count it was asked for. This rounds every
 * part but the largest, and gives the largest whatever is left. At the counts
 * the two tools use the shares divide exactly, so the largest part takes its
 * own rounded value and nothing moves.
 */
function shareCounts(shares: readonly number[], n: number): number[] {
  const largest = shares.reduce(
    (best, share, index) => (share > (shares[best] as number) ? index : best),
    0,
  );
  const counts = shares.map((share, index) =>
    index === largest ? 0 : Math.round(share * n),
  );
  const rest = counts.reduce((total, count) => total + count, 0);
  counts[largest] = n - rest;
  return counts;
}
