import { describe, expect, test } from "bun:test";

import {
  canPlotPca,
  defaultPcaOptions,
  pcaColumns,
  pcaPoints,
  pcaWindow,
  sanitizePcaOptions,
} from "./pca";
import type { DataFrame } from "@compstats/core";

const FRAME: DataFrame = {
  mpg: [21, 22.8, 18.7, 14.3],
  hp: [110, 93, 175, 245],
  name: ["Mazda", "Datsun", "Hornet", "Duster"],
  wt: [2.62, 2.32, 3.44, 3.57],
};

describe("pcaColumns and canPlotPca", () => {
  test("offers the numeric columns, in frame order", () => {
    expect(pcaColumns(FRAME)).toEqual(["mpg", "hp", "wt"]);
  });

  test("needs two numeric columns", () => {
    expect(canPlotPca(FRAME)).toBe(true);
    expect(canPlotPca({ a: [1, 2], name: ["x", "y"] })).toBe(false);
    expect(canPlotPca({ a: [1, 2], b: [3, 4] })).toBe(true);
  });
});

describe("defaultPcaOptions", () => {
  test("takes the first two numeric columns as x and y", () => {
    expect(defaultPcaOptions(FRAME)).toEqual({ x: "mpg", y: "hp" });
  });
});

describe("sanitizePcaOptions", () => {
  test("keeps a valid mapping and the meancenter flag", () => {
    expect(
      sanitizePcaOptions(FRAME, { x: "wt", y: "mpg", meancenter: false }),
    ).toEqual({ x: "wt", y: "mpg", meancenter: false });
  });

  test("repairs an unknown or non-numeric column to the first free one", () => {
    expect(sanitizePcaOptions(FRAME, { x: "gone", y: "hp" })).toEqual({
      x: "mpg",
      y: "hp",
    });
    expect(sanitizePcaOptions(FRAME, { x: "name", y: "name" })).toEqual({
      x: "mpg",
      y: "hp",
    });
  });

  test("breaks up duplicate roles, keeping the first claim", () => {
    // Picking a taken column in the UI therefore swaps, as the 3D cards do.
    expect(sanitizePcaOptions(FRAME, { x: "hp", y: "hp" })).toEqual({
      x: "hp",
      y: "mpg",
    });
  });

  test("keeps meancenter only as a boolean", () => {
    const repaired = sanitizePcaOptions(FRAME, {
      x: "mpg",
      y: "hp",
      meancenter: "yes" as unknown as boolean,
    });
    expect("meancenter" in repaired).toBe(false);
  });
});

describe("pcaPoints", () => {
  test("zips the two chosen columns into points, row by row", () => {
    expect(pcaPoints(FRAME, { x: "mpg", y: "wt" })).toEqual([
      { x: 21, y: 2.62 },
      { x: 22.8, y: 2.32 },
      { x: 18.7, y: 3.44 },
      { x: 14.3, y: 3.57 },
    ]);
  });
});

describe("pcaWindow", () => {
  test("spans the finite values with R's 4% padding on each side", () => {
    // x spans 0..10, y spans 2..6; pad is 4% of each span.
    const { xlim, ylim } = pcaWindow([
      { x: 0, y: 2 },
      { x: 10, y: 6 },
      { x: 5, y: Number.NaN },
    ]);
    expect(xlim).toEqual([-0.4, 10.4]);
    expect(ylim).toEqual([2 - 0.16, 6 + 0.16]);
  });

  test("opens a unit window around a constant coordinate", () => {
    const { ylim } = pcaWindow([
      { x: 0, y: 3 },
      { x: 10, y: 3 },
    ]);
    expect(ylim).toEqual([2, 4]);
  });

  test("falls back to the library's -50..50 with no finite values", () => {
    const { xlim, ylim } = pcaWindow([{ x: Number.NaN, y: Number.NaN }]);
    expect(xlim).toEqual([-50, 50]);
    expect(ylim).toEqual([-50, 50]);
  });
});
