import { shallowRef, type ShallowRef } from "vue";

export interface SimCard<O> {
  readonly options: ShallowRef<O>;
  set(patch: Partial<O>): Promise<void>;
}

/**
 * State of one dataset-free simulation card (PLAN-001 Phase 6), the frame-free
 * sibling of the 3D card controllers: options restored from the cell are
 * repaired, and every change writes back through `persist`. Options are plain
 * objects in shallow refs so they structured-clone into IndexedDB.
 */
export function createSimCard<O extends object>(
  sanitize: (saved: Partial<O>) => O,
  saved: Partial<O>,
  persist: (options: O) => void | Promise<void>,
): SimCard<O> {
  // The explicit ShallowRef<O> steps past shallowRef's overload resolution,
  // which cannot pick a branch for an unbound generic object type.
  const options = shallowRef(sanitize(saved)) as ShallowRef<O>;
  return {
    options,
    async set(patch) {
      options.value = sanitize({ ...options.value, ...patch });
      await persist(options.value);
    },
  };
}
