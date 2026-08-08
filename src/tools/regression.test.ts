import { describe, expect, test } from "bun:test";

import {
  canPlotRegression,
  defaultRegressionOptions,
  regressionColumns,
  regressionWindow,
  sanitizeRegressionOptions,
} from "./regression";
import type { DataFrame } from "@compstats/core";

const FRAME: DataFrame = {
  mpg: [21, 22.8, 18.7, 14.3],
  hp: [110, 93, 175, 245],
  name: ["Mazda", "Datsun", "Hornet", "Duster"],
};

describe("regressionColumns and canPlotRegression", () => {
  test("offers the numeric columns, in frame order", () => {
    expect(regressionColumns(FRAME)).toEqual(["mpg", "hp"]);
  });

  test("needs two numeric columns", () => {
    expect(canPlotRegression(FRAME)).toBe(true);
    expect(canPlotRegression({ a: [1, 2], name: ["x", "y"] })).toBe(false);
  });
});

describe("defaultRegressionOptions", () => {
  test("starts as an empty sketch (Q18: a load fills the points later)", () => {
    expect(defaultRegressionOptions()).toEqual({ points: [] });
  });
});

describe("sanitizeRegressionOptions", () => {
  test("keeps clicked points and the display toggles", () => {
    expect(
      sanitizeRegressionOptions({
        points: [
          { x: 1, y: 2 },
          { x: 30.5, y: 40 },
        ],
        regression: false,
        stats: true,
      }),
    ).toEqual({
      points: [
        { x: 1, y: 2 },
        { x: 30.5, y: 40 },
      ],
      regression: false,
      stats: true,
    });
  });

  test("keeps a loaded cell's origin record", () => {
    expect(
      sanitizeRegressionOptions({
        points: [{ x: 1, y: 2 }],
        origin: { dataset: "Cars", x: "mpg", y: "hp", edited: 1 },
      }),
    ).toEqual({
      points: [{ x: 1, y: 2 }],
      origin: { dataset: "Cars", x: "mpg", y: "hp", edited: 1 },
    });
  });

  test("drops malformed points, a malformed origin, and stray fields", () => {
    expect(
      sanitizeRegressionOptions({
        points: [
          { x: 1, y: 2, id: 7 } as unknown as { x: number; y: number },
          { x: Number.NaN, y: 2 },
          "junk" as unknown as { x: number; y: number },
        ],
        origin: { dataset: "Cars" } as never,
      }),
    ).toEqual({ points: [{ x: 1, y: 2 }] });
  });

  test("strips the retired source fields of a pre-Q18 sketch save", () => {
    expect(
      sanitizeRegressionOptions({
        source: "sketch",
        points: [{ x: 1, y: 2 }],
        x: "mpg",
        y: "hp",
        stats: false,
      } as never),
    ).toEqual({ points: [{ x: 1, y: 2 }], stats: false });
  });

  test("falls back to the empty sketch for garbage", () => {
    expect(sanitizeRegressionOptions({} as never)).toEqual({ points: [] });
    expect(sanitizeRegressionOptions({ points: "junk" } as never)).toEqual({
      points: [],
    });
  });
});

describe("regressionWindow", () => {
  test("spans the data with 4% padding on each axis", () => {
    const { xlim, ylim } = regressionWindow([
      { x: 100, y: 10 },
      { x: 200, y: 30 },
    ]);
    expect(xlim).toEqual([96, 204]);
    expect(ylim).toEqual([9.2, 30.8]);
  });

  test("falls back to the R teaching window with no finite values", () => {
    expect(regressionWindow([])).toEqual({
      xlim: [-5, 50],
      ylim: [-5, 50],
    });
  });
});
