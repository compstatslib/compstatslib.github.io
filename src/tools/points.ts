import { numericColumns } from "@compstats/core";
import type { DataFrame, Point } from "@compstats/core";

/**
 * The side of a merged 2D tool that a cell shows (PLAN-003 Q17): points the
 * user clicked, or columns of the cell's dataset. Both sides persist in the
 * options at once — the source only picks the visible one.
 */
export type AnalysisSource = "sketch" | "data";

/**
 * Read a saved source, inferring one for saves older than the merge: a save
 * with columns and no points came from a data tool, everything else starts
 * as a sketch.
 */
export function sourceOf(saved: {
  readonly source?: unknown;
  readonly points?: unknown;
  readonly x?: unknown;
  readonly y?: unknown;
}): AnalysisSource {
  if (saved.source === "sketch" || saved.source === "data") {
    return saved.source;
  }
  return saved.points === undefined &&
    (saved.x !== undefined || saved.y !== undefined)
    ? "data"
    : "sketch";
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
 * Repair a two-numeric-column choice against a frame: each role must name a
 * numeric column and the two must differ; an invalid or taken column falls
 * to the first free numeric one, so picking a taken column in the UI swaps,
 * as the 3D cards do. Without a usable frame the strings pass through
 * unvalidated — they wait for the dataset the cell will face.
 */
export function repairedNumericPair(
  frame: DataFrame | undefined,
  saved: { readonly x?: unknown; readonly y?: unknown },
): { x?: string; y?: string } {
  const columns = frame === undefined ? [] : numericColumns(frame);
  if (columns.length < 2) {
    return {
      ...(typeof saved.x === "string" && { x: saved.x }),
      ...(typeof saved.y === "string" && { y: saved.y }),
    };
  }
  const taken = new Set<string>();
  const role = (column: unknown): string => {
    const valid =
      typeof column === "string" &&
      columns.includes(column) &&
      !taken.has(column);
    const chosen = valid ? (column as string) : columns.find((name) => !taken.has(name))!;
    taken.add(chosen);
    return chosen;
  };
  return { x: role(saved.x), y: role(saved.y) };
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
