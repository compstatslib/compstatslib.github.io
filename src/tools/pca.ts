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
 * The PCA options an analysis cell persists — one tool, two sources
 * (PLAN-003 Q17). The sketch side holds clicked points on the library's
 * fixed −50..50 teaching window, taken as they come — a point outside the
 * window is real state, clipped from view while it counts towards the
 * components. The data side names two numeric columns and draws on a
 * data-driven window (`pcaWindow`). Both sides persist at once: the source
 * only picks the visible one, so a flip loses nothing (Q17a).
 */
export interface PcaCellOptions {
  readonly source: AnalysisSource;
  /** Sketch side: the clicked points. */
  readonly points: readonly Point[];
  /** Data side: the x column. Unvalidated until the cell faces a frame. */
  readonly x?: string;
  /** Data side: the y column. */
  readonly y?: string;
  /** Anchor the arrows on the middle of the data. The library defaults true. */
  readonly meancenter?: boolean;
}

/** Columns either axis can take: the numeric ones, in frame order. */
export function pcaColumns(frame: DataFrame): string[] {
  return numericColumns(frame);
}

export function canPlotPca(frame: DataFrame): boolean {
  return numericColumns(frame).length >= 2;
}

/** An empty sketch without a frame; the first two numeric columns with one. */
export function defaultPcaOptions(frame?: DataFrame): PcaCellOptions {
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
 * against the frame when one is present, and keep the toggle only as a
 * boolean.
 */
export function sanitizePcaOptions(
  frame: DataFrame | undefined,
  saved: Partial<PcaCellOptions>,
): PcaCellOptions {
  return {
    source: sourceOf(saved),
    points: sanitizePoints(saved.points),
    ...repairedNumericPair(frame, saved),
    ...(typeof saved.meancenter === "boolean" && {
      meancenter: saved.meancenter,
    }),
  };
}

/** The two chosen columns zipped into the points `plotPca` takes. */
export function pcaPoints(
  frame: DataFrame,
  options: { readonly x: string; readonly y: string },
): Point[] {
  const xs = frame[options.x] as readonly number[];
  const ys = frame[options.y] as readonly number[];
  return xs.map((x, row) => ({ x, y: ys[row] as number }));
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
