import { numericColumns } from "@compstats/core";
import type { DataFrame } from "@compstats/core";
import type { Scatter3dSpecOptions } from "@compstats/core/3d";

export interface Scatter3dColumnChoices {
  /** Columns that can sit on an axis: the numeric ones, in frame order. */
  readonly axes: string[];
  /** Columns that can map to color: any column. */
  readonly color: string[];
}

export function scatter3dColumnChoices(frame: DataFrame): Scatter3dColumnChoices {
  return { axes: numericColumns(frame), color: Object.keys(frame) };
}

/** The first three numeric columns, as the library itself would choose. */
export function defaultScatter3dOptions(frame: DataFrame): Scatter3dSpecOptions {
  const [x, y, z] = numericColumns(frame);
  return { x, y, z };
}

export function canPlotScatter3d(frame: DataFrame): boolean {
  return numericColumns(frame).length >= 3;
}

/**
 * The pixel height to draw the plot at. Plotly fits the aspect box inside a
 * fixed viewport, so stretching z would only shrink the x/y footprint; grow
 * the viewport by the vertical stretch instead — never below the chosen
 * height, and at most twice it.
 */
export function scatter3dViewportHeight(
  base: number,
  aspect: readonly number[] | undefined,
): number {
  const [x = 1, y = 1, z = 1] = aspect ?? [];
  const stretch = z / Math.max(x, y);
  return Math.round(base * Math.min(Math.max(stretch, 1), 2));
}

/**
 * Repair saved options against the dataset they now face: axis columns must
 * be numeric columns of the frame (defaults fill the gaps), and a color
 * column must exist. Style fields (size, opacity, aspect, ...) pass through.
 */
export function sanitizeScatter3dOptions(
  frame: DataFrame,
  saved: Scatter3dSpecOptions,
): Scatter3dSpecOptions {
  const axes = numericColumns(frame);
  const axis = (column: string | undefined, fallback: string): string =>
    column !== undefined && axes.includes(column) ? column : fallback;
  const defaults = defaultScatter3dOptions(frame);

  const options: Scatter3dSpecOptions = {
    ...saved,
    x: axis(saved.x, defaults.x as string),
    y: axis(saved.y, defaults.y as string),
    z: axis(saved.z, defaults.z as string),
  };
  if (saved.color === undefined || !(saved.color in frame)) {
    delete (options as { color?: string }).color;
  }
  return options;
}
