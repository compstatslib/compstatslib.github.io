import type { DataFrame, Point } from "@compstats/core";
import { zipColumns, type PointsOrigin } from "./points";
import { regressionColumns } from "./regression";
import { pcaColumns } from "./pca";
import { binaryColumns, logitPredictorColumns } from "./logit";

/** The tools whose plot takes a data load (PLAN-003 Q18). */
export type Load2dToolId = "regression" | "pca" | "logit";

/** What a load needs of a dataset: its display name and its frame. */
export interface LoadableDataset {
  readonly name: string;
  readonly frame: DataFrame;
}

/** The options shape every 2D model shares as far as a load is concerned. */
interface PointsOptions {
  readonly points: readonly Point[];
  readonly origin?: PointsOrigin;
}

/** The columns each axis picker offers for a load or a re-zip. */
export function loadColumnChoices(
  tool: Load2dToolId,
  frame: DataFrame,
): { x: string[]; y: string[] } {
  if (tool === "logit") {
    return { x: logitPredictorColumns(frame), y: binaryColumns(frame) };
  }
  const numeric = tool === "pca" ? pcaColumns(frame) : regressionColumns(frame);
  return { x: numeric, y: numeric };
}

/**
 * The columns a plain load takes: the first two numeric ones, or for logit
 * the first binary outcome and the first other numeric predictor. Undefined
 * when the frame cannot back the tool — callers gate their lists with
 * `canUse`, so this only guards direct calls.
 */
export function defaultLoadColumns(
  tool: Load2dToolId,
  frame: DataFrame,
): { x: string; y: string } | undefined {
  const choices = loadColumnChoices(tool, frame);
  if (tool === "logit") {
    const y = choices.y[0];
    const x = choices.x.find((name) => name !== y);
    return y !== undefined && x !== undefined ? { x, y } : undefined;
  }
  const [x, y] = choices.x;
  return x !== undefined && y !== undefined ? { x, y } : undefined;
}

/**
 * A data load (Q18a): the two chosen columns replace the points, and a fresh
 * origin record (edited count zero) replaces any previous one. The display
 * toggles ride along untouched. A column that its axis cannot take falls to
 * that axis's default; a frame that cannot back the tool loads nothing.
 */
export function loadedPointsOptions<O extends PointsOptions>(
  tool: Load2dToolId,
  current: O,
  dataset: LoadableDataset,
  x?: string,
  y?: string,
): O {
  const defaults = defaultLoadColumns(tool, dataset.frame);
  if (defaults === undefined) {
    return current;
  }
  const choices = loadColumnChoices(tool, dataset.frame);
  const chosenX = x !== undefined && choices.x.includes(x) ? x : defaults.x;
  const chosenY = y !== undefined && choices.y.includes(y) ? y : defaults.y;
  return {
    ...current,
    points: zipColumns(dataset.frame, chosenX, chosenY),
    origin: { dataset: dataset.name, x: chosenX, y: chosenY, edited: 0 },
  };
}
