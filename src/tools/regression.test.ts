import { describe, expect, test } from "bun:test";

import {
  canPlotRegression,
  defaultRegressionOptions,
  regressionColumns,
  regressionPoints,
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
  test("starts on the sketch side without a frame", () => {
    expect(defaultRegressionOptions()).toEqual({ source: "sketch", points: [] });
  });

  test("starts on the data side with a frame, on the first two numeric columns", () => {
    expect(defaultRegressionOptions(FRAME)).toEqual({
      source: "data",
      points: [],
      x: "mpg",
      y: "hp",
    });
  });
});

describe("sanitizeRegressionOptions", () => {
  test("keeps clicked points and the display toggles on the sketch side", () => {
    expect(
      sanitizeRegressionOptions(undefined, {
        source: "sketch",
        points: [
          { x: 1, y: 2 },
          { x: 30.5, y: 40 },
        ],
        regression: false,
        stats: true,
      }),
    ).toEqual({
      source: "sketch",
      points: [
        { x: 1, y: 2 },
        { x: 30.5, y: 40 },
      ],
      regression: false,
      stats: true,
    });
  });

  test("reads a legacy sandbox save (points, no source) as the sketch side", () => {
    expect(
      sanitizeRegressionOptions(undefined, {
        points: [{ x: 1, y: 2 }],
        stats: false,
      } as never),
    ).toEqual({ source: "sketch", points: [{ x: 1, y: 2 }], stats: false });
  });

  test("drops malformed points and strips stray fields", () => {
    expect(
      sanitizeRegressionOptions(undefined, {
        source: "sketch",
        points: [
          { x: 1, y: 2, id: 7 } as unknown as { x: number; y: number },
          { x: Number.NaN, y: 2 },
          "junk" as unknown as { x: number; y: number },
        ],
      }),
    ).toEqual({ source: "sketch", points: [{ x: 1, y: 2 }] });
  });

  test("falls back to the empty sketch for garbage", () => {
    expect(sanitizeRegressionOptions(undefined, {} as never)).toEqual({
      source: "sketch",
      points: [],
    });
    expect(
      sanitizeRegressionOptions(undefined, { points: "junk" } as never),
    ).toEqual({ source: "sketch", points: [] });
  });

  test("repairs the data side against a usable frame", () => {
    expect(
      sanitizeRegressionOptions(FRAME, { source: "data", points: [], x: "gone", y: "hp" }),
    ).toEqual({ source: "data", points: [], x: "mpg", y: "hp" });
    expect(
      sanitizeRegressionOptions(FRAME, { source: "data", points: [], x: "hp", y: "hp" }),
    ).toEqual({ source: "data", points: [], x: "hp", y: "mpg" });
  });

  test("keeps the columns unvalidated while no frame is present", () => {
    expect(
      sanitizeRegressionOptions(undefined, { source: "data", points: [], x: "a", y: "b" }),
    ).toEqual({ source: "data", points: [], x: "a", y: "b" });
  });

  test("keeps both sides at once: a source flip loses nothing", () => {
    const both = sanitizeRegressionOptions(FRAME, {
      source: "sketch",
      points: [{ x: 5, y: 5 }],
      x: "hp",
      y: "mpg",
    });
    expect(both).toEqual({
      source: "sketch",
      points: [{ x: 5, y: 5 }],
      x: "hp",
      y: "mpg",
    });
  });
});

describe("regressionPoints", () => {
  test("zips the chosen columns into points", () => {
    expect(regressionPoints(FRAME, { x: "mpg", y: "hp" })).toEqual([
      { x: 21, y: 110 },
      { x: 22.8, y: 93 },
      { x: 18.7, y: 175 },
      { x: 14.3, y: 245 },
    ]);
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
