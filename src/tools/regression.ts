import { numericColumns } from "@compstats/core";
import type { DataFrame, Point } from "@compstats/core";
import {
  paddedExtent,
  sanitizeOrigin,
  sanitizePoints,
  type PointsOrigin,
} from "./points";

/**
 * The regression options an analysis cell persists (PLAN-003 Q18): one set
 * of points, however they got there. A click adds one; a data load replaces
 * them all and leaves an origin record behind (`PointsOrigin`) — the
 * provenance a report prints, not a live binding. Column names never
 * persist here.
 */
export interface RegressionCellOptions {
  readonly points: readonly Point[];
  /** Present only after a data load (Q18b). */
  readonly origin?: PointsOrigin;
  /** Draw the mean crosshair and the fitted line. The library defaults true. */
  readonly regression?: boolean;
  /** List the statistics block. Needs `regression`. The library defaults true. */
  readonly stats?: boolean;
}

/** Columns either axis can take at load time: the numeric ones, in frame order. */
export function regressionColumns(frame: DataFrame): string[] {
  return numericColumns(frame);
}

export function canPlotRegression(frame: DataFrame): boolean {
  return numericColumns(frame).length >= 2;
}

/** Every fresh cell is an empty sketch; a load fills the points later (Q18). */
export function defaultRegressionOptions(): RegressionCellOptions {
  return { points: [] };
}

/**
 * Repair saved options: keep the points that are real coordinate pairs, keep
 * a complete origin record, and keep the toggles only as booleans. The
 * retired pre-Q18 fields (`source`, `x`, `y`) are not read, so they drop
 * out here; a data-side save is materialized before it reaches this
 * (`migratedImportOptions`).
 */
export function sanitizeRegressionOptions(
  saved: Partial<RegressionCellOptions>,
): RegressionCellOptions {
  return {
    points: sanitizePoints(saved.points),
    ...sanitizeOrigin(saved.origin),
    ...(typeof saved.regression === "boolean" && {
      regression: saved.regression,
    }),
    ...(typeof saved.stats === "boolean" && { stats: saved.stats }),
  };
}

/** The library's own teaching window, for data with nothing finite in it. */
const FALLBACK_LIMITS: readonly [number, number] = [-5, 50];

/** A data-driven window for `plotRegression`, whose default is R's −5..50. */
export function regressionWindow(points: readonly Point[]): {
  xlim: readonly [number, number];
  ylim: readonly [number, number];
} {
  return {
    xlim: paddedExtent(points.map((point) => point.x), FALLBACK_LIMITS),
    ylim: paddedExtent(points.map((point) => point.y), FALLBACK_LIMITS),
  };
}
