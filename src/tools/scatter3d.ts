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
