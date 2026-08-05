import { shallowRef, type ShallowRef } from "vue";
import type { DataFrame } from "@compstats/core";

export interface DataCard<O> {
  readonly options: ShallowRef<O>;
  readonly canPlot: ShallowRef<boolean>;
  set(patch: Partial<O>): Promise<void>;
  setFrame(frame: DataFrame): Promise<void>;
}

/**
 * State of one dataset-backed analysis card (PLAN-001 Phase 7), the generic
 * form of the scatter3d and moderation3d controllers: options restored from
 * the cell are repaired against the dataset without persisting, every change
 * writes back through `persist`, and a dataset swap revalidates the column
 * mapping — persisting only when the repair changed something. Options are
 * plain objects in shallow refs so they structured-clone into IndexedDB.
 */
export function createDataCard<O extends object>(
  sanitize: (frame: DataFrame, saved: Partial<O>) => O,
  canUse: (frame: DataFrame) => boolean,
  frame: DataFrame,
  saved: Partial<O>,
  persist: (options: O) => void | Promise<void>,
): DataCard<O> {
  let current = frame;
  // The explicit ShallowRef<O> steps past shallowRef's overload resolution,
  // which cannot pick a branch for an unbound generic object type.
  const options = shallowRef(sanitize(frame, saved)) as ShallowRef<O>;
  const canPlot = shallowRef(canUse(frame));

  return {
    options,
    canPlot,
    async set(patch) {
      options.value = sanitize(current, { ...options.value, ...patch });
      await persist(options.value);
    },
    async setFrame(frame) {
      current = frame;
      canPlot.value = canUse(frame);
      const repaired = sanitize(frame, options.value);
      if (JSON.stringify(repaired) !== JSON.stringify(options.value)) {
        options.value = repaired;
        await persist(repaired);
      }
    },
  };
}
