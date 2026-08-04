export interface StorageManagerLike {
  persist(): Promise<boolean>;
}

/**
 * One-shot request for durable browser storage (D2): the returned function
 * asks `navigator.storage.persist()` on its first call and remembers the
 * answer, so every save path can call it without spamming the browser.
 * Persistence is best-effort — a denial or a missing StorageManager resolves
 * false and the save proceeds; the durable copy is the export file.
 */
export function createPersistenceGuard(
  storage: StorageManagerLike | undefined = globalThis.navigator?.storage,
): () => Promise<boolean> {
  let request: Promise<boolean> | undefined;
  return () => {
    request ??= storage
      ? storage.persist().catch(() => false)
      : Promise.resolve(false);
    return request;
  };
}
