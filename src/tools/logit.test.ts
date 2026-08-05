import { describe, expect, test } from "bun:test";

import {
  binaryColumns,
  canPlotLogit,
  defaultLogitOptions,
  logitPoints,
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
  test("takes the first binary column as y and the first other numeric as x", () => {
    expect(defaultLogitOptions(FRAME)).toEqual({ x: "mpg", y: "am" });
  });

  test("steps x past y when the first numeric column is the outcome", () => {
    expect(defaultLogitOptions({ am: [0, 1], mpg: [21, 22.8] })).toEqual({
      x: "mpg",
      y: "am",
    });
  });
});

describe("sanitizeLogitOptions", () => {
  test("keeps a valid mapping and a valid legend location", () => {
    expect(
      sanitizeLogitOptions(FRAME, { x: "mpg", y: "vs", legendLoc: "bottomright" }),
    ).toEqual({ x: "mpg", y: "vs", legendLoc: "bottomright" });
  });

  test("repairs a non-binary outcome to the first binary column", () => {
    expect(sanitizeLogitOptions(FRAME, { x: "mpg", y: "mpg" })).toEqual({
      x: "mpg",
      y: "am",
    });
  });

  test("repairs a missing or non-numeric predictor, stepping past y", () => {
    expect(sanitizeLogitOptions(FRAME, { y: "am" })).toEqual({
      x: "mpg",
      y: "am",
    });
    expect(sanitizeLogitOptions({ am: [0, 1], vs: [1, 0] }, { x: "name" as string, y: "am" })).toEqual({
      x: "vs",
      y: "am",
    });
  });

  test("drops an unknown legend location", () => {
    const repaired = sanitizeLogitOptions(FRAME, {
      x: "mpg",
      y: "am",
      legendLoc: "middle" as never,
    });
    expect("legendLoc" in repaired).toBe(false);
  });
});

describe("logitPoints", () => {
  test("zips predictor and outcome into points, row by row", () => {
    expect(logitPoints(FRAME, { x: "mpg", y: "vs" })).toEqual([
      { x: 21, y: 0 },
      { x: 22.8, y: 1 },
      { x: 18.7, y: Number.NaN },
      { x: 14.3, y: 0 },
    ]);
  });
});
