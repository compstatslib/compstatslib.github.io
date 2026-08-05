import { expect, test } from "bun:test";
import {
  defaultSampleCiOptions,
  newSampleCiSeed,
  sanitizeSampleCiOptions,
} from "./sampleCi";

test("defaults are the library's, with the given seed", () => {
  expect(defaultSampleCiOptions(7)).toEqual({
    numSamples: 100,
    sampleSize: 100,
    seed: 7,
  });
});

test("an omitted seed is drawn fresh, as a whole number", () => {
  const options = defaultSampleCiOptions();
  expect(Number.isInteger(options.seed)).toBe(true);
  expect(options.seed).toBeGreaterThanOrEqual(0);
});

test("sanitize keeps sensible values, flooring the seed", () => {
  expect(
    sanitizeSampleCiOptions({ numSamples: 50, sampleSize: 25, seed: 3.7 }),
  ).toEqual({ numSamples: 50, sampleSize: 25, seed: 3 });
});

test("sanitize clamps the sizes into range as whole numbers", () => {
  expect(
    sanitizeSampleCiOptions({ numSamples: 0, sampleSize: 1e9, seed: 1 }),
  ).toEqual({ numSamples: 10, sampleSize: 1000, seed: 1 });
});

test("sanitize replaces a missing or broken seed with a fresh one", () => {
  const repaired = sanitizeSampleCiOptions({ numSamples: 100, seed: NaN });
  expect(Number.isInteger(repaired.seed)).toBe(true);
  expect(repaired.sampleSize).toBe(100);
});

test("newSampleCiSeed returns a fresh whole number", () => {
  expect(Number.isInteger(newSampleCiSeed())).toBe(true);
});
