import { describe, expect, test } from "bun:test";

import {
  binaryColumns,
  canPlotLogit,
  defaultLogitOptions,
  logitPredictorColumns,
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

describe("logitPredictorColumns and canPlotLogit", () => {
  test("offers the numeric columns as predictors, in frame order", () => {
    expect(logitPredictorColumns(FRAME)).toEqual(["mpg", "am", "vs"]);
  });

  test("needs a binary outcome and a second numeric column", () => {
    expect(canPlotLogit(FRAME)).toBe(true);
    // A lone binary column leaves nothing to predict from.
    expect(canPlotLogit({ am: [0, 1, 0] })).toBe(false);
    // Numeric columns with no binary one leave nothing to predict.
    expect(canPlotLogit({ a: [1, 2], b: [3, 4] })).toBe(false);
  });
});

describe("defaultLogitOptions", () => {
  test("starts as an empty sketch (Q18: a load fills the points later)", () => {
    expect(defaultLogitOptions()).toEqual({ points: [] });
  });
});

describe("sanitizeLogitOptions", () => {
  test("keeps clicked points, the display toggles, and the corner", () => {
    expect(
      sanitizeLogitOptions({
        points: [
          { x: 1, y: 0 },
          { x: 30.5, y: 1 },
        ],
        regression: false,
        stats: true,
        legendLoc: "bottomright",
      }),
    ).toEqual({
      points: [
        { x: 1, y: 0 },
        { x: 30.5, y: 1 },
      ],
      regression: false,
      stats: true,
      legendLoc: "bottomright",
    });
  });

  test("keeps a loaded cell's origin record", () => {
    expect(
      sanitizeLogitOptions({
        points: [{ x: 21, y: 1 }],
        origin: { dataset: "Cars", x: "mpg", y: "am", edited: 1 },
      }),
    ).toEqual({
      points: [{ x: 21, y: 1 }],
      origin: { dataset: "Cars", x: "mpg", y: "am", edited: 1 },
    });
  });

  test("drops points whose outcome is not exactly 0 or 1", () => {
    // The library's logistic core throws on any other outcome — a corrupt
    // save must not wedge the card.
    expect(
      sanitizeLogitOptions({
        points: [
          { x: 1, y: 0.5 },
          { x: 2, y: 1 },
          { x: 3, y: -1 },
          { x: 4, y: 0 },
        ],
      }),
    ).toEqual({
      points: [
        { x: 2, y: 1 },
        { x: 4, y: 0 },
      ],
    });
  });

  test("drops malformed points, a malformed origin, and stray fields", () => {
    expect(
      sanitizeLogitOptions({
        points: [
          { x: 1, y: 1, id: 7 } as unknown as { x: number; y: number },
          { x: Number.NaN, y: 0 },
          "junk" as unknown as { x: number; y: number },
        ],
        origin: { dataset: "Cars" } as never,
      }),
    ).toEqual({ points: [{ x: 1, y: 1 }] });
  });

  test("strips the retired source fields of a pre-Q18 sketch save", () => {
    expect(
      sanitizeLogitOptions({
        source: "sketch",
        points: [{ x: 12, y: 0 }],
        x: "mpg",
        y: "am",
        regression: false,
      } as never),
    ).toEqual({ points: [{ x: 12, y: 0 }], regression: false });
  });

  test("falls back to the empty sketch for garbage", () => {
    expect(sanitizeLogitOptions({} as never)).toEqual({ points: [] });
    expect(sanitizeLogitOptions({ points: "everything" } as never)).toEqual({
      points: [],
    });
  });

  test("keeps the toggles only as booleans and the corner only as a corner", () => {
    const repaired = sanitizeLogitOptions({
      points: [],
      regression: "no" as never,
      stats: 1 as never,
      legendLoc: "middle" as never,
    });
    expect("regression" in repaired).toBe(false);
    expect("stats" in repaired).toBe(false);
    expect("legendLoc" in repaired).toBe(false);
  });
});

describe("logitSandboxRightEdge", () => {
  test("keeps the gadget's wide default and widens past a far point", () => {
    expect(logitSandboxRightEdge([])).toBe(50);
    expect(logitSandboxRightEdge([{ x: 80, y: 1 }])).toBe(80);
  });
});
