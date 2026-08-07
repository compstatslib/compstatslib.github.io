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

/** True when the tool has saved work: only a change creates the DB (Q12). */
export function scratchExists(tool: ToolId): Promise<boolean> {
  return Dexie.exists(scratchDbName(tool));
}

/** "Start fresh" (Q12): discards the tool's scratch work for good. */
export function deleteScratch(tool: ToolId): Promise<void> {
  return Dexie.delete(scratchDbName(tool));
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

  // Opened lazily: visiting a tool must not create its DB (Q12).
  let store: Workspace | undefined;
  async function persist(): Promise<void> {
    store ??= createWorkspace(dbName);
    await store.setTitle(tool.label);
    const cells: NotebookCell[] = [noteCell];
    if (analysis.value) cells.push(analysis.value);
    await store.putCells(cells);
  }

  return {
    toolId,
    note,
    analysis,
    dataset,
    async load() {
      if (!(await Dexie.exists(dbName))) {
        freshAnalysis();
        return;
      }
      store = createWorkspace(dbName);
      const cells = await store.listCells();
      const savedNote = cells.find((cell) => cell.kind === "text");
      const savedAnalysis = cells.find((cell) => cell.kind === "analysis");
      dataset.value = (await store.listDatasets())[0];
      if (savedNote) {
        noteCell = savedNote;
        note.value = savedNote.text;
      }
      if (savedAnalysis) {
        // Repair against the dataset the cell now faces (schema drift).
        analysis.value = {
          ...savedAnalysis,
          options: tool.sanitize(dataset.value?.frame, savedAnalysis.options),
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
    async reset() {
      store = undefined;
      await Dexie.delete(dbName);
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
 * notebook's document, together with the dataset they need. A dataset the
 * notebook already holds (same name, same content) is reused; a name clash
 * with different content gets a numbered name instead.
 */
export async function addScratchToNotebook(
  scratch: ToolScratch,
  target: Workspace,
): Promise<void> {
  if (!scratch.analysis.value) return;
  const existing = await target.listCells();
  let position = Math.max(0, ...existing.map((cell) => cell.position));

  let datasetId: string | undefined;
  const source = scratch.dataset.value;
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
  const analysis: AnalysisCell = {
    ...scratch.analysis.value,
    id: crypto.randomUUID(),
    position,
    ...(datasetId !== undefined && { datasetId }),
  };
  copies.push(analysis);
  await target.putCells(copies);
}
