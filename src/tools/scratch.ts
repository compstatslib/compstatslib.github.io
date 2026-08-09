import { shallowRef, type Ref } from "vue";
import type {
  AnalysisCell,
  NotebookCell,
  StoredDataset,
  Workspace,
} from "../data/workspace";
import {
  PROJECT_FILE_FORMAT,
  PROJECT_FILE_VERSION,
  type ProjectFile,
} from "../data/projectFile";
import type { AnalysisCellChanges } from "../notebook/notebook";
import { getTool, type ToolId } from "./registry";

/**
 * Per-tool scratch (PLAN-003 Q3/Q15, rewritten by PLAN-008 slice 2): a
 * gallery tool is a one-off instrument. It holds the work in memory — one
 * analysis cell and at most one dataset — and it writes nothing. A page
 * change unmounts the workbench, and the work goes with it. Only a notebook
 * writes to disk, and it asks first.
 */
export interface ToolScratch {
  readonly toolId: ToolId;
  readonly analysis: Ref<AnalysisCell | undefined>;
  readonly dataset: Ref<StoredDataset | undefined>;
  /** Starts the tool fresh. Async because the caller awaits it on mount. */
  load(): Promise<void>;
  /** Applies option/height changes from the card. */
  patch(changes: AnalysisCellChanges): Promise<void>;
  /** Fills or replaces the single data slot and repairs the options (Q15). */
  setDataset(dataset: StoredDataset): Promise<void>;
  /** Empties the slot: a cleared 2D plot has no data behind it (Q18). */
  clearDataset(): Promise<void>;
  /** A standard notebook file of this work (Q11): one analysis cell. */
  buildFile(exportedAt?: number): ProjectFile;
}

export function createToolScratch(toolId: ToolId): ToolScratch {
  const tool = getTool(toolId);
  const analysis = shallowRef<AnalysisCell | undefined>(undefined);
  const dataset = shallowRef<StoredDataset | undefined>(undefined);

  function freshAnalysis(): void {
    // A data tool waits for its dataset; defaults need a real frame.
    analysis.value = tool.needsDataset
      ? undefined
      : {
          id: crypto.randomUUID(),
          position: 1,
          kind: "analysis",
          tool: toolId,
          options: tool.defaultOptions(undefined),
        };
  }

  return {
    toolId,
    analysis,
    dataset,
    async load() {
      freshAnalysis();
    },
    async patch(changes) {
      if (!analysis.value) return;
      analysis.value = { ...analysis.value, ...changes };
    },
    async setDataset(next) {
      // One slot (Q15): the new dataset replaces the old one. This is also
      // the opening demo of a tool that needs data (Q17b) — with nothing
      // written either way, a seed and a load are the same act.
      dataset.value = next;
      analysis.value = {
        ...(analysis.value ?? {
          id: crypto.randomUUID(),
          position: 1,
          kind: "analysis" as const,
          tool: toolId,
          options: tool.defaultOptions(next.frame),
        }),
        datasetId: next.id,
        options: analysis.value
          ? tool.sanitize(next.frame, analysis.value.options)
          : tool.defaultOptions(next.frame),
      };
    },
    async clearDataset() {
      dataset.value = undefined;
      if (analysis.value?.datasetId !== undefined) {
        const { datasetId: stale, ...cell } = analysis.value;
        void stale;
        analysis.value = cell;
      }
    },
    buildFile(exportedAt = Date.now()) {
      const cells: NotebookCell[] = analysis.value ? [analysis.value] : [];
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
 * "Add to notebook" (Q6): copies the scratch cell to the end of the open
 * notebook's document, together with the dataset it needs. Only the 3D
 * tools need one — a 2D cell is self-contained points plus its origin
 * record (Q18e). A dataset the notebook already holds (same name, same
 * content) is reused; a name clash with different content gets a numbered
 * name instead. This is the one path out of a tool that writes, so the
 * caller asks for durable storage before it (PLAN-008 Q2).
 */
export async function addScratchToNotebook(
  scratch: ToolScratch,
  target: Workspace,
): Promise<void> {
  if (!scratch.analysis.value) return;
  const existing = await target.listCells();
  const position = Math.max(0, ...existing.map((cell) => cell.position));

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

  // The scratch cell's own datasetId must not travel: a 2D cell carries no
  // binding at all, and a 3D cell points at the copy in the target.
  const { datasetId: stale, ...cell } = scratch.analysis.value;
  void stale;
  const analysis: AnalysisCell = {
    ...cell,
    id: crypto.randomUUID(),
    position: position + 1,
    ...(datasetId !== undefined && { datasetId }),
  };
  await target.putCells([analysis]);
}
