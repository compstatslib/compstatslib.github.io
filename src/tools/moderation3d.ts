import { numericColumns } from "@compstats/core";
import type { DataFrame } from "@compstats/core";

/**
 * The moderation options an analysis cell persists: the column mapping and
 * the view. A subset of the library's `PlotModeration3dOptions` — `zlim` is
 * derived from the fit and the engine never belongs in storage.
 */
export interface Moderation3dOptions {
  readonly outcome: string;
  readonly iv: string;
  readonly mod: string;
  readonly interaction?: boolean;
  readonly zRot?: number;
  readonly xRot?: number;
}

/** Columns any of the three roles can take: the numeric ones, in frame order. */
export function moderation3dColumns(frame: DataFrame): string[] {
  return numericColumns(frame);
}

export function canPlotModeration3d(frame: DataFrame): boolean {
  return numericColumns(frame).length >= 3;
}

/**
 * The first three numeric columns as outcome, IV, and moderator — on the
 * bundled moderationData (columns y, x, z, w) this is R's own `y ~ x * z`.
 */
export function defaultModeration3dOptions(frame: DataFrame): Moderation3dOptions {
  const [outcome, iv, mod] = numericColumns(frame);
  return { outcome, iv, mod };
}

/**
 * The app's half of missing-value handling (the library's half is R's
 * na.omit): tell the user when rows were dropped. The library marks a
 * dropped row with NaN in `fitted`, so the count needs no model knowledge.
 */
export function missingRowsNote(fitted: readonly number[]): string | null {
  const used = fitted.filter(Number.isFinite).length;
  const dropped = fitted.length - used;
  if (dropped === 0) {
    return null;
  }
  const rows = dropped === 1 ? "1 row" : `${dropped} rows`;
  return `Fitted on ${used} of ${fitted.length} rows (${rows} dropped for missing values).`;
}

/**
 * Repair saved options against the dataset they now face: each role must
 * name a numeric column of the frame; an invalid or missing role takes the
 * first default column no other role holds.
 */
export function sanitizeModeration3dOptions(
  frame: DataFrame,
  saved: Partial<Moderation3dOptions>,
): Moderation3dOptions {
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
    outcome: role(saved.outcome),
    iv: role(saved.iv),
    mod: role(saved.mod),
    ...(saved.interaction !== undefined && { interaction: saved.interaction }),
    ...(Number.isFinite(saved.zRot) && { zRot: saved.zRot }),
    ...(Number.isFinite(saved.xRot) && { xRot: saved.xRot }),
  };
}
