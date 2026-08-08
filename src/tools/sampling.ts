import {
  mean,
  meanAbsoluteDeviation,
  median,
  quantiles,
  sd,
  seededRng,
} from "@compstats/core";
import type { SamplingState } from "@compstats/core";
import {
  RATING_COUNT,
  isPopulationId,
  populationDraws,
  type PopulationId,
} from "./populations";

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
  median,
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
    population: isPopulationId(saved.population)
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
  /**
   * Where `plotSampling` puts the grid of every density curve.
   *
   * `"data"` is R, and it suits a shape drawn on a window of about its own
   * size. `"frozen"` puts the grid on the window instead, which a shape that
   * reaches far outside its window needs: 512 grid points over a range a
   * thousand times the window leave fewer than one point inside it, and the
   * curve draws as a straight line.
   */
  readonly densityWindow: "data" | "frozen";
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
  const values = populationDraws(id)(
    seededRng(POPULATION_SEED),
    POPULATION_SIZE,
  );
  return POPULATION_WINDOWS[id](values);
}

/**
 * The window rule of each shape. The shapes themselves live in
 * `populations.ts`, which the CI-coverage tool shares; only this tool freezes
 * a window, so only this tool says how wide each one is.
 *
 * A shape with a tail is read trimmed, away from the few extreme values that
 * would otherwise squeeze the bulk of the curve into a tenth of the width.
 * The ratings scale takes neither rule: it is read half a rating outside its
 * ends, which is where a reader expects the edge of a rating scale to sit.
 */
const POPULATION_WINDOWS: Record<
  PopulationId,
  (values: readonly number[]) => Population
> = {
  normal: spanning,
  rightSkew: trimmed(0.005),
  leftSkew: trimmed(0.005),
  bimodal: spanning,
  multimodal: spanning,
  uniform: spanning,
  heavyTail: trimmed(0.005),
  ratings: (values) => holding(values, 0.5, RATING_COUNT + 0.5),
  // The Cauchy is cut ten times deeper than the other tailed shapes, and it
  // is the one shape whose density grid is frozen. At the 0.5% cut its window
  // is 124 wide, where the pile of sample medians draws as a hairline. At the
  // 5% cut the window holds nine tenths of the population, the pile of means
  // fills the panel at every sample size, and the pile of medians still
  // narrows tenfold from a sample of 10 to one of 1000.
  cauchy: (values) => ({ ...trimmed(0.05)(values), densityWindow: "frozen" }),
};

/** Take the window from the range of the values, as the library would. */
function spanning(values: readonly number[]): Population {
  const [min, max] = quantiles(values as number[], [0, 1]);
  return holding(values, min as number, max as number);
}

/**
 * Cut the window away from the tails, at a given share of the values on each
 * side. `trimmed(0.005)` keeps the middle 99%.
 */
function trimmed(cut: number): (values: readonly number[]) => Population {
  return (values) => {
    const [min, max] = quantiles(values as number[], [cut, 1 - cut]);
    return holding(values, min as number, max as number);
  };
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
  return {
    values,
    window: { min: Math.min(0, min), max },
    densityWindow: "data",
  };
}
