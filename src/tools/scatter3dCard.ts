import { shallowRef, type ShallowRef } from "vue";
import type { DataFrame } from "@compstats/core";
import type { Scatter3dSpecOptions } from "@compstats/core/3d";
import {
  canPlotScatter3d,
  sanitizeScatter3dOptions,
  scatter3dColumnChoices,
  type Scatter3dColumnChoices,
} from "./scatter3d";

export interface Scatter3dCard {
  readonly options: ShallowRef<Scatter3dSpecOptions>;
  readonly choices: ShallowRef<Scatter3dColumnChoices>;
  readonly canPlot: ShallowRef<boolean>;
  set(patch: Partial<Scatter3dSpecOptions>): Promise<void>;
  setFrame(frame: DataFrame): Promise<void>;
}

/**
 * State of one scatter analysis card (PLAN-001 task 3.1a): options restored
 * from the cell are repaired against the dataset, every change writes back
 * through `persist`, and a dataset swap revalidates the column mapping.
 * Options are plain objects in shallow refs so they structured-clone into
 * IndexedDB (deep-reactive proxies do not).
 */
export function createScatter3dCard(
  frame: DataFrame,
  saved: Scatter3dSpecOptions,
  persist: (options: Scatter3dSpecOptions) => void | Promise<void>,
): Scatter3dCard {
  let current = frame;
  const options = shallowRef(sanitizeScatter3dOptions(frame, saved));
  const choices = shallowRef(scatter3dColumnChoices(frame));
  const canPlot = shallowRef(canPlotScatter3d(frame));

  return {
    options,
    choices,
    canPlot,
    async set(patch) {
      options.value = sanitizeScatter3dOptions(current, { ...options.value, ...patch });
      await persist(options.value);
    },
    async setFrame(frame) {
      current = frame;
      choices.value = scatter3dColumnChoices(frame);
      canPlot.value = canPlotScatter3d(frame);
      const repaired = sanitizeScatter3dOptions(frame, options.value);
      if (JSON.stringify(repaired) !== JSON.stringify(options.value)) {
        options.value = repaired;
        await persist(repaired);
      }
    },
  };
}
