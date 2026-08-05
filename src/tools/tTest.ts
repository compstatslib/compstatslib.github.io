import { DEFAULT_T_TEST_OPTIONS } from "@compstats/core";

/** What a t-test power cell persists: the library's own option set. */
export interface TTestCellOptions {
  readonly diff: number;
  readonly sd: number;
  readonly n: number;
  readonly alpha: number;
  readonly errorMatrix?: boolean;
}

export function defaultTTestOptions(): TTestCellOptions {
  return { ...DEFAULT_T_TEST_OPTIONS };
}

/** The upstream gadget's slider ranges; the card's sliders mirror them. */
export const T_TEST_RANGES = {
  diff: { min: 0, max: 4, step: 0.1 },
  sd: { min: 1, max: 5, step: 0.1 },
  n: { min: 2, max: 500, step: 1 },
  alpha: { min: 0.01, max: 0.1, step: 0.01 },
} as const;

/**
 * Repair saved options: each value clamps to its slider range (n to a whole
 * number), a non-finite value falls back to the default, and the error-matrix
 * flag survives only as a boolean.
 */
export function sanitizeTTestOptions(
  saved: Partial<TTestCellOptions>,
): TTestCellOptions {
  const defaults = defaultTTestOptions();
  const clamp = (field: "diff" | "sd" | "n" | "alpha"): number => {
    const value = saved[field];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return defaults[field];
    }
    const { min, max } = T_TEST_RANGES[field];
    const clamped = Math.min(Math.max(value, min), max);
    return field === "n" ? Math.round(clamped) : clamped;
  };

  return {
    diff: clamp("diff"),
    sd: clamp("sd"),
    n: clamp("n"),
    alpha: clamp("alpha"),
    ...(typeof saved.errorMatrix === "boolean" && {
      errorMatrix: saved.errorMatrix,
    }),
  };
}
