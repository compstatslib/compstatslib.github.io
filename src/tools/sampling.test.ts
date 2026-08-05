import { expect, test } from "bun:test";
import {
  REPS_CHOICES,
  SAMPLE_SIZE_CHOICES,
  defaultSamplingOptions,
  samplingPopulation,
  sanitizeSamplingOptions,
} from "./sampling";

test("defaults are the library's: smallest size, one rep, no state", () => {
  expect(defaultSamplingOptions()).toEqual({ sampleSize: 10, reps: 1 });
});

test("the choice lists mirror the upstream gadget's selects", () => {
  expect(SAMPLE_SIZE_CHOICES).toEqual([10, 100, 500, 1000, 5000, 10000]);
  expect(REPS_CHOICES).toEqual([1, 5, 10, 50, 100]);
});

test("sanitize keeps listed choices and a well-formed state", () => {
  const saved = {
    sampleSize: 500,
    reps: 10,
    state: { xMin: -7.5, xMax: 7.2, sampleTheta: [4.1, -3.9] },
  };
  expect(sanitizeSamplingOptions(saved)).toEqual(saved);
});

test("sanitize snaps an unlisted choice back to the default", () => {
  expect(sanitizeSamplingOptions({ sampleSize: 42, reps: 7 })).toEqual({
    sampleSize: 10,
    reps: 1,
  });
});

test("sanitize drops a malformed state", () => {
  expect(
    sanitizeSamplingOptions({
      sampleSize: 100,
      reps: 1,
      state: { xMin: NaN, xMax: 1, sampleTheta: [1] },
    }),
  ).toEqual({ sampleSize: 100, reps: 1 });
  expect(
    sanitizeSamplingOptions({
      sampleSize: 100,
      reps: 1,
      state: { xMin: 0, xMax: 1, sampleTheta: [1, "x" as unknown as number] },
    }),
  ).toEqual({ sampleSize: 100, reps: 1 });
});

test("the population is the demo's seeded bimodal mix, memoized", () => {
  const population = samplingPopulation();
  expect(population).toHaveLength(100000);
  expect(samplingPopulation()).toBe(population);
  const mean = population.reduce((sum, value) => sum + value, 0) / population.length;
  expect(Math.abs(mean)).toBeLessThan(0.1);
});
