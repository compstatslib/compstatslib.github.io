import { isNumericColumn, numericColumns } from "@compstats/core";
import type { Column, DataFrame, LegendLocation, Point } from "@compstats/core";

/**
 * The logit options an analysis cell persists: the predictor, the 0/1
 * outcome, and where the statistics block sits. The window follows the data
 * inside the library (`logitScale`), so nothing about it is stored.
 */
export interface LogitCellOptions {
  readonly x: string;
  readonly y: string;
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

/** The first binary column as y, the first other numeric column as x. */
export function defaultLogitOptions(frame: DataFrame): LogitCellOptions {
  const [y] = binaryColumns(frame);
  const x = numericColumns(frame).find((name) => name !== y)!;
  return { x, y };
}

/**
 * Repair saved options against the dataset they now face: y must be a
 * binary column, x a numeric column other than y, and the legend location
 * one the plot accepts (an unknown one is dropped, leaving the library's
 * default).
 */
export function sanitizeLogitOptions(
  frame: DataFrame,
  saved: Partial<LogitCellOptions>,
): LogitCellOptions {
  const binary = binaryColumns(frame);
  const numeric = numericColumns(frame);
  const y =
    saved.y !== undefined && binary.includes(saved.y) ? saved.y : binary[0]!;
  const x =
    saved.x !== undefined && numeric.includes(saved.x) && saved.x !== y
      ? saved.x
      : numeric.find((name) => name !== y)!;

  return {
    x,
    y,
    ...(saved.legendLoc !== undefined &&
      LEGEND_LOCATIONS.includes(saved.legendLoc) && {
        legendLoc: saved.legendLoc,
      }),
  };
}

/** The predictor and outcome columns zipped into the points `plotLogit` takes. */
export function logitPoints(
  frame: DataFrame,
  options: Pick<LogitCellOptions, "x" | "y">,
): Point[] {
  const xs = frame[options.x] as readonly number[];
  const ys = frame[options.y] as readonly number[];
  return xs.map((x, row) => ({ x, y: ys[row] as number }));
}
