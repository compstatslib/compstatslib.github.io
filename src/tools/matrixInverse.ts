import { DEFAULT_MATRIX_INVERSE_VALUES } from "@compstats/core";
import type { Matrix2 } from "@compstats/core";

/** What a matrix-inverse cell persists: the 2x2 matrix itself. */
export type MatrixInverseCellOptions = Matrix2;

export function defaultMatrixInverseOptions(): MatrixInverseCellOptions {
  return { ...DEFAULT_MATRIX_INVERSE_VALUES };
}

/** The upstream gadget's slider range for every entry. */
export const MATRIX_RANGE = { min: -2, max: 2, step: 0.1 } as const;

/**
 * Repair a saved matrix: each entry clamps to the slider range, and a
 * missing or non-finite entry falls back to its default.
 */
export function sanitizeMatrixInverseOptions(
  saved: Partial<MatrixInverseCellOptions>,
): MatrixInverseCellOptions {
  const defaults = defaultMatrixInverseOptions();
  const entry = (field: keyof Matrix2): number => {
    const value = saved[field];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return defaults[field];
    }
    return Math.min(Math.max(value, MATRIX_RANGE.min), MATRIX_RANGE.max);
  };

  return { x1: entry("x1"), y1: entry("y1"), x2: entry("x2"), y2: entry("y2") };
}
