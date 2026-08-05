import type { Point } from "@compstats/core";
import { sanitizePoints } from "./points";

/**
 * The PCA-sandbox options an analysis cell persists: the clicked points and
 * the meancenter toggle. The tool takes no dataset — it is the app's fixture
 * of the library's `interactivePca` gadget (PLAN-001 Phase 9), drawing the
 * library's fixed −50..50 teaching window. Clicks land unclamped and
 * untested against the plot area, the gadget's own documented rule: a point
 * outside the window is real state, clipped from view while it counts
 * towards the components.
 */
export interface PcaSandboxCellOptions {
  readonly points: readonly Point[];
  /** Anchor the arrows on the middle of the data. The library defaults true. */
  readonly meancenter?: boolean;
}

export function defaultPcaSandboxOptions(): PcaSandboxCellOptions {
  return { points: [] };
}

/**
 * Repair saved options: keep the points that are real coordinate pairs
 * (finite x and y, stray fields stripped), fall back to the empty sandbox
 * for anything else, and keep the toggle only as a boolean.
 */
export function sanitizePcaSandboxOptions(
  saved: Partial<PcaSandboxCellOptions>,
): PcaSandboxCellOptions {
  return {
    points: sanitizePoints(saved.points),
    ...(typeof saved.meancenter === "boolean" && {
      meancenter: saved.meancenter,
    }),
  };
}
