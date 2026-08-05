import { describe, expect, test } from "bun:test";

import {
  defaultLogitSandboxOptions,
  logitSandboxRightEdge,
  sanitizeLogitSandboxOptions,
} from "./logitSandbox";

describe("defaultLogitSandboxOptions", () => {
  test("starts with an empty sandbox", () => {
    expect(defaultLogitSandboxOptions()).toEqual({ points: [] });
  });
});

describe("sanitizeLogitSandboxOptions", () => {
  test("keeps clicked points, the display toggles, and the stats corner", () => {
    expect(
      sanitizeLogitSandboxOptions({
        points: [
          { x: 12, y: 0 },
          { x: 33.5, y: 1 },
        ],
        regression: false,
        stats: true,
        legendLoc: "bottomright",
      }),
    ).toEqual({
      points: [
        { x: 12, y: 0 },
        { x: 33.5, y: 1 },
      ],
      regression: false,
      stats: true,
      legendLoc: "bottomright",
    });
  });

  test("drops points whose outcome is not exactly 0 or 1", () => {
    // The library's logistic core throws on any other outcome — a corrupt
    // save must not wedge the card.
    expect(
      sanitizeLogitSandboxOptions({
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

  test("drops malformed points and answers the empty sandbox for a broken save", () => {
    expect(
      sanitizeLogitSandboxOptions({
        points: [
          { x: Number.NaN, y: 1 },
          { x: 3 } as never,
          { x: 5, y: 1, id: 9 } as unknown as { x: number; y: number },
        ],
      }),
    ).toEqual({ points: [{ x: 5, y: 1 }] });
    expect(
      sanitizeLogitSandboxOptions({ points: "everything" as never }),
    ).toEqual({ points: [] });
    expect(sanitizeLogitSandboxOptions({})).toEqual({ points: [] });
  });

  test("keeps the toggles only as booleans and the corner only as a corner", () => {
    const repaired = sanitizeLogitSandboxOptions({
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
  test("holds the gadget's wide default window", () => {
    expect(logitSandboxRightEdge([])).toBe(50);
    expect(logitSandboxRightEdge([{ x: 20, y: 1 }])).toBe(50);
  });

  test("widens to cover a point past the default edge", () => {
    expect(
      logitSandboxRightEdge([
        { x: 20, y: 0 },
        { x: 72.5, y: 1 },
      ]),
    ).toBe(72.5);
  });
});
