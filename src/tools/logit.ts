import { isNumericColumn, numericColumns } from "@compstats/core";
import type { Column, DataFrame, LegendLocation, Point } from "@compstats/core";
import { sanitizePoints, sourceOf, type AnalysisSource } from "./points";

/**
 * The logit options an analysis cell persists — one tool, two sources
 * (PLAN-003 Q17). The sketch side holds clicked 0/1 outcomes on the gadget's
 * wide 0..50 window. The data side names a numeric predictor and a 0/1
 * outcome column; its window follows the data inside the library
 * (`logitScale`). The display toggles serve both sides (Q17f). Both sides
 * persist at once: the source only picks the visible one, so a flip loses
 * nothing (Q17a).
 */
export interface LogitCellOptions {
  readonly source: AnalysisSource;
  /** Sketch side: the clicked points, every outcome exactly 0 or 1. */
  readonly points: readonly Point[];
  /** Data side: the predictor column. Unvalidated until a frame is present. */
  readonly x?: string;
  /** Data side: the 0/1 outcome column. */
  readonly y?: string;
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

/**
 * An empty sketch without a frame; with one, the first binary column as y
 * and the first other numeric column as x.
 */
export function defaultLogitOptions(frame?: DataFrame): LogitCellOptions {
  if (frame === undefined) {
    return { source: "sketch", points: [] };
  }
  const [y] = binaryColumns(frame);
  const x =
    y === undefined
      ? undefined
      : numericColumns(frame).find((name) => name !== y);
  return {
    source: "data",
    points: [],
    ...(x !== undefined && y !== undefined && { x, y }),
  };
}

/** Repair the column pair: y binary, x numeric other than y. */
function repairedLogitPair(
  frame: DataFrame | undefined,
  saved: { readonly x?: unknown; readonly y?: unknown },
): { x?: string; y?: string } {
  if (frame === undefined || !canPlotLogit(frame)) {
    return {
      ...(typeof saved.x === "string" && { x: saved.x }),
      ...(typeof saved.y === "string" && { y: saved.y }),
    };
  }
  const binary = binaryColumns(frame);
  const numeric = numericColumns(frame);
  const y =
    typeof saved.y === "string" && binary.includes(saved.y)
      ? saved.y
      : binary[0]!;
  const x =
    typeof saved.x === "string" && numeric.includes(saved.x) && saved.x !== y
      ? saved.x
      : numeric.find((name) => name !== y)!;
  return { x, y };
}

/**
 * Repair saved options: keep the points whose outcome is exactly 0 or 1
 * (the logistic core throws on any other y — a corrupt save must not wedge
 * the card), read the source (inferring one for pre-merge saves), repair the
 * column pair against the frame when one is present, keep the toggles only
 * as booleans, and keep the corner only as one of the four corners.
 */
export function sanitizeLogitOptions(
  frame: DataFrame | undefined,
  saved: Partial<LogitCellOptions>,
): LogitCellOptions {
  return {
    source: sourceOf(saved),
    points: sanitizePoints(saved.points).filter(
      (point) => point.y === 0 || point.y === 1,
    ),
    ...repairedLogitPair(frame, saved),
    ...(typeof saved.regression === "boolean" && {
      regression: saved.regression,
    }),
    ...(typeof saved.stats === "boolean" && { stats: saved.stats }),
    ...(LEGEND_LOCATIONS.includes(saved.legendLoc as LegendLocation) && {
      legendLoc: saved.legendLoc,
    }),
  };
}

/** The predictor and outcome columns zipped into the points `plotLogit` takes. */
export function logitPoints(
  frame: DataFrame,
  options: { readonly x: string; readonly y: string },
): Point[] {
  const xs = frame[options.x] as readonly number[];
  const ys = frame[options.y] as readonly number[];
  return xs.map((x, row) => ({ x, y: ys[row] as number }));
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
