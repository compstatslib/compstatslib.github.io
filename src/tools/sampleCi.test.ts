import { expect, test } from "bun:test";
import {
  SAMPLE_CI_POPULATION_CHOICES,
  defaultSampleCiOptions,
  newSampleCiSeed,
  sampleCiMissLines,
  sampleCiMisses,
  sanitizeSampleCiOptions,
} from "./sampleCi";
import type { PopulationId } from "./populations";

test("defaults are the library's, with the given seed", () => {
  expect(defaultSampleCiOptions(7)).toEqual({
    population: "normal",
    numSamples: 100,
    sampleSize: 100,
    seed: 7,
  });
});

test("sanitize keeps a listed population", () => {
  expect(
    sanitizeSampleCiOptions({ population: "heavyTail", seed: 1 }).population,
  ).toBe("heavyTail");
});

test("sanitize snaps an unlisted population to the normal one", () => {
  expect(
    sanitizeSampleCiOptions({
      population: "gamma" as unknown as PopulationId,
      seed: 1,
    }).population,
  ).toBe("normal");
});

/**
 * A cell saved before this field carries no `population` at all. The card
 * that wrote it never set the library's `distribution`, so the library drew
 * a standard normal — which is what `normal` names. Unlike the sampling
 * tool's own missing field, this one needs no special case: the default is
 * already the population the old cell drew.
 */
test("a cell saved before the field reads as the normal population it drew", () => {
  expect(
    sanitizeSampleCiOptions({ numSamples: 100, sampleSize: 100, seed: 1 })
      .population,
  ).toBe("normal");
});

test("an omitted seed is drawn fresh, as a whole number", () => {
  const options = defaultSampleCiOptions();
  expect(Number.isInteger(options.seed)).toBe(true);
  expect(options.seed).toBeGreaterThanOrEqual(0);
});

test("sanitize keeps sensible values, flooring the seed", () => {
  expect(
    sanitizeSampleCiOptions({ numSamples: 50, sampleSize: 25, seed: 3.7 }),
  ).toEqual({
    population: "normal",
    numSamples: 50,
    sampleSize: 25,
    seed: 3,
  });
});

test("sanitize clamps the sizes into range as whole numbers", () => {
  expect(
    sanitizeSampleCiOptions({ numSamples: 0, sampleSize: 1e9, seed: 1 }),
  ).toEqual({
    population: "normal",
    numSamples: 10,
    sampleSize: 1000,
    seed: 1,
  });
});

test("sanitize replaces a missing or broken seed with a fresh one", () => {
  const repaired = sanitizeSampleCiOptions({ numSamples: 100, seed: NaN });
  expect(Number.isInteger(repaired.seed)).toBe(true);
  expect(repaired.sampleSize).toBe(100);
});

test("newSampleCiSeed returns a fresh whole number", () => {
  expect(Number.isInteger(newSampleCiSeed())).toBe(true);
});

// --- the coverage readout ---------------------------------------------

const simulation = (
  rows: readonly { ci95: [number, number]; ci99: [number, number] }[],
) => ({
  populationMean: 0,
  populationSd: 1,
  intervals: rows.map(({ ci95, ci99 }) => ({
    mean: 0,
    sd: 1,
    standardError: 0.1,
    ci95: { low: ci95[0], high: ci95[1] },
    ci99: { low: ci99[0], high: ci99[1] },
    excludesPopulationMean: false,
  })),
});

test("misses are counted per confidence level", () => {
  const counts = sampleCiMisses(
    simulation([
      { ci95: [-1, 1], ci99: [-2, 2] }, // covers at both levels
      { ci95: [0.5, 1.5], ci99: [-0.5, 2.5] }, // misses at 95% only
      { ci95: [1, 2], ci99: [0.5, 2.5] }, // misses at both levels
      { ci95: [-2, -1], ci99: [-2.5, -0.5] }, // misses low at both
    ]),
  );
  expect(counts).toEqual({ total: 4, at95: 3, at99: 2 });
});

test("an interval with no spread (NaN) counts as covering, as in R", () => {
  const counts = sampleCiMisses(
    simulation([{ ci95: [NaN, NaN], ci99: [NaN, NaN] }]),
  );
  expect(counts).toEqual({ total: 1, at95: 0, at99: 0 });
});

test("the readout names both levels with their alphas", () => {
  expect(
    sampleCiMissLines(
      simulation([
        { ci95: [-1, 1], ci99: [-2, 2] },
        { ci95: [0.5, 1.5], ci99: [1, 2] },
      ]),
    ),
  ).toEqual([
    "1 of 2 intervals miss the population mean at 95% confidence (α=0.05).",
    "1 of 2 intervals miss the population mean at 99% confidence (α=0.01).",
  ]);
});

test("the CI-coverage tool does not offer the Cauchy population", () => {
  // Its window is the population mean, half a population standard deviation
  // each side. A Cauchy population has neither, so the picture would have no
  // window to draw in. PLAN-005 also measured that a normal-theory interval
  // breaks on skew, not on tail weight, so the shape teaches nothing here.
  expect(SAMPLE_CI_POPULATION_CHOICES.map((choice) => choice.id)).not.toContain(
    "cauchy",
  );
  expect(SAMPLE_CI_POPULATION_CHOICES).toHaveLength(8);
});

test("sanitize snaps the Cauchy population back to the normal one", () => {
  expect(
    sanitizeSampleCiOptions({ population: "cauchy", seed: 1 }).population,
  ).toBe("normal");
});
