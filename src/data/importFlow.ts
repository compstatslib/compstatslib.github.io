import { ref, shallowRef, type Ref } from "vue";
import { importCsv, type ColumnType, type ImportResult } from "./importCsv";
import type { StoredDataset, Workspace } from "./workspace";
import type { DemoDataset } from "./demos";

export interface ImportFlow {
  /** Dataset name to store under; starts as the file's base name, editable. */
  readonly name: Ref<string>;
  readonly preview: Ref<ImportResult | null>;
  readonly error: Ref<string | null>;
  start(fileName: string, text: string): void;
  /** Re-parse one column under a user-chosen type (preview chips). */
  overrideType(column: string, type: ColumnType): void;
  /** Persist the current preview as an imported dataset. */
  commit(): Promise<StoredDataset>;
  /** Persist a bundled demo without going through preview. */
  commitDemo(demo: DemoDataset): Promise<StoredDataset>;
}

export function datasetNameFromFile(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "");
}

/**
 * The import conversation (PLAN-001 task 2.2): parse → preview with
 * inferred types → per-column overrides → commit to the workspace. Parse
 * problems land in `error` for the UI rather than throwing.
 */
export function createImportFlow(workspace: Workspace): ImportFlow {
  const name = ref("");
  // shallowRef: a deep-reactive proxy cannot be structured-cloned into
  // IndexedDB, and each parse replaces the whole result anyway.
  const preview = shallowRef<ImportResult | null>(null);
  const error = ref<string | null>(null);
  let text = "";
  let overrides: Partial<Record<string, ColumnType>> = {};

  function parse(): void {
    try {
      preview.value = importCsv(text, { types: overrides });
      error.value = null;
    } catch (cause) {
      preview.value = null;
      error.value = cause instanceof Error ? cause.message : String(cause);
    }
  }

  async function store(dataset: StoredDataset): Promise<StoredDataset> {
    await workspace.saveDataset(dataset);
    return dataset;
  }

  return {
    name,
    preview,
    error,
    start(fileName, rawText) {
      name.value = datasetNameFromFile(fileName);
      text = rawText;
      overrides = {};
      parse();
    },
    overrideType(column, type) {
      overrides = { ...overrides, [column]: type };
      parse();
    },
    commit() {
      const result = preview.value;
      if (result === null) {
        return Promise.reject(new Error("importFlow: nothing previewed to commit"));
      }
      return store({
        id: crypto.randomUUID(),
        name: name.value,
        source: "import",
        createdAt: Date.now(),
        frame: result.frame,
        types: result.types,
      });
    },
    commitDemo(demo) {
      return store({
        id: crypto.randomUUID(),
        name: demo.name,
        source: "demo",
        createdAt: Date.now(),
        frame: demo.frame,
        types: demo.types,
      });
    },
  };
}
