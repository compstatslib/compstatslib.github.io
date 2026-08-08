import { expect, test } from "bun:test";
import { drawSamples, quantile, sd, seededRng } from "@compstats/core";
import {
  POPULATION_CHOICES,
  REPS_CHOICES,
  SAMPLE_SIZE_CHOICES,
  STATISTIC_CHOICES,
  defaultSamplingOptions,
  samplingPopulation,
  samplingStatistic,
  sanitizeSamplingOptions,
  type PopulationId,
  type StatisticId,
} from "./sampling";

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

test("the population list holds eight shapes, in teaching order", () => {
  expect(POPULATION_CHOICES.map((choice) => choice.id)).toEqual([
    "normal",
    "rightSkew",
    "leftSkew",
    "bimodal",
    "multimodal",
    "uniform",
    "heavyTail",
    "ratings",
  ]);
  for (const choice of POPULATION_CHOICES) {
    expect(choice.label.length).toBeGreaterThan(0);
  }
});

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
  const rng = seededRng(7);
  for (const { id } of POPULATION_CHOICES) {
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
