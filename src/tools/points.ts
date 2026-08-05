import type { Point } from "@compstats/core";

/**
 * Keep the members of a saved point list that are real coordinate pairs —
 * finite x and y, stray fields stripped — and answer the empty list for
 * anything that is not a list. Shared by the click-to-add sandboxes, whose
 * persisted state is a list of clicks.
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
