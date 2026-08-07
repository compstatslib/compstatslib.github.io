import { isNumericColumn } from "@compstats/core";
import type { DataFrame, Point } from "@compstats/core";

/**
 * The record of a data load (PLAN-003 Q18b): which dataset and columns
 * filled the points, and how many points clicks added after the load. The
 * cell stores points, never column names — this record is the provenance
 * a report prints, not a live binding.
 */
export interface PointsOrigin {
  readonly dataset: string;
  readonly x: string;
  readonly y: string;
  readonly edited: number;
}

/** Keep a complete origin record; spreadable so a malformed one vanishes. */
export function sanitizeOrigin(saved: unknown): { origin?: PointsOrigin } {
  if (typeof saved !== "object" || saved === null) {
    return {};
  }
  const { dataset, x, y, edited } = saved as {
    dataset?: unknown;
    x?: unknown;
    y?: unknown;
    edited?: unknown;
  };
  if (
    typeof dataset !== "string" ||
    typeof x !== "string" ||
    typeof y !== "string"
  ) {
    return {};
  }
  const count =
    typeof edited === "number" && Number.isFinite(edited) && edited > 0
      ? Math.floor(edited)
      : 0;
  return { origin: { dataset, x, y, edited: count } };
}

/** The provenance line the cards print under the plot (Q18b). */
export function originLabel(origin: PointsOrigin): string {
  const base = `From ${origin.dataset}: ${origin.x} × ${origin.y}`;
  return origin.edited > 0 ? `${base} · edited (+${origin.edited} clicked)` : base;
}

/**
 * Two columns zipped into points. A row with a non-finite value on either
 * axis is dropped at the zip — the stored points are already clean, which
 * is the app-side na.omit. A missing or non-numeric column zips to nothing.
 */
export function zipColumns(frame: DataFrame, x: string, y: string): Point[] {
  const xs = frame[x];
  const ys = frame[y];
  if (
    xs === undefined ||
    ys === undefined ||
    !isNumericColumn(xs) ||
    !isNumericColumn(ys)
  ) {
    return [];
  }
  return xs.flatMap((value, row) => {
    const other = ys[row] as number;
    return Number.isFinite(value) && Number.isFinite(other)
      ? [{ x: value, y: other }]
      : [];
  });
}

/**
 * Bring a pre-Q18 save into the import model (Q18e). A save that showed its
 * data side materializes the named columns of its dataset into points with
 * a fresh origin — its hidden sketch clicks are gone, the visible picture
 * survives. Without the dataset (or its columns) it falls to an empty
 * sketch. The retired `source`/`x`/`y` fields are stripped in every case;
 * a modern save passes through unchanged.
 */
export function migratedImportOptions(
  saved: Record<string, unknown>,
  dataset?: { readonly name: string; readonly frame: DataFrame },
): Record<string, unknown> {
  if (saved["source"] === undefined) {
    return saved;
  }
  const { source, x, y, ...rest } = saved;
  if (source !== "data") {
    return rest;
  }
  if (dataset !== undefined && typeof x === "string" && typeof y === "string") {
    const points = zipColumns(dataset.frame, x, y);
    if (points.length > 0) {
      return {
        ...rest,
        points,
        origin: { dataset: dataset.name, x, y, edited: 0 },
      };
    }
  }
  return { ...rest, points: [] };
}

/**
 * Keep the members of a saved point list that are real coordinate pairs —
 * finite x and y, stray fields stripped — and answer the empty list for
 * anything that is not a list. Shared by the click-to-add sketch sides,
 * whose persisted state is a list of clicks.
 */
export function sanitizePoints(saved: unknown): Point[] {
  if (!Array.isArray(saved)) {
    return [];
  }
  return saved.flatMap((point: unknown) => {
    if (typeof point !== "object" || point === null) {
      return [];
    }
    const { x, y } = point as { x?: unknown; y?: unknown };
    return typeof x === "number" &&
      Number.isFinite(x) &&
      typeof y === "number" &&
      Number.isFinite(y)
      ? [{ x, y }]
      : [];
  });
}

/**
 * Span the finite values with R's 4% padding on each side (the `xaxs = "r"`
 * regularity). A constant coordinate opens a unit window around itself; no
 * finite value at all falls back to the given teaching window.
 */
export function paddedExtent(
  values: readonly number[],
  fallback: readonly [number, number],
): readonly [number, number] {
  const finite = values.filter(Number.isFinite);
  if (finite.length === 0) {
    return fallback;
  }
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  if (min === max) {
    return [min - 1, max + 1];
  }
  const pad = 0.04 * (max - min);
  return [min - pad, max + pad];
}
