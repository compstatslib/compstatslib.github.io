import { numericColumns } from "@compstats/core";
import type { DataFrame, Point } from "@compstats/core";
import {
  paddedExtent,
  repairedNumericPair,
  sanitizePoints,
  sourceOf,
  type AnalysisSource,
} from "./points";

/**
 * The regression options an analysis cell persists — one tool, two sources
 * (PLAN-003 Q17). The sketch side holds clicked points on the library's
 * fixed −5..50 teaching window. The data side names two numeric columns of
 * the cell's dataset and draws on a data-driven window (`regressionWindow`).
 * Both sides persist at once: the source only picks the visible one, so a
 * flip loses nothing (Q17a).
 */
export interface RegressionCellOptions {
  readonly source: AnalysisSource;
  /** Sketch side: the clicked points. */
  readonly points: readonly Point[];
  /** Data side: the x column. Unvalidated until the cell faces a frame. */
  readonly x?: string;
  /** Data side: the y column. */
  readonly y?: string;
  /** Draw the mean crosshair and the fitted line. The library defaults true. */
  readonly regression?: boolean;
  /** List the statistics block. Needs `regression`. The library defaults true. */
  readonly stats?: boolean;
}

/** Columns either axis can take: the numeric ones, in frame order. */
export function regressionColumns(frame: DataFrame): string[] {
  return numericColumns(frame);
}

export function canPlotRegression(frame: DataFrame): boolean {
  return numericColumns(frame).length >= 2;
}

/** An empty sketch without a frame; the first two numeric columns with one. */
export function defaultRegressionOptions(frame?: DataFrame): RegressionCellOptions {
  if (frame === undefined) {
    return { source: "sketch", points: [] };
  }
  const [x, y] = numericColumns(frame);
  return {
    source: "data",
    points: [],
    ...(x !== undefined && y !== undefined && { x, y }),
  };
}

/**
 * Repair saved options: keep the points that are real coordinate pairs, read
 * the source (inferring one for pre-merge saves), repair the column pair
 * against the frame when one is present, and keep the toggles only as
 * booleans.
 */
export function sanitizeRegressionOptions(
  frame: DataFrame | undefined,
  saved: Partial<RegressionCellOptions>,
): RegressionCellOptions {
  return {
    source: sourceOf(saved),
    points: sanitizePoints(saved.points),
    ...repairedNumericPair(frame, saved),
    ...(typeof saved.regression === "boolean" && {
      regression: saved.regression,
    }),
    ...(typeof saved.stats === "boolean" && { stats: saved.stats }),
  };
}

/** The two chosen columns zipped into the points `plotRegression` takes. */
export function regressionPoints(
  frame: DataFrame,
  options: { readonly x: string; readonly y: string },
): Point[] {
  const xs = frame[options.x] as readonly number[];
  const ys = frame[options.y] as readonly number[];
  return xs.map((x, row) => ({ x, y: ys[row] as number }));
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
