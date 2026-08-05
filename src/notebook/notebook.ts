import { ref, shallowRef, type Ref } from "vue";
import type {
  AnalysisCell,
  NotebookCell,
  TextCell,
  Workspace,
} from "../data/workspace";
import { normalizeToolId, type AnalysisOptions, type ToolId } from "../tools/registry";

export type AnalysisCellChanges = Partial<
  Pick<AnalysisCell, "datasetId" | "options" | "height">
>;

export interface Notebook {
  readonly title: Ref<string>;
  readonly cells: Ref<NotebookCell[]>;
  load(): Promise<void>;
  setTitle(title: string): Promise<void>;
  /** Appends, or inserts before the cell at index `at` (D8). */
  addTextCell(at?: number): Promise<TextCell>;
  addAnalysisCell(
    tool: ToolId,
    datasetId: string | undefined,
    options: AnalysisOptions,
    at?: number,
  ): Promise<AnalysisCell>;
  updateTextCell(id: string, text: string): Promise<void>;
  updateAnalysisCell(id: string, changes: AnalysisCellChanges): Promise<void>;
  moveCell(id: string, direction: "up" | "down"): Promise<void>;
  deleteCell(id: string): Promise<void>;
}

/**
 * The single implicit notebook document (PLAN-001): a reactive view over the
 * workspace's cell table plus its title. Every mutation writes through to
 * IndexedDB, so a reload resumes from the same document.
 */
export function createNotebook(workspace: Workspace): Notebook {
  const title = ref("");
  // shallowRef: cells go back into IndexedDB, and a deep-reactive proxy
  // cannot be structured-cloned; every mutation replaces the array instead.
  const cells = shallowRef<NotebookCell[]>([]);

  function nextPosition(): number {
    return Math.max(0, ...cells.value.map((cell) => cell.position)) + 1;
  }

  async function append<Cell extends NotebookCell>(cell: Cell): Promise<Cell> {
    await workspace.putCell(cell);
    cells.value = [...cells.value, cell];
    return cell;
  }

  async function insert<Cell extends NotebookCell>(
    cell: Cell,
    at: number | undefined,
  ): Promise<Cell> {
    if (at === undefined || at >= cells.value.length) return append(cell);
    const index = Math.max(0, at);
    const order = [...cells.value];
    order.splice(index, 0, cell);
    await commitOrder(order);
    // commitOrder renumbered the inserted cell; return that copy.
    return cells.value[index] as Cell;
  }

  // Renumbers a reordered document to positions 1..n and persists only the
  // cells whose position changed, in one batch (D8). The in-memory array is
  // replaced synchronously before the write, like the update* methods.
  async function commitOrder(order: NotebookCell[]): Promise<void> {
    const renumbered = order.map((cell, index) =>
      cell.position === index + 1 ? cell : { ...cell, position: index + 1 },
    );
    const changed = renumbered.filter((cell, index) => cell !== order[index]);
    cells.value = renumbered;
    await workspace.putCells(changed);
  }

  return {
    title,
    cells,
    async load() {
      title.value = (await workspace.getTitle()) ?? "";
      // Migration rule (Phase 4): cells saved before tool ids stabilized, or
      // by a newer app version, fall back to the walking skeleton's tool.
      cells.value = (await workspace.listCells()).map((cell) =>
        cell.kind === "analysis" && normalizeToolId(cell.tool) !== cell.tool
          ? { ...cell, tool: normalizeToolId(cell.tool) }
          : cell,
      );
    },
    async setTitle(next) {
      title.value = next;
      await workspace.setTitle(next);
    },
    addTextCell(at) {
      return insert(
        { id: crypto.randomUUID(), position: nextPosition(), kind: "text", text: "" },
        at,
      );
    },
    addAnalysisCell(tool, datasetId, options, at) {
      return insert(
        {
          id: crypto.randomUUID(),
          position: nextPosition(),
          kind: "analysis",
          tool,
          // The key is absent, not undefined, for a dataset-free cell —
          // undefined would still structured-clone into IndexedDB.
          ...(datasetId !== undefined && { datasetId }),
          options,
        },
        at,
      );
    },
    // Both updates replace the in-memory cell synchronously BEFORE awaiting
    // the store write: overlapping calls (a dataset rebind immediately
    // followed by the card's option repair) must each read the latest state,
    // or one change silently wins over the other. Same-key puts reach
    // IndexedDB in call order, so the store converges on the merged cell.
    async updateAnalysisCell(id, changes) {
      const cell = cells.value.find((c) => c.id === id);
      if (cell?.kind !== "analysis") return;
      const updated: AnalysisCell = { ...cell, ...changes };
      cells.value = cells.value.map((c) => (c.id === id ? updated : c));
      await workspace.putCell(updated);
    },
    async updateTextCell(id, text) {
      const cell = cells.value.find((c) => c.id === id);
      if (cell?.kind !== "text") return;
      const updated: TextCell = { ...cell, text };
      cells.value = cells.value.map((c) => (c.id === id ? updated : c));
      await workspace.putCell(updated);
    },
    async moveCell(id, direction) {
      const index = cells.value.findIndex((c) => c.id === id);
      const target = index + (direction === "up" ? -1 : 1);
      if (index < 0 || target < 0 || target >= cells.value.length) return;
      const order = [...cells.value];
      [order[index], order[target]] = [order[target]!, order[index]!];
      await commitOrder(order);
    },
    async deleteCell(id) {
      await workspace.deleteCell(id);
      cells.value = cells.value.filter((c) => c.id !== id);
    },
  };
}
