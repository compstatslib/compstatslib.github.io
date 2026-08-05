import type { Point } from "@compstats/core";
import { sanitizePoints } from "./points";

/**
 * The regression-sandbox options an analysis cell persists: the clicked
 * points and the display toggles. The tool takes no dataset — the library's
 * `plotRegression` draws a fixed −5..50 teaching window (PLAN-001 7.1), so
 * the points come from clicks on the plot, the one interaction Q11 keeps on
 * the plot itself.
 */
export interface RegressionCellOptions {
  readonly points: readonly Point[];
  /** Draw the mean crosshair and the fitted line. The library defaults true. */
  readonly regression?: boolean;
  /** List the statistics block. Needs `regression`. The library defaults true. */
  readonly stats?: boolean;
}

export function defaultRegressionOptions(): RegressionCellOptions {
  return { points: [] };
}

/**
 * Repair saved options: keep the points that are real coordinate pairs
 * (finite x and y, stray fields stripped), fall back to the empty sandbox
 * for anything else, and keep the toggles only as booleans.
 */
export function sanitizeRegressionOptions(
  saved: Partial<RegressionCellOptions>,
): RegressionCellOptions {
  return {
    points: sanitizePoints(saved.points),
    ...(typeof saved.regression === "boolean" && {
      regression: saved.regression,
    }),
    ...(typeof saved.stats === "boolean" && { stats: saved.stats }),
  };
}
