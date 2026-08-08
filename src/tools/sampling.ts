import {
  mean,
  meanAbsoluteDeviation,
  quantile,
  quantiles,
  rnorm,
  runif,
  sd,
  seededRng,
} from "@compstats/core";
import type { Rng, SamplingState } from "@compstats/core";

/**
 * The sampling-distribution cell (PLAN-001 Phase 6, widened by PLAN-004): the
 * four select values plus the accumulated statistic history, which the
 * library hands back from every draw and takes in again
 * (`PlotSamplingOptions.state`). The draw stream itself is deliberately
 * unseeded, as in the library's own demo — pressing Sample after a reload
 * gives new samples; the accumulated history is what resumes.
 */
export interface SamplingCellOptions {
  /** Which population the samples come from. */
  readonly population: PopulationId;
  /** Which statistic each sample gives up. R's `theta`. */
  readonly statistic: StatisticId;
  readonly sampleSize: number;
  readonly reps: number;
  readonly state?: SamplingState;
}

/** The upstream gadget's select rows, in its order. */
export const SAMPLE_SIZE_CHOICES: readonly number[] = [
  10, 100, 500, 1000, 5000, 10000,
];
export const REPS_CHOICES: readonly number[] = [1, 5, 10, 50, 100];

/** Ids of the populations the tool can draw from (PLAN-004). */
export type PopulationId =
  | "normal"
  | "rightSkew"
  | "leftSkew"
  | "bimodal"
  | "multimodal"
  | "uniform"
  | "heavyTail"
  | "ratings";

/** One row of the population select. */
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
];

/** Ids of the statistics a sample can give up (PLAN-004). */
export type StatisticId = "mean" | "median" | "sd" | "meanAbsDev";

/** One row of the statistic select. */
export interface StatisticChoice {
  readonly id: StatisticId;
  readonly label: string;
  /** How the readout counts them: "sample medians". */
  readonly counted: string;
}

/**
 * The statistic select: two of location and two of spread, each pair holding
 * one statistic that an extreme value moves and one that it barely moves.
 *
 * The label writes "mean absolute deviation" in full. R's `mad()` is the
 * *median* absolute deviation, so the abbreviation names two statistics.
 */
export const STATISTIC_CHOICES: readonly StatisticChoice[] = [
  { id: "mean", label: "Mean", counted: "sample means" },
  { id: "median", label: "Median", counted: "sample medians" },
  {
    id: "sd",
    label: "Standard deviation",
    counted: "sample standard deviations",
  },
  {
    id: "meanAbsDev",
    label: "Mean absolute deviation",
    counted: "sample mean absolute deviations",
  },
];

const STATISTICS: Record<StatisticId, (sample: readonly number[]) => number> = {
  mean,
  // R's `median()` is the type-7 quantile at 0.5, which is what this is.
  median: (sample) => quantile(sample, 0.5),
  sd,
  meanAbsDev: meanAbsoluteDeviation,
};

/** Return the function that takes one statistic from a sample. */
export function samplingStatistic(
  id: StatisticId,
): (sample: readonly number[]) => number {
  return STATISTICS[id];
}

export function defaultSamplingOptions(): SamplingCellOptions {
  return {
    population: "normal",
    statistic: "mean",
    sampleSize: 10,
    reps: 1,
  };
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

/** Whether an id names one of the listed populations. */
function knownPopulation(id: unknown): id is PopulationId {
  return POPULATION_CHOICES.some((choice) => choice.id === id);
}

/** Whether an id names one of the listed statistics. */
function knownStatistic(id: unknown): id is StatisticId {
  return STATISTIC_CHOICES.some((choice) => choice.id === id);
}

/**
 * Repair saved options: each select value must be one of its listed choices
 * (anything else returns to the default), and the accumulated state survives
 * only when every field of it is a finite number.
 *
 * A cell saved before PLAN-004 carries no `population` field at all. The card
 * that wrote it drew from the bimodal mix, and its accumulated statistics and
 * frozen window belong to that population, so the missing field reads as
 * `bimodal` rather than as the new default.
 */
export function sanitizeSamplingOptions(
  saved: Partial<SamplingCellOptions>,
): SamplingCellOptions {
  const defaults = defaultSamplingOptions();
  const beforeTheMenus = !("population" in saved);
  return {
    population: knownPopulation(saved.population)
      ? saved.population
      : beforeTheMenus
        ? "bimodal"
        : defaults.population,
    statistic: knownStatistic(saved.statistic)
      ? saved.statistic
      : defaults.statistic,
    sampleSize: SAMPLE_SIZE_CHOICES.includes(saved.sampleSize as number)
      ? (saved.sampleSize as number)
      : defaults.sampleSize,
    reps: REPS_CHOICES.includes(saved.reps as number)
      ? (saved.reps as number)
      : defaults.reps,
    ...(wellFormedState(saved.state) && { state: saved.state }),
  };
}

/** The horizontal window the three panels share. */
export interface SamplingWindow {
  readonly min: number;
  readonly max: number;
}

/** A population and the window to read it in. */
export interface Population {
  readonly values: readonly number[];
  readonly window: SamplingWindow;
}

/** How many values every population holds. R's demo uses the same count. */
const POPULATION_SIZE = 100000;

/** The seed every population draws from, so a reload shows one shape. */
const POPULATION_SEED = 42;

const populations = new Map<PopulationId, Population>();

/**
 * The population a sampling cell draws from, built once and shared.
 *
 * Every population comes from one seed, so every cell and every reload shows
 * the same shape.
 *
 * The window is not always the range of the values. `plotSampling` freezes
 * the window of all three panels at the range of the population on its first
 * call, which a long tail ruins: a few extreme values squeeze the bulk of the
 * curve into a tenth of the width. A population with a tail therefore carries
 * a window cut at its 0.5% and 99.5% points, and the card passes that window
 * in through the first state. Values outside it get clipped, and the count in
 * the third panel still holds them.
 *
 * The window must also hold every statistic the tool can take from a sample,
 * for the same reason: a spread statistic outside the window would draw
 * nothing. `sampling.test.ts` checks this for every population and statistic.
 *
 * @param id Which population to build.
 * @returns The values and the window, memoized per id.
 */
export function samplingPopulation(id: PopulationId): Population {
  const held = populations.get(id);
  if (held !== undefined) {
    return held;
  }
  const built = buildPopulation(id);
  populations.set(id, built);
  return built;
}

function buildPopulation(id: PopulationId): Population {
  const rng = seededRng(POPULATION_SEED);
  switch (id) {
    case "normal":
      return spanning(rnorm(rng, POPULATION_SIZE));
    case "rightSkew":
      return trimmed(lognormal(rng));
    case "leftSkew":
      // The mirror image of the right-skewed population, about 2. The mirror
      // stays positive on purpose: a population that sat below zero would
      // clip both spread statistics, which are positive by definition.
      return trimmed(lognormal(rng).map((value) => 4 - value));
    case "bimodal":
      // The library demo's own mix — R's `c(rnorm(1e5, 4), rnorm(1e5, -4))`
      // at seed 42, halved to hold the population size. Cells written before
      // PLAN-004 drew from this, so the draws stay exactly as they were.
      return spanning([
        ...rnorm(rng, POPULATION_SIZE / 2, { mean: 4, sd: 1 }),
        ...rnorm(rng, POPULATION_SIZE / 2, { mean: -4, sd: 1 }),
      ]);
    case "multimodal":
      // Three peaks of different heights at uneven spacing, so neither half
      // of the picture mirrors the other.
      return spanning([
        ...rnorm(rng, 45000, { mean: 0, sd: 0.6 }),
        ...rnorm(rng, 30000, { mean: 3, sd: 0.9 }),
        ...rnorm(rng, 25000, { mean: 7, sd: 0.5 }),
      ]);
    case "uniform":
      return spanning(runif(rng, POPULATION_SIZE, { min: 0, max: 10 }));
    case "heavyTail":
      return trimmed(heavyTail(rng));
    case "ratings":
      return ratings();
  }
}

/** A right-skewed population: the exponential of a normal draw. */
function lognormal(rng: Rng): number[] {
  return rnorm(rng, POPULATION_SIZE).map((z) => Math.exp(0.5 * z));
}

/** Degrees of freedom of the heavy-tailed population. */
const HEAVY_TAIL_DF = 2;

/**
 * How far a heavy-tailed draw may reach. A draw past this is thrown away and
 * drawn again, which touches about four values in ten thousand.
 */
const HEAVY_TAIL_LIMIT = 30;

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
 * A Cauchy population would teach it better still, and the app cannot draw
 * one at all: its range runs to tens of thousands, and no limit tight enough
 * to draw it leaves the shape intact. See PLAN-004 for what that would need
 * from the library.
 */
function heavyTail(rng: Rng): number[] {
  const batches: number[][] = [];
  let held = 0;
  while (held < POPULATION_SIZE) {
    const batch = studentT(rng, HEAVY_TAIL_DF, POPULATION_SIZE).filter(
      (value) => Math.abs(value) <= HEAVY_TAIL_LIMIT,
    );
    batches.push(batch);
    held += batch.length;
  }
  return batches.flat().slice(0, POPULATION_SIZE);
}

/**
 * Draw from Student t: `t = z / sqrt(chi2 / df)`, with the chi-square built
 * from `df` squared normal draws.
 */
function studentT(rng: Rng, df: number, n: number): number[] {
  const z = rnorm(rng, n);
  const squares = Array.from({ length: df }, () => rnorm(rng, n));
  return z.map((value, index) => {
    const chiSquare = squares.reduce(
      (total, draws) => total + (draws[index] as number) ** 2,
      0,
    );
    return value / Math.sqrt(chiSquare / df);
  });
}

/** How often each rating from 1 to 7 appears. The middle ones are common. */
const RATING_SHARES: readonly number[] = [
  0.05, 0.08, 0.12, 0.2, 0.25, 0.2, 0.1,
];

/**
 * A discrete population: whole ratings from 1 to 7, in fixed proportions.
 *
 * A population is a bag of values, so the proportions need no generator. The
 * window pads half a rating on each side, which is where a reader expects the
 * edge of a rating scale to sit.
 */
function ratings(): Population {
  const values = RATING_SHARES.flatMap((share, index) =>
    new Array<number>(Math.round(share * POPULATION_SIZE)).fill(index + 1),
  );
  return holding(values, 0.5, RATING_SHARES.length + 0.5);
}

/** Take the window from the range of the values, as the library would. */
function spanning(values: readonly number[]): Population {
  const [min, max] = quantiles(values as number[], [0, 1]);
  return holding(values, min as number, max as number);
}

/** Cut the window at the 0.5% and 99.5% points, away from the tails. */
function trimmed(values: readonly number[]): Population {
  const [min, max] = quantiles(values as number[], [0.005, 0.995]);
  return holding(values, min as number, max as number);
}

/**
 * Build the population, with a window that always reaches zero.
 *
 * Both spread statistics are zero or more, and a sample of a population that
 * sits above zero can still have a spread near zero. A window that started
 * above zero would clip those values away, so every window holds it.
 */
function holding(
  values: readonly number[],
  min: number,
  max: number,
): Population {
  return { values, window: { min: Math.min(0, min), max } };
}
