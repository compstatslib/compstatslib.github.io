import Dexie from "dexie";
import { ref, shallowRef, type Ref } from "vue";
import {
  createWorkspace,
  type AnalysisCell,
  type NotebookCell,
  type StoredDataset,
  type TextCell,
  type Workspace,
} from "../data/workspace";
import {
  PROJECT_FILE_FORMAT,
  PROJECT_FILE_VERSION,
  type ProjectFile,
} from "../data/projectFile";
import type { AnalysisCellChanges } from "../notebook/notebook";
import { migratedImportOptions } from "./points";
import { getTool, type ToolId } from "./registry";

/**
 * Per-tool scratch (PLAN-003 Q3/Q15): every tool owns one hidden
 * workspace-shaped container — its two cells (note above analysis, Q13)
 * and at most one dataset. The container never appears in the Notebooks
 * menu, and the notebook document never changes without an explicit act.
 */
export function scratchDbName(tool: ToolId): string {
  return `compstats-t-${tool}`;
}

/**
 * The DB a retired tool wrote before the Q17 merge. The merged tool keeps
 * reading it, so old sketch work survives the rename.
 */
const LEGACY_DB: Partial<Record<ToolId, string>> = {
  pca: "compstats-t-pcaSandbox",
  logit: "compstats-t-logitSandbox",
};

/** True when the tool has saved work: only a change creates the DB (Q12). */
export async function scratchExists(tool: ToolId): Promise<boolean> {
  if (await Dexie.exists(scratchDbName(tool))) return true;
  const legacy = LEGACY_DB[tool];
  return legacy !== undefined && Dexie.exists(legacy);
}

/** "Start fresh" (Q12): discards the tool's scratch work for good. */
export async function deleteScratch(tool: ToolId): Promise<void> {
  await Dexie.delete(scratchDbName(tool));
  const legacy = LEGACY_DB[tool];
  if (legacy !== undefined) await Dexie.delete(legacy);
}

export interface ToolScratch {
  readonly toolId: ToolId;
  readonly note: Ref<string>;
  readonly analysis: Ref<AnalysisCell | undefined>;
  readonly dataset: Ref<StoredDataset | undefined>;
  /** Resumes saved work, or starts fresh in memory without writing. */
  load(): Promise<void>;
  setNote(text: string): Promise<void>;
  /** Applies option/height changes from the card. */
  patch(changes: AnalysisCellChanges): Promise<void>;
  /** Fills or replaces the single data slot and repairs the options (Q15). */
  setDataset(dataset: StoredDataset): Promise<void>;
  /** Empties the slot: a cleared 2D plot has no data behind it (Q18). */
  clearDataset(): Promise<void>;
  /**
   * Fills the slot in memory only (Q17b): a tool that needs data opens on
   * its default demo, but a visited tool is not work (Q12), so nothing is
   * written until the first real change.
   */
  seed(dataset: StoredDataset): void;
  /** Deletes the scratch DB and returns the tool to its fresh state. */
  reset(): Promise<void>;
  /** A standard notebook file of this work (Q11/Q13); empty note skipped. */
  buildFile(exportedAt?: number): ProjectFile;
}

export function createToolScratch(
  toolId: ToolId,
  dbName = scratchDbName(toolId),
): ToolScratch {
  const tool = getTool(toolId);
  const note = ref("");
  const analysis = shallowRef<AnalysisCell | undefined>(undefined);
  const dataset = shallowRef<StoredDataset | undefined>(undefined);

  // The cell ids survive across sessions so persist() overwrites in place.
  let noteCell: TextCell = {
    id: crypto.randomUUID(),
    position: 1,
    kind: "text",
    text: "",
  };

  function freshAnalysis(): void {
    // A data tool waits for its dataset; defaults need a real frame.
    analysis.value = tool.needsDataset
      ? undefined
      : {
          id: crypto.randomUUID(),
          position: 2,
          kind: "analysis",
          tool: toolId,
          options: tool.defaultOptions(undefined),
        };
  }

  // Opened lazily: visiting a tool must not create its DB (Q12). Work from
  // before the Q17 merge keeps living in its legacy-named DB.
  let activeDb = dbName;
  let store: Workspace | undefined;
  // A seeded dataset (Q17b) waits in memory until the first real change.
  let pendingDataset = false;
  async function persist(): Promise<void> {
    store ??= createWorkspace(activeDb);
    await store.setTitle(tool.label);
    const cells: NotebookCell[] = [noteCell];
    if (analysis.value) cells.push(analysis.value);
    await store.putCells(cells);
    if (pendingDataset && dataset.value) {
      await store.saveDataset(dataset.value);
      pendingDataset = false;
    }
  }

  return {
    toolId,
    note,
    analysis,
    dataset,
    async load() {
      if (!(await Dexie.exists(activeDb))) {
        const legacy = LEGACY_DB[toolId];
        if (legacy === undefined || !(await Dexie.exists(legacy))) {
          freshAnalysis();
          return;
        }
        activeDb = legacy;
      }
      store = createWorkspace(activeDb);
      const cells = await store.listCells();
      const savedNote = cells.find((cell) => cell.kind === "text");
      const savedAnalysis = cells.find((cell) => cell.kind === "analysis");
      dataset.value = (await store.listDatasets())[0];
      if (savedNote) {
        noteCell = savedNote;
        note.value = savedNote.text;
      }
      if (savedAnalysis) {
        // Repair against the dataset the cell now faces (schema drift), and
        // rewrite a retired tool id to the tool that absorbed it (Q17d). A
        // pre-Q18 2D cell first materializes its data side into points
        // against the slot dataset (Q18e).
        const raw =
          tool.group === "models2d"
            ? migratedImportOptions(
                savedAnalysis.options as Record<string, unknown>,
                dataset.value && {
                  name: dataset.value.name,
                  frame: dataset.value.frame,
                },
              )
            : savedAnalysis.options;
        analysis.value = {
          ...savedAnalysis,
          tool: toolId,
          options: tool.sanitize(dataset.value?.frame, raw as never),
        };
      } else {
        freshAnalysis();
      }
    },
    async setNote(text) {
      note.value = text;
      noteCell = { ...noteCell, text };
      await persist();
    },
    async patch(changes) {
      if (!analysis.value) return;
      analysis.value = { ...analysis.value, ...changes };
      await persist();
    },
    async setDataset(next) {
      const previous = dataset.value;
      dataset.value = next;
      analysis.value = {
        ...(analysis.value ?? {
          id: crypto.randomUUID(),
          position: 2,
          kind: "analysis" as const,
          tool: toolId,
          options: tool.defaultOptions(next.frame),
        }),
        datasetId: next.id,
        options: analysis.value
          ? tool.sanitize(next.frame, analysis.value.options)
          : tool.defaultOptions(next.frame),
      };
      await persist();
      await store!.saveDataset(next);
      // One slot (Q15): the new dataset replaces the old one.
      if (previous && previous.id !== next.id) await store!.deleteDataset(previous.id);
    },
    async clearDataset() {
      const previous = dataset.value;
      dataset.value = undefined;
      pendingDataset = false;
      if (analysis.value?.datasetId !== undefined) {
        const { datasetId: stale, ...cell } = analysis.value;
        void stale;
        analysis.value = cell;
      }
      // A never-persisted scratch stays unwritten: clearing is not work.
      if (store === undefined) return;
      await persist();
      if (previous) await store.deleteDataset(previous.id);
    },
    seed(next) {
      dataset.value = next;
      pendingDataset = true;
      analysis.value = {
        ...(analysis.value ?? {
          id: crypto.randomUUID(),
          position: 2,
          kind: "analysis" as const,
          tool: toolId,
          options: tool.defaultOptions(next.frame),
        }),
        datasetId: next.id,
      };
    },
    async reset() {
      store = undefined;
      pendingDataset = false;
      await Dexie.delete(activeDb);
      await Dexie.delete(dbName);
      activeDb = dbName;
      note.value = "";
      noteCell = { id: crypto.randomUUID(), position: 1, kind: "text", text: "" };
      dataset.value = undefined;
      freshAnalysis();
    },
    buildFile(exportedAt = Date.now()) {
      const cells: NotebookCell[] = [];
      if (note.value.trim() !== "") cells.push({ ...noteCell, text: note.value });
      if (analysis.value) cells.push(analysis.value);
      return {
        format: PROJECT_FILE_FORMAT,
        version: PROJECT_FILE_VERSION,
        exportedAt,
        title: tool.label,
        datasets: dataset.value ? [dataset.value] : [],
        cells,
      };
    },
  };
}

function sameContent(a: StoredDataset, b: StoredDataset): boolean {
  return (
    JSON.stringify({ frame: a.frame, types: a.types }) ===
    JSON.stringify({ frame: b.frame, types: b.types })
  );
}

/**
 * "Add to notebook" (Q6): copies the scratch cells to the end of the open
 * notebook's document, together with the dataset they need. Only the 3D
 * tools need one — a 2D cell is self-contained points plus its origin
 * record (Q18e). A dataset the notebook already holds (same name, same
 * content) is reused; a name clash with different content gets a numbered
 * name instead.
 */
export async function addScratchToNotebook(
  scratch: ToolScratch,
  target: Workspace,
): Promise<void> {
  if (!scratch.analysis.value) return;
  const existing = await target.listCells();
  let position = Math.max(0, ...existing.map((cell) => cell.position));

  let datasetId: string | undefined;
  const source = getTool(scratch.toolId).needsDataset
    ? scratch.dataset.value
    : undefined;
  if (source) {
    const held = await target.listDatasets();
    const match = held.find(
      (candidate) => candidate.name === source.name && sameContent(candidate, source),
    );
    if (match) {
      datasetId = match.id;
    } else {
      const names = new Set(held.map((candidate) => candidate.name));
      let name = source.name;
      for (let n = 2; names.has(name); n += 1) name = `${source.name} (${n})`;
      datasetId = crypto.randomUUID();
      await target.saveDataset({ ...source, id: datasetId, name });
    }
  }

  const copies: NotebookCell[] = [];
  if (scratch.note.value.trim() !== "") {
    position += 1;
    copies.push({
      id: crypto.randomUUID(),
      position,
      kind: "text",
      text: scratch.note.value,
    });
  }
  position += 1;
  // The scratch cell's own datasetId must not travel: a 2D cell carries no
  // binding at all, and a 3D cell points at the copy in the target.
  const { datasetId: stale, ...cell } = scratch.analysis.value;
  void stale;
  const analysis: AnalysisCell = {
    ...cell,
    id: crypto.randomUUID(),
    position,
    ...(datasetId !== undefined && { datasetId }),
  };
  copies.push(analysis);
  await target.putCells(copies);
}
