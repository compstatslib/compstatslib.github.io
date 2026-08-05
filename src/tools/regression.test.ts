import { describe, expect, test } from "bun:test";

import {
  defaultRegressionOptions,
  sanitizeRegressionOptions,
} from "./regression";

describe("defaultRegressionOptions", () => {
  test("starts with an empty sandbox", () => {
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

  test("drops malformed points and strips stray fields", () => {
    expect(
      sanitizeRegressionOptions({
        points: [
          { x: 1, y: 2, id: 7 } as unknown as { x: number; y: number },
          { x: Number.NaN, y: 2 },
          { x: 3 } as never,
          "click" as never,
          { x: 4, y: Number.POSITIVE_INFINITY },
          { x: 5, y: 6 },
        ],
      }),
    ).toEqual({
      points: [
        { x: 1, y: 2 },
        { x: 5, y: 6 },
      ],
    });
  });

  test("answers the empty sandbox for a broken save", () => {
    expect(
      sanitizeRegressionOptions({ points: "everything" as never }),
    ).toEqual({ points: [] });
    expect(sanitizeRegressionOptions({})).toEqual({ points: [] });
  });

  test("keeps the toggles only as booleans", () => {
    const repaired = sanitizeRegressionOptions({
      points: [],
      regression: "no" as never,
      stats: 1 as never,
    });
    expect("regression" in repaired).toBe(false);
    expect("stats" in repaired).toBe(false);
  });
});
