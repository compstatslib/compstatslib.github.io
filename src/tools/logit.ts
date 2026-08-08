import { isNumericColumn, numericColumns } from "@compstats/core";
import type { Column, DataFrame, LegendLocation, Point } from "@compstats/core";
import { sanitizeOrigin, sanitizePoints, type PointsOrigin } from "./points";

/**
 * The logit options an analysis cell persists (PLAN-003 Q18): one set of
 * points, however they got there, every outcome exactly 0 or 1. A click adds
 * one; a data load replaces them all and leaves an origin record behind
 * (`PointsOrigin`) — the provenance a report prints, not a live binding.
 * Column names never persist here.
 */
export interface LogitCellOptions {
  readonly points: readonly Point[];
  /** Present only after a data load (Q18b). */
  readonly origin?: PointsOrigin;
  /** Fit the model and draw its curve. The library defaults true. */
  readonly regression?: boolean;
  /** List the statistics block. Needs `regression`. The library defaults true. */
  readonly stats?: boolean;
  /** Corner for the statistics. The library defaults "topleft". */
  readonly legendLoc?: LegendLocation;
}

const LEGEND_LOCATIONS: readonly LegendLocation[] = [
  "topleft",
  "topright",
  "bottomleft",
  "bottomright",
];

/**
 * Columns that can be the outcome: numeric, at least one finite value, and
 * every finite value 0 or 1. A NaN is a missing value the library's na.omit
 * drops, not a third level, so it does not disqualify a column.
 */
export function binaryColumns(frame: DataFrame): string[] {
  return Object.keys(frame).filter((name) => {
    const column = frame[name] as Column;
    if (!isNumericColumn(column)) {
      return false;
    }
    const finite = column.filter(Number.isFinite);
    return (
      finite.length > 0 && finite.every((value) => value === 0 || value === 1)
    );
  });
}

/** Columns the predictor can take: the numeric ones, in frame order. */
export function logitPredictorColumns(frame: DataFrame): string[] {
  return numericColumns(frame);
}

/** A binary outcome plus a second numeric column to predict it from. */
export function canPlotLogit(frame: DataFrame): boolean {
  return binaryColumns(frame).length >= 1 && numericColumns(frame).length >= 2;
}

/** Every fresh cell is an empty sketch; a load fills the points later (Q18). */
export function defaultLogitOptions(): LogitCellOptions {
  return { points: [] };
}

/**
 * Repair saved options: keep the points that are real coordinate pairs whose
 * outcome is exactly 0 or 1 (the logistic core throws on any other y — a
 * corrupt save must not wedge the card), keep a complete origin record, keep
 * the toggles only as booleans, and keep the corner only as one of the four
 * corners. The retired pre-Q18 fields (`source`, `x`, `y`) are not read, so
 * they drop out here; a data-side save is materialized before it reaches this
 * (`migratedImportOptions`).
 */
export function sanitizeLogitOptions(
  saved: Partial<LogitCellOptions>,
): LogitCellOptions {
  return {
    points: sanitizePoints(saved.points).filter(
      (point) => point.y === 0 || point.y === 1,
    ),
    ...sanitizeOrigin(saved.origin),
    ...(typeof saved.regression === "boolean" && {
      regression: saved.regression,
    }),
    ...(typeof saved.stats === "boolean" && { stats: saved.stats }),
    ...(LEGEND_LOCATIONS.includes(saved.legendLoc as LegendLocation) && {
      legendLoc: saved.legendLoc,
    }),
  };
}

/** R: `interactive_logit(max_x = 50)` — the wide window the sketch opens on. */
const DEFAULT_MAX_X = 50;

/**
 * The right edge of the sketch window: the gadget's wide default, widened
 * to cover any held point past it — R widens once from the points it was
 * handed and clamps every later click to that edge, so recomputing from the
 * current points gives the same value throughout a session.
 */
export function logitSandboxRightEdge(points: readonly Point[]): number {
  return points.reduce((edge, point) => Math.max(edge, point.x), DEFAULT_MAX_X);
}
