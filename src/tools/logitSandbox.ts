import type { LegendLocation, Point } from "@compstats/core";
import { sanitizePoints } from "./points";

/**
 * The logit-sandbox options an analysis cell persists: the clicked points,
 * the display toggles, and the statistics corner. The tool takes no dataset —
 * it is the app's fixture of the library's `interactiveLogit` gadget
 * (PLAN-001 Phase 9). The gadget opens a wide 0..50 window to click into
 * (unlike `plotLogit`'s narrow 0..1 default); clicks land only inside the
 * plot area, with x clamped into the window and y rounded to the 0/1 the
 * logistic core requires — both R's rules as written.
 */
export interface LogitSandboxCellOptions {
  readonly points: readonly Point[];
  /** Fit the model and draw its curve. The library defaults true. */
  readonly regression?: boolean;
  /** List the statistics block. Needs `regression`. The library defaults true. */
  readonly stats?: boolean;
  /** Corner for the statistics. The library defaults "topleft". */
  readonly legendLoc?: LegendLocation;
}

/** R: `interactive_logit(max_x = 50)` — the wide window the gadget opens on. */
const DEFAULT_MAX_X = 50;

const CORNERS: readonly LegendLocation[] = [
  "topleft",
  "topright",
  "bottomleft",
  "bottomright",
];

export function defaultLogitSandboxOptions(): LogitSandboxCellOptions {
  return { points: [] };
}

/**
 * Repair saved options: keep the points that are real coordinate pairs whose
 * outcome is exactly 0 or 1 (the logistic core throws on any other y — a
 * corrupt save must not wedge the card), fall back to the empty sandbox for
 * anything else, keep the toggles only as booleans, and keep the corner only
 * as one of the four corners.
 */
export function sanitizeLogitSandboxOptions(
  saved: Partial<LogitSandboxCellOptions>,
): LogitSandboxCellOptions {
  return {
    points: sanitizePoints(saved.points).filter(
      (point) => point.y === 0 || point.y === 1,
    ),
    ...(typeof saved.regression === "boolean" && {
      regression: saved.regression,
    }),
    ...(typeof saved.stats === "boolean" && { stats: saved.stats }),
    ...(CORNERS.includes(saved.legendLoc as LegendLocation) && {
      legendLoc: saved.legendLoc,
    }),
  };
}

/**
 * The right edge of the sandbox window: the gadget's wide default, widened
 * to cover any held point past it — R widens once from the points it was
 * handed and clamps every later click to that edge, so recomputing from the
 * current points gives the same value throughout a session.
 */
export function logitSandboxRightEdge(points: readonly Point[]): number {
  return points.reduce((edge, point) => Math.max(edge, point.x), DEFAULT_MAX_X);
}
