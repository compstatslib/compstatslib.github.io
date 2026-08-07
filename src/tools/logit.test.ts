import { describe, expect, test } from "bun:test";

import {
  binaryColumns,
  canPlotLogit,
  defaultLogitOptions,
  logitPoints,
  logitSandboxRightEdge,
  sanitizeLogitOptions,
} from "./logit";
import type { DataFrame } from "@compstats/core";

const FRAME: DataFrame = {
  mpg: [21, 22.8, 18.7, 14.3],
  am: [1, 1, 0, 0],
  name: ["Mazda", "Datsun", "Hornet", "Duster"],
  vs: [0, 1, Number.NaN, 0],
};

describe("binaryColumns", () => {
  test("finds the numeric columns whose finite values are all 0 or 1", () => {
    // vs qualifies: its NaN is a missing value, not a third level.
    expect(binaryColumns(FRAME)).toEqual(["am", "vs"]);
  });

  test("rejects a column with no finite value at all", () => {
    expect(binaryColumns({ a: [Number.NaN, Number.NaN], b: [0, 1] })).toEqual([
      "b",
    ]);
  });
});

describe("canPlotLogit", () => {
  test("needs a binary outcome and a second numeric column", () => {
    expect(canPlotLogit(FRAME)).toBe(true);
    // A lone binary column leaves nothing to predict from.
    expect(canPlotLogit({ am: [0, 1, 0] })).toBe(false);
    // Numeric columns with no binary one leave nothing to predict.
    expect(canPlotLogit({ a: [1, 2], b: [3, 4] })).toBe(false);
  });
});

describe("defaultLogitOptions", () => {
  test("starts on the sketch side without a frame", () => {
    expect(defaultLogitOptions()).toEqual({ source: "sketch", points: [] });
  });

  test("takes the first binary column as y and the first other numeric as x", () => {
    expect(defaultLogitOptions(FRAME)).toEqual({
      source: "data",
      points: [],
      x: "mpg",
      y: "am",
    });
  });

  test("steps x past y when the first numeric column is the outcome", () => {
    expect(defaultLogitOptions({ am: [0, 1], mpg: [21, 22.8] })).toEqual({
      source: "data",
      points: [],
      x: "mpg",
      y: "am",
    });
  });
});

describe("sanitizeLogitOptions", () => {
  test("keeps a valid data-side mapping, the toggles, and the corner", () => {
    expect(
      sanitizeLogitOptions(FRAME, {
        source: "data",
        points: [],
        x: "mpg",
        y: "vs",
        regression: false,
        stats: true,
        legendLoc: "bottomright",
      }),
    ).toEqual({
      source: "data",
      points: [],
      x: "mpg",
      y: "vs",
      regression: false,
      stats: true,
      legendLoc: "bottomright",
    });
  });

  test("reads a legacy data save (columns, no source) as the data side", () => {
    expect(sanitizeLogitOptions(FRAME, { x: "mpg", y: "am" } as never)).toEqual({
      source: "data",
      points: [],
      x: "mpg",
      y: "am",
    });
  });

  test("reads a legacy sandbox save (points, no source) as the sketch side", () => {
    expect(
      sanitizeLogitOptions(undefined, {
        points: [{ x: 12, y: 0 }],
        regression: false,
      } as never),
    ).toEqual({ source: "sketch", points: [{ x: 12, y: 0 }], regression: false });
  });

  test("repairs a non-binary outcome to the first binary column", () => {
    expect(
      sanitizeLogitOptions(FRAME, { source: "data", points: [], x: "mpg", y: "mpg" }),
    ).toEqual({ source: "data", points: [], x: "mpg", y: "am" });
  });

  test("repairs a missing or non-numeric predictor, stepping past y", () => {
    expect(
      sanitizeLogitOptions(FRAME, { source: "data", points: [], y: "am" }),
    ).toEqual({ source: "data", points: [], x: "mpg", y: "am" });
    expect(
      sanitizeLogitOptions(
        { am: [0, 1], vs: [1, 0] },
        { source: "data", points: [], x: "name" as string, y: "am" },
      ),
    ).toEqual({ source: "data", points: [], x: "vs", y: "am" });
  });

  test("keeps the columns unvalidated while no frame is present", () => {
    expect(
      sanitizeLogitOptions(undefined, { source: "data", points: [], x: "a", y: "b" }),
    ).toEqual({ source: "data", points: [], x: "a", y: "b" });
  });

  test("drops sketch points whose outcome is not exactly 0 or 1", () => {
    // The library's logistic core throws on any other outcome — a corrupt
    // save must not wedge the card.
    expect(
      sanitizeLogitOptions(undefined, {
        source: "sketch",
        points: [
          { x: 1, y: 0.5 },
          { x: 2, y: 1 },
          { x: 3, y: -1 },
          { x: 4, y: 0 },
        ],
      }),
    ).toEqual({
      source: "sketch",
      points: [
        { x: 2, y: 1 },
        { x: 4, y: 0 },
      ],
    });
  });

  test("falls back to the empty sketch for garbage", () => {
    expect(sanitizeLogitOptions(undefined, {} as never)).toEqual({
      source: "sketch",
      points: [],
    });
    expect(
      sanitizeLogitOptions(undefined, { points: "everything" } as never),
    ).toEqual({ source: "sketch", points: [] });
  });

  test("keeps the toggles only as booleans and the corner only as a corner", () => {
    const repaired = sanitizeLogitOptions(undefined, {
      source: "sketch",
      points: [],
      regression: "no" as never,
      stats: 1 as never,
      legendLoc: "middle" as never,
    });
    expect("regression" in repaired).toBe(false);
    expect("stats" in repaired).toBe(false);
    expect("legendLoc" in repaired).toBe(false);
  });

  test("keeps both sides at once: a source flip loses nothing", () => {
    expect(
      sanitizeLogitOptions(FRAME, {
        source: "sketch",
        points: [{ x: 5, y: 1 }],
        x: "mpg",
        y: "am",
      }),
    ).toEqual({
      source: "sketch",
      points: [{ x: 5, y: 1 }],
      x: "mpg",
      y: "am",
    });
  });
});

describe("logitPoints", () => {
  test("zips the predictor and outcome columns into points", () => {
    expect(logitPoints(FRAME, { x: "mpg", y: "am" })).toEqual([
      { x: 21, y: 1 },
      { x: 22.8, y: 1 },
      { x: 18.7, y: 0 },
      { x: 14.3, y: 0 },
    ]);
  });
});

describe("logitSandboxRightEdge", () => {
  test("keeps the gadget's wide default and widens past a far point", () => {
    expect(logitSandboxRightEdge([])).toBe(50);
    expect(logitSandboxRightEdge([{ x: 80, y: 1 }])).toBe(80);
  });
});
