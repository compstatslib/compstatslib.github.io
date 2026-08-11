import { expect, test } from "bun:test";
import {
  drawSamples,
  mean,
  meanAbsoluteDeviation,
  median,
  quantile,
  sd,
  seededRng,
} from "@compstats/core";
import {
  POPULATION_TRUTHS,
  REPS_CHOICES,
  SAMPLE_SIZE_CHOICES,
  STATISTIC_CHOICES,
  defaultSamplingOptions,
  samplingMark,
  samplingPopulation,
  samplingStatistic,
  sanitizeSamplingOptions,
  type StatisticId,
} from "./sampling";
import {
  POPULATION_CHOICES,
  populationDraws,
  type PopulationId,
} from "./populations";

test("defaults are a normal population, the mean, and the library's sizes", () => {
  expect(defaultSamplingOptions()).toEqual({
    population: "normal",
    statistic: "mean",
    sampleSize: 10,
    reps: 1,
  });
});

test("the choice lists mirror the upstream gadget's selects", () => {
  expect(SAMPLE_SIZE_CHOICES).toEqual([10, 100, 500, 1000, 5000, 10000]);
  expect(REPS_CHOICES).toEqual([1, 5, 10, 50, 100]);
});

// The population list itself is checked in `populations.test.ts`, which owns
// it. This file checks only what the sampling tool adds: a window per shape.

test("the statistic list holds two of location and two of spread", () => {
  expect(STATISTIC_CHOICES.map((choice) => choice.id)).toEqual([
    "mean",
    "median",
    "sd",
    "meanAbsDev",
  ]);
});

test("the statistic labels name the mean absolute deviation in full", () => {
  const labels = STATISTIC_CHOICES.map((choice) => choice.label).join(" ");
  expect(labels.toLowerCase()).toContain("mean absolute deviation");
  // R's mad() is the median absolute deviation. The abbreviation covers both,
  // so the UI must not use it.
  expect(labels).not.toContain("MAD");
});

test("sanitize keeps listed choices and a well-formed state", () => {
  const saved = {
    population: "uniform" as const,
    statistic: "median" as const,
    sampleSize: 500,
    reps: 10,
    state: { xMin: -7.5, xMax: 7.2, sampleTheta: [4.1, -3.9] },
  };
  expect(sanitizeSamplingOptions(saved)).toEqual(saved);
});

test("sanitize snaps an unlisted choice back to the default", () => {
  expect(
    sanitizeSamplingOptions({
      population: "gamma" as unknown as PopulationId,
      statistic: "variance" as unknown as StatisticId,
      sampleSize: 42,
      reps: 7,
    }),
  ).toEqual({
    population: "normal",
    statistic: "mean",
    sampleSize: 10,
    reps: 1,
  });
});

test("a save from before the menus keeps the bimodal population it drew", () => {
  // Cells saved by the one-population card carry no population field. The
  // population they drew from was the bimodal mix, so that is what they get.
  expect(sanitizeSamplingOptions({ sampleSize: 100, reps: 5 })).toEqual({
    population: "bimodal",
    statistic: "mean",
    sampleSize: 100,
    reps: 5,
  });
});

test("sanitize drops a malformed state", () => {
  expect(
    sanitizeSamplingOptions({
      population: "normal",
      statistic: "mean",
      sampleSize: 100,
      reps: 1,
      state: { xMin: NaN, xMax: 1, sampleTheta: [1] },
    }),
  ).toEqual({
    population: "normal",
    statistic: "mean",
    sampleSize: 100,
    reps: 1,
  });
  expect(
    sanitizeSamplingOptions({
      population: "normal",
      statistic: "mean",
      sampleSize: 100,
      reps: 1,
      state: { xMin: 0, xMax: 1, sampleTheta: [1, "x" as unknown as number] },
    }),
  ).toEqual({
    population: "normal",
    statistic: "mean",
    sampleSize: 100,
    reps: 1,
  });
});

test("the bimodal population is the demo's seeded mix, memoized", () => {
  const population = samplingPopulation("bimodal");
  expect(population.values).toHaveLength(100000);
  expect(samplingPopulation("bimodal")).toBe(population);
  const mean =
    population.values.reduce((sum, value) => sum + value, 0) /
    population.values.length;
  expect(Math.abs(mean)).toBeLessThan(0.1);
});

test("every population holds finite values and a window around them", () => {
  for (const { id } of POPULATION_CHOICES) {
    const { values, window } = samplingPopulation(id);
    expect(values).toHaveLength(100000);
    expect(values.every((value) => Number.isFinite(value))).toBe(true);
    expect(window.min).toBeLessThan(window.max);
    // The window is a reading window, not the range. It cuts the tails of a
    // skewed shape, and it pads a discrete one, but it always holds the bulk.
    const middle = quantile(values as number[], 0.5);
    expect(middle).toBeGreaterThan(window.min);
    expect(middle).toBeLessThan(window.max);
    expect(samplingPopulation(id)).toBe(samplingPopulation(id));
  }
});

test("the skewed pair are mirror images of each other", () => {
  const right = samplingPopulation("rightSkew");
  const left = samplingPopulation("leftSkew");
  // left = 4 - right, value by value.
  expect(left.values.slice(0, 5)).toEqual(
    right.values.slice(0, 5).map((value) => 4 - value),
  );
});

test("the ratings population holds whole ratings from 1 to 7", () => {
  const { values, window } = samplingPopulation("ratings");
  const seen = new Set(values);
  expect([...seen].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  // The high edge pads half a rating. The low edge reaches zero, so a sample
  // of one repeated rating still shows its spread of zero.
  expect(window).toEqual({ min: 0, max: 7.5 });
  // The middle ratings are the common ones, so the shape is not uniform.
  const fives = values.filter((value) => value === 5).length;
  const ones = values.filter((value) => value === 1).length;
  expect(fives).toBeGreaterThan(ones);
});

test("the heavy-tailed population scatters the mean far more than the median", () => {
  // This is why the population is in the list. Student t on two degrees of
  // freedom has no finite variance, so one extreme value drags the sample
  // mean and leaves the sample median where it was.
  const { values } = samplingPopulation("heavyTail");
  const rng = seededRng(3);
  const scatter = (statistic: StatisticId): number => {
    const { thetas } = drawSamples(rng, values, {
      sampleSize: 10,
      reps: 400,
      theta: samplingStatistic(statistic),
    });
    return sd(thetas as number[]);
  };
  expect(scatter("mean")).toBeGreaterThan(1.4 * scatter("median"));
  // No draw passes the limit that keeps the density grid fine enough to draw.
  expect(values.every((value) => Math.abs(value) <= 30)).toBe(true);
});

test("each statistic computes what its label says", () => {
  const sample = [2, 4, 4, 4, 5, 5, 7, 9];
  expect(samplingStatistic("mean")(sample)).toBeCloseTo(5, 12);
  expect(samplingStatistic("median")(sample)).toBeCloseTo(4.5, 12);
  // R's sd, with the n - 1 denominator: sqrt(32 / 7).
  expect(samplingStatistic("sd")(sample)).toBeCloseTo(Math.sqrt(32 / 7), 12);
  // Distances from the mean: 3, 1, 1, 1, 0, 0, 2, 4 -> 12 / 8.
  expect(samplingStatistic("meanAbsDev")(sample)).toBeCloseTo(1.5, 12);
});

test("every statistic of every population lands inside the population's window", () => {
  // The three panels share one window (R's own design). A statistic that
  // falls outside it gets clipped away, so the picture would look empty.
  //
  // The Cauchy population is the deliberate exception, and the next test
  // states it: its sample mean has no window to fall inside, because it does
  // not settle at any sample size. That is the whole reason it is offered.
  const rng = seededRng(7);
  for (const { id } of POPULATION_CHOICES) {
    if (id === "cauchy") continue;
    const { values, window } = samplingPopulation(id);
    for (const { id: statistic } of STATISTIC_CHOICES) {
      for (const sampleSize of [10, 100]) {
        const { thetas } = drawSamples(rng, values, {
          sampleSize,
          reps: 20,
          theta: samplingStatistic(statistic),
        });
        for (const theta of thetas) {
          expect(theta).toBeGreaterThanOrEqual(window.min);
          expect(theta).toBeLessThanOrEqual(window.max);
        }
      }
    }
  }
});

test("the Cauchy sample mean never settles, while its median does", () => {
  // PLAN-006, the gate. 1/sqrt(n) predicts a tenfold narrowing from a sample
  // of 10 to one of 1000. The median keeps that schedule and the mean ignores
  // it, because a Cauchy population breaks the precondition of the central
  // limit theorem. The spread is measured as an interquartile range: a Cauchy
  // has no standard deviation to measure.
  const { values } = samplingPopulation("cauchy");
  const spread = (statistic: StatisticId, sampleSize: number): number => {
    const { thetas } = drawSamples(seededRng(5), values, {
      sampleSize,
      reps: 400,
      theta: samplingStatistic(statistic),
    });
    const low = quantile(thetas as number[], 0.25);
    const high = quantile(thetas as number[], 0.75);
    return high - low;
  };

  const meanNarrowing = spread("mean", 10) / spread("mean", 1000);
  const medianNarrowing = spread("median", 10) / spread("median", 1000);

  expect(meanNarrowing).toBeLessThan(2);
  expect(medianNarrowing).toBeGreaterThan(6);
});

test("the Cauchy window is cut deeper than the other tailed shapes", () => {
  // The shipped trimmed rule, at 0.5% and 99.5%, leaves a window 124 wide,
  // where the pile of medians draws as a hairline. The 5% and 95% cut holds
  // nine tenths of the population and shows both piles.
  const { values, window } = samplingPopulation("cauchy");
  const outside = values.filter(
    (value) => value < window.min || value > window.max,
  ).length;

  expect(window.max).toBeGreaterThan(5);
  expect(window.max).toBeLessThan(8);
  expect(window.min).toBeLessThan(-5);
  expect(outside / values.length).toBeCloseTo(0.1, 2);
});

// PLAN-009. The library marks the chosen statistic on all three panels, and it
// takes the population's true value from here. The value is a fact about the
// shape, not about the bag of 100 000 values the tool samples from: the
// arithmetic mean of that bag is a number even for the Cauchy, and a mark from
// it would teach the opposite of the lesson.

test("every population declares every statistic", () => {
  for (const { id } of POPULATION_CHOICES) {
    const truths = POPULATION_TRUTHS[id];
    for (const { id: statistic } of STATISTIC_CHOICES) {
      const value = truths[statistic];
      expect(value === null || Number.isFinite(value)).toBe(true);
    }
  }
});

test("each declared value matches a large draw of its shape", () => {
  // The declared values are closed forms, or a numeric solve where no closed
  // form exists. This is the check on them, not their source. Each tolerance
  // is the scatter of the measurement, not the accuracy of the claim.
  const COUNT = 200000;
  const SEED = 2026;
  const measurers: Record<StatisticId, (values: number[]) => number> = {
    mean,
    median,
    sd,
    meanAbsDev: meanAbsoluteDeviation,
  };
  const tolerances: Partial<Record<PopulationId, Partial<Record<StatisticId, number>>>> =
    {
      // Almost no density sits near zero between the two bimodal peaks, so the
      // measured median wanders far while the true one stays at zero.
      bimodal: { median: 0.2 },
      // A heavy tail unsettles the measured standard deviation itself: the
      // draw's few extreme values move it, and a bigger draw finds more.
      heavyTail: { sd: 0.05 },
    };

  for (const { id } of POPULATION_CHOICES) {
    const values = populationDraws(id)(seededRng(SEED), COUNT);
    for (const { id: statistic } of STATISTIC_CHOICES) {
      const declared = POPULATION_TRUTHS[id][statistic];
      if (declared === null) continue;
      const tolerance = tolerances[id]?.[statistic] ?? 0.02;
      expect(
        Math.abs(declared - measurers[statistic](values)),
      ).toBeLessThan(tolerance);
    }
  }
});

test("the Cauchy declares a median and nothing else", () => {
  // This is the point of the feature. A standard Cauchy has no mean, no
  // standard deviation and no mean absolute deviation, so the population panel
  // draws no mark for those three and says so.
  expect(POPULATION_TRUTHS.cauchy).toEqual({
    mean: null,
    median: 0,
    sd: null,
    meanAbsDev: null,
  });
});

test("every declared value fits inside its population's frozen window", () => {
  // The three panels share one window, frozen on the first draw. A mark
  // outside it draws a caret instead of a line, which is right for a statistic
  // that wandered and wrong for a fact about the shape.
  for (const { id } of POPULATION_CHOICES) {
    const { window } = samplingPopulation(id);
    const center = POPULATION_TRUTHS[id].mean;
    for (const choice of STATISTIC_CHOICES) {
      const declared = POPULATION_TRUTHS[id][choice.id];
      if (declared === null) continue;
      // A spread draws as a span around the mean, so the span is what has to
      // fit, not the distance on its own.
      const reach =
        choice.kind === "spread" && center !== null
          ? [center - declared, center + declared]
          : [declared];
      for (const value of reach) {
        expect(value).toBeGreaterThanOrEqual(window.min);
        expect(value).toBeLessThanOrEqual(window.max);
      }
    }
  }
});

test("the mark carries the kind, the value, the center and the word", () => {
  expect(samplingMark("normal", "mean")).toEqual({
    kind: "location",
    populationValue: 0,
    populationCenter: 0,
    label: "mean",
  });
  // A spread hangs from the population's mean.
  expect(samplingMark("uniform", "sd")).toEqual({
    kind: "spread",
    populationValue: 10 / Math.sqrt(12),
    populationCenter: 5,
    label: "standard deviation",
  });
  // The Cauchy has no mean to hang anything from, and no spread to hang.
  expect(samplingMark("cauchy", "sd")).toEqual({
    kind: "spread",
    populationValue: null,
    populationCenter: null,
    label: "standard deviation",
  });
});

test("only the Cauchy population freezes the density grid", () => {
  // Every other shape is drawn on a window of about its own size, so R's own
  // grid resolves it. The Cauchy reaches past a thousand, and a grid over
  // that range would put fewer than one point inside the window.
  for (const { id } of POPULATION_CHOICES) {
    expect(samplingPopulation(id).densityWindow).toBe(
      id === "cauchy" ? "frozen" : "data",
    );
  }
});
