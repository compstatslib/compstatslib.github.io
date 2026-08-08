import { describe, expect, test } from "bun:test";
import { mean, median, quantiles, rnorm, seededRng } from "@compstats/core";

import {
  POPULATION_CHOICES,
  isPopulationId,
  populationDraws,
  type PopulationId,
} from "./populations";

/** Every count a caller of this module uses, and one that divides badly. */
const COUNTS = [1000, 10000, 100000, 999];

test("lists nine shapes in teaching order", () => {
  expect(POPULATION_CHOICES.map((choice) => choice.id)).toEqual([
    "normal",
    "rightSkew",
    "leftSkew",
    "bimodal",
    "multimodal",
    "uniform",
    "heavyTail",
    "ratings",
    "cauchy",
  ]);
});

test("gives every shape a label to show", () => {
  for (const choice of POPULATION_CHOICES) {
    expect(choice.label.length).toBeGreaterThan(0);
  }
});

test("accepts only a listed id", () => {
  expect(isPopulationId("normal")).toBe(true);
  expect(isPopulationId("heavyTail")).toBe(true);
  expect(isPopulationId("cauchy")).toBe(true);
  expect(isPopulationId("gamma")).toBe(false);
  expect(isPopulationId(undefined)).toBe(false);
  expect(isPopulationId(7)).toBe(false);
});

describe("populationDraws", () => {
  // The CI-coverage tool asks for 10 000 values and the sampling tool for
  // 100 000, so no shape may assume one count. 999 catches a shape that
  // splits its count and loses a value to rounding.
  test("returns exactly the count asked for, at every count", () => {
    for (const { id } of POPULATION_CHOICES) {
      for (const n of COUNTS) {
        expect(populationDraws(id)(seededRng(42), n)).toHaveLength(n);
      }
    }
  });

  test("returns only finite values", () => {
    for (const { id } of POPULATION_CHOICES) {
      const values = populationDraws(id)(seededRng(42), 1000);
      expect(values.every((value) => Number.isFinite(value))).toBe(true);
    }
  });

  test("gives one seed one population", () => {
    for (const { id } of POPULATION_CHOICES) {
      const first = populationDraws(id)(seededRng(7), 1000);
      const second = populationDraws(id)(seededRng(7), 1000);
      expect(second).toEqual(first);
    }
  });

  test("gives different seeds different populations, except the ratings bag", () => {
    for (const { id } of POPULATION_CHOICES) {
      const first = populationDraws(id)(seededRng(1), 1000);
      const second = populationDraws(id)(seededRng(2), 1000);
      if (id === "ratings") {
        // A rating scale is a fixed bag of whole values in fixed shares, so
        // it takes nothing from the generator and never changes.
        expect(second).toEqual(first);
      } else {
        expect(second).not.toEqual(first);
      }
    }
  });

  /**
   * The one shape with a back-compatible pin. A sampling cell saved before
   * PLAN-004 drew from this mix, so its accumulated statistics belong to
   * these exact values. See `sanitizeSamplingOptions`.
   */
  test("draws the bimodal mix exactly as PLAN-004 did", () => {
    const rng = seededRng(42);
    const expected = [
      ...rnorm(rng, 50000, { mean: 4, sd: 1 }),
      ...rnorm(rng, 50000, { mean: -4, sd: 1 }),
    ];
    expect(populationDraws("bimodal")(seededRng(42), 100000)).toEqual(expected);
  });

  test("centers the normal shape on zero", () => {
    const values = populationDraws("normal")(seededRng(42), 100000);
    expect(Math.abs(mean(values))).toBeLessThan(0.05);
  });

  test("leans the right-skewed shape right, and the left one left", () => {
    const right = populationDraws("rightSkew")(seededRng(42), 100000);
    const left = populationDraws("leftSkew")(seededRng(42), 100000);
    expect(mean(right)).toBeGreaterThan(median(right));
    expect(mean(left)).toBeLessThan(median(left));
  });

  /**
   * The mirror point of the left skew is chosen so that the trimmed window
   * the sampling tool reads it in — the 0.5% and 99.5% points — stays above
   * zero. A window that reached below zero would clip both spread
   * statistics, which are positive by definition. A few draws in a thousand
   * do fall past the mirror and go negative; the window cuts them off.
   */
  test("keeps the trimmed window of both skewed shapes above zero", () => {
    for (const id of ["rightSkew", "leftSkew"] as PopulationId[]) {
      const values = populationDraws(id)(seededRng(42), 100000);
      const [low] = quantiles(values, [0.005]);
      expect(low as number).toBeGreaterThan(0);
    }
  });

  test("puts the two bimodal peaks either side of zero", () => {
    const values = populationDraws("bimodal")(seededRng(42), 10000);
    const high = values.filter((value) => value > 0);
    const low = values.filter((value) => value < 0);
    expect(Math.abs(high.length - low.length)).toBeLessThan(20);
    expect(Math.abs(mean(high) - 4)).toBeLessThan(0.1);
    expect(Math.abs(mean(low) + 4)).toBeLessThan(0.1);
  });

  /**
   * The three peaks carry 45%, 30% and 25% of the count. Counting them in
   * bands split between the peaks — below 1.5, 1.5 to 5, above 5 — separates
   * them by thousands of values. Counting them in equal windows around each
   * center does not: the widest peak spills out of its window and the
   * narrowest does not, which pulls the two apart by less than rounding.
   */
  test("gives the multimodal shape three peaks of falling weight", () => {
    const values = populationDraws("multimodal")(seededRng(42), 100000);
    const band = (low: number, high: number): number =>
      values.filter((value) => value >= low && value < high).length;
    const first = band(Number.NEGATIVE_INFINITY, 1.5);
    const second = band(1.5, 5);
    const third = band(5, Number.POSITIVE_INFINITY);
    expect(first).toBeGreaterThan(second + 5000);
    expect(second).toBeGreaterThan(third + 1000);
  });

  test("holds the uniform shape inside its range", () => {
    const values = populationDraws("uniform")(seededRng(42), 100000);
    expect(values.every((value) => value >= 0 && value < 10)).toBe(true);
    expect(Math.abs(mean(values) - 5)).toBeLessThan(0.1);
  });

  test("holds the heavy tail inside its drawing limit", () => {
    const values = populationDraws("heavyTail")(seededRng(42), 100000);
    expect(values.every((value) => Math.abs(value) <= 30)).toBe(true);
    // Two degrees of freedom: far wider than a normal, still centered.
    expect(Math.abs(median(values))).toBeLessThan(0.05);
    expect(values.some((value) => Math.abs(value) > 10)).toBe(true);
  });

  test("gives the ratings shape whole values from 1 to 7", () => {
    const values = populationDraws("ratings")(seededRng(42), 10000);
    expect(
      values.every((value) => Number.isInteger(value) && value >= 1 && value <= 7),
    ).toBe(true);
  });

  test("keeps the ratings shares, with the middle ratings the common ones", () => {
    const n = 10000;
    const values = populationDraws("ratings")(seededRng(42), n);
    const share = (rating: number): number =>
      values.filter((value) => value === rating).length / n;
    expect(share(5)).toBeGreaterThan(share(4));
    expect(share(4)).toBeGreaterThan(share(3));
    expect(share(3)).toBeGreaterThan(share(2));
    expect(share(1)).toBeLessThan(0.08);
    expect(Math.abs(share(5) - 0.25)).toBeLessThan(0.01);
  });

  test("draws a standard Cauchy, at its own quantiles", () => {
    // R: qcauchy(c(0.25, 0.5, 0.75)) is -1, 0, 1. The shape has no mean and
    // no variance, so only quantiles can pin it.
    const values = populationDraws("cauchy")(seededRng(11), 200000);
    const [low, middle, high] = quantiles(values, [0.25, 0.5, 0.75]);

    expect(middle as number).toBeCloseTo(0, 1);
    expect(low as number).toBeCloseTo(-1, 1);
    expect(high as number).toBeCloseTo(1, 1);
  });

  test("lets the Cauchy tail reach far past every other shape", () => {
    // Nothing trims it. That is what makes its sample mean refuse to settle,
    // and it is why the sampling tool freezes the density grid for it.
    const values = populationDraws("cauchy")(seededRng(12), 100000);
    const widest = Math.max(...values.map((value) => Math.abs(value)));

    expect(widest).toBeGreaterThan(1000);
  });
});
