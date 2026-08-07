import { describe, expect, test } from "bun:test";

import {
  defaultLoadColumns,
  loadColumnChoices,
  loadedPointsOptions,
} from "./load2d";
import type { PointsOrigin } from "./points";
import type { DataFrame, Point } from "@compstats/core";

/** The widest options shape a load touches, for typed test inputs. */
interface Options {
  points: readonly Point[];
  origin?: PointsOrigin;
  stats?: boolean;
}

const CARS: DataFrame = {
  mpg: [21, 22.8, Number.NaN, 14.3],
  hp: [110, 93, 175, 245],
  name: ["Mazda", "Datsun", "Hornet", "Duster"],
};

const ADMISSIONS: DataFrame = {
  score: [12, 34, 56, 78],
  admit: [0, 0, 1, 1],
};

describe("loadColumnChoices", () => {
  test("regression and pca offer the numeric columns on both axes", () => {
    expect(loadColumnChoices("regression", CARS)).toEqual({
      x: ["mpg", "hp"],
      y: ["mpg", "hp"],
    });
    expect(loadColumnChoices("pca", CARS)).toEqual({
      x: ["mpg", "hp"],
      y: ["mpg", "hp"],
    });
  });

  test("logit offers numeric predictors and binary outcomes", () => {
    expect(loadColumnChoices("logit", ADMISSIONS)).toEqual({
      x: ["score", "admit"],
      y: ["admit"],
    });
  });
});

describe("defaultLoadColumns", () => {
  test("regression and pca take the first two numeric columns", () => {
    expect(defaultLoadColumns("regression", CARS)).toEqual({ x: "mpg", y: "hp" });
  });

  test("logit takes the first binary outcome and another numeric predictor", () => {
    expect(defaultLoadColumns("logit", ADMISSIONS)).toEqual({
      x: "score",
      y: "admit",
    });
  });

  test("answers undefined when the frame cannot back the tool", () => {
    expect(defaultLoadColumns("regression", { a: [1, 2] })).toBeUndefined();
    expect(defaultLoadColumns("logit", CARS)).toBeUndefined();
  });
});

describe("loadedPointsOptions", () => {
  test("replaces the points with the zip and records the origin", () => {
    expect(
      loadedPointsOptions<Options>(
        "regression",
        { points: [{ x: 9, y: 9 }], stats: false },
        { name: "Cars", frame: CARS },
      ),
    ).toEqual({
      stats: false,
      points: [
        { x: 21, y: 110 },
        { x: 22.8, y: 93 },
        { x: 14.3, y: 245 },
      ],
      origin: { dataset: "Cars", x: "mpg", y: "hp", edited: 0 },
    });
  });

  test("takes explicit columns and resets a previous origin's count", () => {
    expect(
      loadedPointsOptions<Options>(
        "regression",
        {
          points: [],
          origin: { dataset: "Old", x: "a", y: "b", edited: 4 },
        },
        { name: "Cars", frame: CARS },
        "hp",
        "mpg",
      ),
    ).toEqual({
      points: [
        { x: 110, y: 21 },
        { x: 93, y: 22.8 },
        { x: 245, y: 14.3 },
      ],
      origin: { dataset: "Cars", x: "hp", y: "mpg", edited: 0 },
    });
  });

  test("falls back to the default columns when a given one is unusable", () => {
    expect(
      loadedPointsOptions<Options>(
        "logit",
        { points: [] },
        { name: "Admissions", frame: ADMISSIONS },
        "score",
        "score",
      ),
    ).toEqual({
      points: [
        { x: 12, y: 0 },
        { x: 34, y: 0 },
        { x: 56, y: 1 },
        { x: 78, y: 1 },
      ],
      origin: { dataset: "Admissions", x: "score", y: "admit", edited: 0 },
    });
  });

  test("leaves the options unchanged when the frame cannot back the tool", () => {
    const current: Options = { points: [{ x: 1, y: 1 }] };
    expect(
      loadedPointsOptions("logit", current, { name: "Cars", frame: CARS }),
    ).toBe(current);
  });
});
