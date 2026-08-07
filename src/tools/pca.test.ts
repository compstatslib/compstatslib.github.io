import { describe, expect, test } from "bun:test";

import {
  canPlotPca,
  defaultPcaOptions,
  pcaColumns,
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
  test("starts as an empty sketch (Q18: a load fills the points later)", () => {
    expect(defaultPcaOptions()).toEqual({ points: [] });
  });
});

describe("sanitizePcaOptions", () => {
  test("keeps clicked points", () => {
    expect(
      sanitizePcaOptions({
        points: [
          { x: -12.5, y: 40 },
          { x: 3, y: 4 },
        ],
      }),
    ).toEqual({
      points: [
        { x: -12.5, y: 40 },
        { x: 3, y: 4 },
      ],
    });
  });

  test("keeps a loaded cell's origin record", () => {
    expect(
      sanitizePcaOptions({
        points: [{ x: 1, y: 2 }],
        origin: { dataset: "Cars", x: "mpg", y: "wt", edited: 2 },
      }),
    ).toEqual({
      points: [{ x: 1, y: 2 }],
      origin: { dataset: "Cars", x: "mpg", y: "wt", edited: 2 },
    });
  });

  test("drops malformed points, a malformed origin, and stray fields", () => {
    expect(
      sanitizePcaOptions({
        points: [
          { x: 1, y: 2, id: 7 } as unknown as { x: number; y: number },
          { x: Number.NaN, y: 2 },
          "click" as unknown as { x: number; y: number },
          { x: 5, y: 6 },
        ],
        origin: { dataset: "Cars" } as never,
      }),
    ).toEqual({ points: [{ x: 1, y: 2 }, { x: 5, y: 6 }] });
  });

  test("strips the retired source fields of a pre-Q18 sketch save", () => {
    expect(
      sanitizePcaOptions({
        source: "sketch",
        points: [{ x: 1, y: 2 }],
        x: "mpg",
        y: "hp",
      } as never),
    ).toEqual({ points: [{ x: 1, y: 2 }] });
  });

  // The arrows now always sit on the data center, as PCA defines them, so a
  // save from the version that offered the choice loses the flag.
  test("drops the retired meancenter flag", () => {
    const repaired = sanitizePcaOptions({
      points: [{ x: 1, y: 2 }],
      meancenter: false,
    } as never);
    expect("meancenter" in repaired).toBe(false);
  });

  test("falls back to the empty sketch for garbage", () => {
    expect(sanitizePcaOptions({} as never)).toEqual({ points: [] });
    expect(sanitizePcaOptions({ points: "junk" } as never)).toEqual({
      points: [],
    });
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
