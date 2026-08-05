import { shallowRef, type ShallowRef } from "vue";
import type { DataFrame } from "@compstats/core";
import {
  canPlotModeration3d,
  moderation3dColumns,
  sanitizeModeration3dOptions,
  type Moderation3dOptions,
} from "./moderation3d";

export interface Moderation3dCard {
  readonly options: ShallowRef<Moderation3dOptions>;
  readonly columns: ShallowRef<string[]>;
  readonly canPlot: ShallowRef<boolean>;
  set(patch: Partial<Moderation3dOptions>): Promise<void>;
  setFrame(frame: DataFrame): Promise<void>;
}

/**
 * State of one moderation-surface card (PLAN-001 task 5.2), on the scatter
 * card's pattern: options restored from the cell are repaired against the
 * dataset, every change writes back through `persist`, and a dataset swap
 * revalidates the column mapping. Sanitize also breaks role collisions, so
 * picking a column another role holds swaps the two. Options are plain
 * objects in shallow refs so they structured-clone into IndexedDB.
 */
export function createModeration3dCard(
  frame: DataFrame,
  saved: Partial<Moderation3dOptions>,
  persist: (options: Moderation3dOptions) => void | Promise<void>,
): Moderation3dCard {
  let current = frame;
  const options = shallowRef(sanitizeModeration3dOptions(frame, saved));
  const columns = shallowRef(moderation3dColumns(frame));
  const canPlot = shallowRef(canPlotModeration3d(frame));

  return {
    options,
    columns,
    canPlot,
    async set(patch) {
      options.value = sanitizeModeration3dOptions(current, {
        ...options.value,
        ...patch,
      });
      await persist(options.value);
    },
    async setFrame(frame) {
      current = frame;
      columns.value = moderation3dColumns(frame);
      canPlot.value = canPlotModeration3d(frame);
      const repaired = sanitizeModeration3dOptions(frame, options.value);
      if (JSON.stringify(repaired) !== JSON.stringify(options.value)) {
        options.value = repaired;
        await persist(repaired);
      }
    },
  };
}
