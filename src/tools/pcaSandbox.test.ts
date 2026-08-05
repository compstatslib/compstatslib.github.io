import { describe, expect, test } from "bun:test";

import {
  defaultPcaSandboxOptions,
  sanitizePcaSandboxOptions,
} from "./pcaSandbox";

describe("defaultPcaSandboxOptions", () => {
  test("starts with an empty sandbox", () => {
    expect(defaultPcaSandboxOptions()).toEqual({ points: [] });
  });
});

describe("sanitizePcaSandboxOptions", () => {
  test("keeps clicked points and the meancenter toggle", () => {
    expect(
      sanitizePcaSandboxOptions({
        points: [
          { x: -12.5, y: 40 },
          { x: 3, y: -7 },
        ],
        meancenter: false,
      }),
    ).toEqual({
      points: [
        { x: -12.5, y: 40 },
        { x: 3, y: -7 },
      ],
      meancenter: false,
    });
  });

  test("drops malformed points and strips stray fields", () => {
    expect(
      sanitizePcaSandboxOptions({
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
    expect(sanitizePcaSandboxOptions({ points: "everything" as never })).toEqual({
      points: [],
    });
    expect(sanitizePcaSandboxOptions({})).toEqual({ points: [] });
  });

  test("keeps the toggle only as a boolean", () => {
    const repaired = sanitizePcaSandboxOptions({
      points: [],
      meancenter: "yes" as never,
    });
    expect("meancenter" in repaired).toBe(false);
  });
});
