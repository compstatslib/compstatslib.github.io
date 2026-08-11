import {
  mean,
  meanAbsoluteDeviation,
  median,
  normalCdf,
  quantiles,
  sd,
  seededRng,
} from "@compstats/core";
import type { SamplingMarkOptions, SamplingState } from "@compstats/core";
import {
  BIMODAL_CENTERS,
  HEAVY_TAIL_LIMIT,
  MULTIMODAL_PEAKS,
  RATING_COUNT,
  RATING_SHARES,
  SKEW_MIRROR,
  SKEW_SDLOG,
  UNIFORM_RANGE,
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
  /**
   * A place on the axis, or a distance from a center (PLAN-009).
   *
   * A place marks a panel with a line. A distance drawn as a place says
   * nothing, so a spread marks the first two panels with a span around a mean.
   */
  readonly kind: "location" | "spread";
  /** The singular word the mark note uses: "no true mean". */
  readonly singular: string;
}

/**
 * The statistic select: two of location and two of spread, each pair holding
 * one statistic that an extreme value moves and one that it barely moves.
 *
 * The label writes "mean absolute deviation" in full. R's `mad()` is the
 * *median* absolute deviation, so the abbreviation names two statistics.
 */
export const STATISTIC_CHOICES: readonly StatisticChoice[] = [
  {
    id: "mean",
    label: "Mean",
    counted: "sample means",
    kind: "location",
    singular: "mean",
  },
  {
    id: "median",
    label: "Median",
    counted: "sample medians",
    kind: "location",
    singular: "median",
  },
  {
    id: "sd",
    label: "Standard deviation",
    counted: "sample standard deviations",
    kind: "spread",
    singular: "standard deviation",
  },
  {
    id: "meanAbsDev",
    label: "Mean absolute deviation",
    counted: "sample mean absolute deviations",
    kind: "spread",
    singular: "mean absolute deviation",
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

/** The true value of each statistic in one population. Null where none is. */
export type PopulationTruths = Record<StatisticId, number | null>;

/**
 * What is true of each shape, for the mark on the population panel (PLAN-009).
 *
 * These are facts about the shape, not about the bag of 100 000 values the
 * tool samples from. The arithmetic mean of the Cauchy bag is a number, and
 * the sampling distribution of the sample mean does center on it, but the
 * Cauchy has no mean. A mark taken from the bag would teach the opposite of
 * the lesson, so the Cauchy declares null and the panel writes `no true mean`.
 *
 * Every cell is a closed form, except the multimodal median, which has none
 * and comes from a numeric solve. Each cell says which it is. The parameters
 * come from `populations.ts`, which owns the shapes, and
 * `sampling.test.ts` checks every cell against a large draw.
 *
 * The table sits here rather than in `populations.ts` for the reason the
 * window table does: `populations.ts` is shared with the CI-coverage tool,
 * which marks nothing.
 */
export const POPULATION_TRUTHS: Record<PopulationId, PopulationTruths> = {
  // Closed forms. The standard normal: E|Z| is sqrt(2 / pi).
  normal: {
    mean: 0,
    median: 0,
    sd: 1,
    meanAbsDev: Math.sqrt(2 / Math.PI),
  },
  // Closed forms for the lognormal with meanlog 0. Its median is exp(0) = 1,
  // and E|X - EX| is 2 * EX * (2 * Phi(sdlog / 2) - 1).
  rightSkew: {
    mean: lognormalMean(),
    median: 1,
    sd: lognormalSd(),
    meanAbsDev: lognormalMeanAbsDev(),
  },
  // The mirror at SKEW_MIRROR. A mirror moves a place and leaves a distance.
  leftSkew: {
    mean: SKEW_MIRROR - lognormalMean(),
    median: SKEW_MIRROR - 1,
    sd: lognormalSd(),
    meanAbsDev: lognormalMeanAbsDev(),
  },
  // Closed forms for a half-and-half mix of two unit normals at +/- 4. The
  // mean and the median are 0 by symmetry, and the variance is 1 + 4^2.
  bimodal: {
    mean: 0,
    median: 0,
    sd: Math.sqrt(1 + BIMODAL_CENTERS[0] ** 2),
    meanAbsDev: foldedNormalMean(BIMODAL_CENTERS[0], 1, 0),
  },
  // Closed forms from the mixture, except the median: a mixture CDF has no
  // closed inverse. That number is the bisection root of the mixture CDF at
  // 0.5, to sixteen digits.
  multimodal: {
    mean: mixtureMean(),
    median: 2.1303583973537625,
    sd: mixtureSd(),
    meanAbsDev: mixtureMeanAbsDev(),
  },
  // Closed forms for the uniform on [min, max]: the range over sqrt(12), and
  // a quarter of the range.
  uniform: {
    mean: (UNIFORM_RANGE.min + UNIFORM_RANGE.max) / 2,
    median: (UNIFORM_RANGE.min + UNIFORM_RANGE.max) / 2,
    sd: (UNIFORM_RANGE.max - UNIFORM_RANGE.min) / Math.sqrt(12),
    meanAbsDev: (UNIFORM_RANGE.max - UNIFORM_RANGE.min) / 4,
  },
  // Closed forms for Student t on two degrees of freedom, cut at the limit.
  // The cut is what makes the two spreads exist: the untruncated shape has no
  // variance at all. The mean and the median are 0 by symmetry.
  heavyTail: {
    mean: 0,
    median: 0,
    sd: Math.sqrt(truncatedTVariance()),
    meanAbsDev: truncatedTMeanAbsDev(),
  },
  // Exact sums over the share vector: the ratings population is a bag of whole
  // values in known shares, so every one of the four comes out of it.
  ratings: {
    mean: ratingMean(),
    median: ratingMedian(),
    sd: ratingSd(),
    meanAbsDev: ratingMeanAbsDev(),
  },
  // The point of the feature. A standard Cauchy has no mean, so it has no
  // standard deviation and no mean absolute deviation either. Its median is 0.
  cauchy: { mean: null, median: 0, sd: null, meanAbsDev: null },
};

/**
 * What the library needs to mark the chosen statistic on all three panels.
 *
 * A spread hangs from the population's mean, which is null for a shape that
 * has none. The library then draws no span, which is right: a span at an
 * invented center would say something this table does not.
 *
 * @param population Which shape the samples come from.
 * @param statistic Which statistic each sample gives up.
 * @returns The mark option to pass to `plotSampling`.
 */
export function samplingMark(
  population: PopulationId,
  statistic: StatisticId,
): SamplingMarkOptions {
  const truths = POPULATION_TRUTHS[population];
  const choice = STATISTIC_CHOICES.find(
    (row) => row.id === statistic,
  ) as StatisticChoice;
  return {
    kind: choice.kind,
    populationValue: truths[statistic],
    populationCenter: truths.mean,
    label: choice.singular,
  };
}

/** The mean of the lognormal behind the two skewed shapes: exp(sdlog^2 / 2). */
function lognormalMean(): number {
  return Math.exp(SKEW_SDLOG ** 2 / 2);
}

/** Its standard deviation: sqrt(exp(sdlog^2) - 1) times its mean. */
function lognormalSd(): number {
  return Math.sqrt(Math.exp(SKEW_SDLOG ** 2) - 1) * lognormalMean();
}

/** Its mean absolute deviation: 2 * mean * (2 * Phi(sdlog / 2) - 1). */
function lognormalMeanAbsDev(): number {
  return 2 * lognormalMean() * (2 * normalCdf(SKEW_SDLOG / 2) - 1);
}

/**
 * E|X - c| for X drawn from one normal peak.
 *
 * With d = (c - mu) / sigma, it is sigma * (2 * phi(d) + d * (2 * Phi(d) - 1)).
 * At c = mu this reduces to sigma * sqrt(2 / pi), the half-normal mean.
 */
function foldedNormalMean(mu: number, sigma: number, c: number): number {
  const d = (c - mu) / sigma;
  const density = Math.exp(-(d ** 2) / 2) / Math.sqrt(2 * Math.PI);
  return sigma * (2 * density + d * (2 * normalCdf(d) - 1));
}

/** The mean of the multimodal mixture: the shares weigh the peak centers. */
function mixtureMean(): number {
  return MULTIMODAL_PEAKS.reduce(
    (total, peak) => total + peak.share * peak.mean,
    0,
  );
}

/**
 * Its standard deviation. A mixture's second moment is the weighted sum of
 * each peak's, and the variance is that sum less the square of the mean.
 */
function mixtureSd(): number {
  const second = MULTIMODAL_PEAKS.reduce(
    (total, peak) => total + peak.share * (peak.sd ** 2 + peak.mean ** 2),
    0,
  );
  return Math.sqrt(second - mixtureMean() ** 2);
}

/** Its mean absolute deviation: the shares weigh each peak's own. */
function mixtureMeanAbsDev(): number {
  const center = mixtureMean();
  return MULTIMODAL_PEAKS.reduce(
    (total, peak) =>
      total + peak.share * foldedNormalMean(peak.mean, peak.sd, center),
    0,
  );
}

/**
 * The share of a Student t on two degrees of freedom that the cut keeps.
 *
 * That shape has the closed CDF F(x) = (1 + x / sqrt(x^2 + 2)) / 2, so the
 * share inside the cut is the limit over sqrt(limit^2 + 2).
 */
function truncatedTShare(): number {
  return HEAVY_TAIL_LIMIT / Math.sqrt(HEAVY_TAIL_LIMIT ** 2 + 2);
}

/**
 * The variance of that cut shape.
 *
 * The integral of x^2 f(x) has the closed form 2 * (ln(sec + tan) - sin) under
 * x = sqrt(2) tan(theta), and the cut share normalizes it. Its mean is 0, so
 * the second moment is the variance.
 */
function truncatedTVariance(): number {
  const secant = Math.sqrt(1 + HEAVY_TAIL_LIMIT ** 2 / 2);
  const tangent = HEAVY_TAIL_LIMIT / Math.SQRT2;
  const sine = HEAVY_TAIL_LIMIT / Math.sqrt(HEAVY_TAIL_LIMIT ** 2 + 2);
  return (2 * (Math.log(secant + tangent) - sine)) / truncatedTShare();
}

/** Its mean absolute deviation, which is E|X| because its mean is 0. */
function truncatedTMeanAbsDev(): number {
  const reach = 1 - 1 / Math.sqrt(1 + HEAVY_TAIL_LIMIT ** 2 / 2);
  return (Math.SQRT2 * reach) / truncatedTShare();
}

/** The mean rating: the shares weigh the ratings 1 to 7. */
function ratingMean(): number {
  return RATING_SHARES.reduce(
    (total, share, index) => total + share * (index + 1),
    0,
  );
}

/** The middle rating: the first one whose share carries the count past half. */
function ratingMedian(): number {
  let below = 0;
  for (const [index, share] of RATING_SHARES.entries()) {
    below += share;
    if (below >= 0.5) {
      return index + 1;
    }
  }
  return RATING_COUNT;
}

/** The spread of the ratings, from the shares. */
function ratingSd(): number {
  const center = ratingMean();
  return Math.sqrt(
    RATING_SHARES.reduce(
      (total, share, index) => total + share * (index + 1 - center) ** 2,
      0,
    ),
  );
}

/** Their mean absolute deviation, from the shares. */
function ratingMeanAbsDev(): number {
  const center = ratingMean();
  return RATING_SHARES.reduce(
    (total, share, index) => total + share * Math.abs(index + 1 - center),
    0,
  );
}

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
