import { numericColumns } from "@compstats/core";
import type { DataFrame, Point } from "@compstats/core";
import {
  paddedExtent,
  sanitizeOrigin,
  sanitizePoints,
  type PointsOrigin,
} from "./points";

/**
 * The PCA options an analysis cell persists (PLAN-003 Q18): one set of
 * points, however they got there. A click adds one; a data load replaces
 * them all and leaves an origin record behind (`PointsOrigin`) — the
 * provenance a report prints, not a live binding. Column names never
 * persist here.
 */
export interface PcaCellOptions {
  readonly points: readonly Point[];
  /** Present only after a data load (Q18b). */
  readonly origin?: PointsOrigin;
  /** Anchor the arrows on the middle of the data. The library defaults true. */
  readonly meancenter?: boolean;
}

/** Columns either axis can take at load time: the numeric ones, in frame order. */
export function pcaColumns(frame: DataFrame): string[] {
  return numericColumns(frame);
}

export function canPlotPca(frame: DataFrame): boolean {
  return numericColumns(frame).length >= 2;
}

/** Every fresh cell is an empty sketch; a load fills the points later (Q18). */
export function defaultPcaOptions(): PcaCellOptions {
  return { points: [] };
}

/**
 * Repair saved options: keep the points that are real coordinate pairs, keep
 * a complete origin record, and keep the toggle only as a boolean. The
 * retired pre-Q18 fields (`source`, `x`, `y`) are not read, so they drop out
 * here; a data-side save is materialized before it reaches this
 * (`migratedImportOptions`).
 */
export function sanitizePcaOptions(
  saved: Partial<PcaCellOptions>,
): PcaCellOptions {
  return {
    points: sanitizePoints(saved.points),
    ...sanitizeOrigin(saved.origin),
    ...(typeof saved.meancenter === "boolean" && {
      meancenter: saved.meancenter,
    }),
  };
}

/** The library's own default window, for data with nothing finite in it. */
const FALLBACK_LIMITS: readonly [number, number] = [-50, 50];

/**
 * A data-driven window for `plotPca`, whose own default is a fixed −50..50.
 *
 * Each axis spans its finite values with R's 4% padding on each side (the
 * `xaxs = "r"` regularity the library's `pcaScale` deliberately drops from
 * literal limits, restored here so points never sit on the border). A
 * constant coordinate opens a unit window around itself; a column with no
 * finite value falls back to the library's limits. `pcaScale` then widens
 * one axis to keep equal units — passing these limits never narrows them.
 */
export function pcaWindow(points: readonly Point[]): {
  xlim: readonly [number, number];
  ylim: readonly [number, number];
} {
  return {
    xlim: paddedExtent(points.map((point) => point.x), FALLBACK_LIMITS),
    ylim: paddedExtent(points.map((point) => point.y), FALLBACK_LIMITS),
  };
}
