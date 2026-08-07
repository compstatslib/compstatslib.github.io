import { shallowRef, type ShallowRef } from "vue";
import type { DataFrame } from "@compstats/core";

export interface DualCard<O> {
  readonly options: ShallowRef<O>;
  /** Whether the data side can draw: a frame is present and usable. */
  readonly canPlotData: ShallowRef<boolean>;
  set(patch: Partial<O>): Promise<void>;
  setFrame(frame: DataFrame | undefined): Promise<void>;
}

/**
 * State of one merged 2D card (PLAN-003 Q17), the frame-optional sibling of
 * the 3D card controllers: options restored from the cell are repaired
 * against whatever frame is present (none at all serves the sketch side),
 * every change writes back through `persist`, and a dataset swap revalidates
 * the column mapping — persisting only when the repair changed something.
 * Options are plain objects in shallow refs so they structured-clone into
 * IndexedDB.
 */
export function createDualCard<O extends object>(
  sanitize: (frame: DataFrame | undefined, saved: Partial<O>) => O,
  canUse: (frame: DataFrame) => boolean,
  frame: DataFrame | undefined,
  saved: Partial<O>,
  persist: (options: O) => void | Promise<void>,
): DualCard<O> {
  let current = frame;
  // The explicit ShallowRef<O> steps past shallowRef's overload resolution,
  // which cannot pick a branch for an unbound generic object type.
  const options = shallowRef(sanitize(frame, saved)) as ShallowRef<O>;
  const canPlotData = shallowRef(frame !== undefined && canUse(frame));

  return {
    options,
    canPlotData,
    async set(patch) {
      options.value = sanitize(current, { ...options.value, ...patch });
      await persist(options.value);
    },
    async setFrame(frame) {
      current = frame;
      canPlotData.value = frame !== undefined && canUse(frame);
      const repaired = sanitize(frame, options.value);
      if (JSON.stringify(repaired) !== JSON.stringify(options.value)) {
        options.value = repaired;
        await persist(repaired);
      }
    },
  };
}
