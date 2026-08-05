import { numericColumns } from "@compstats/core";
import type { DataFrame, Point } from "@compstats/core";

/**
 * The PCA options an analysis cell persists: the two columns and the arrow
 * anchor. The window is derived from the data at draw time (`pcaWindow`), so
 * it never belongs in storage.
 */
export interface PcaCellOptions {
  readonly x: string;
  readonly y: string;
  readonly meancenter?: boolean;
}

/** Columns either axis can take: the numeric ones, in frame order. */
export function pcaColumns(frame: DataFrame): string[] {
  return numericColumns(frame);
}

export function canPlotPca(frame: DataFrame): boolean {
  return numericColumns(frame).length >= 2;
}

/** The first two numeric columns as x and y. */
export function defaultPcaOptions(frame: DataFrame): PcaCellOptions {
  const [x, y] = numericColumns(frame);
  return { x, y };
}

/**
 * Repair saved options against the dataset they now face: each axis must
 * name a numeric column, and the two must differ — a column against itself
 * has nothing for a second component to say. An invalid or taken column
 * falls to the first free numeric one, so picking a taken column in the UI
 * swaps, as the 3D cards do.
 */
export function sanitizePcaOptions(
  frame: DataFrame,
  saved: Partial<PcaCellOptions>,
): PcaCellOptions {
  const columns = numericColumns(frame);
  const taken = new Set<string>();
  const role = (column: string | undefined): string => {
    const valid =
      column !== undefined && columns.includes(column) && !taken.has(column);
    const chosen = valid ? column : columns.find((name) => !taken.has(name))!;
    taken.add(chosen);
    return chosen;
  };

  return {
    x: role(saved.x),
    y: role(saved.y),
    ...(typeof saved.meancenter === "boolean" && {
      meancenter: saved.meancenter,
    }),
  };
}

/** The two chosen columns zipped into the points `plotPca` takes. */
export function pcaPoints(
  frame: DataFrame,
  options: Pick<PcaCellOptions, "x" | "y">,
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
    xlim: paddedExtent(points.map((point) => point.x)),
    ylim: paddedExtent(points.map((point) => point.y)),
  };
}

function paddedExtent(values: readonly number[]): readonly [number, number] {
  const finite = values.filter(Number.isFinite);
  if (finite.length === 0) {
    return FALLBACK_LIMITS;
  }
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  if (min === max) {
    return [min - 1, max + 1];
  }
  const pad = 0.04 * (max - min);
  return [min - pad, max + pad];
}
