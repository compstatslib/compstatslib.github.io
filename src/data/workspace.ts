import Dexie, { type EntityTable } from "dexie";
import type { DataFrame } from "@compstats/core";
import type { AnalysisOptions, ToolId } from "../tools/registry";
import type { ColumnType } from "./importCsv";

export interface StoredDataset {
  readonly id: string;
  readonly name: string;
  readonly source: "import" | "demo";
  readonly createdAt: number;
  readonly frame: DataFrame;
  readonly types: Record<string, ColumnType>;
}

export interface TextCell {
  readonly id: string;
  readonly position: number;
  readonly kind: "text";
  readonly text: string;
}

export interface AnalysisCell {
  readonly id: string;
  readonly position: number;
  readonly kind: "analysis";
  readonly tool: ToolId;
  /** Absent for tools that take no dataset (the concept simulations). */
  readonly datasetId?: string;
  readonly options: AnalysisOptions;
  /** Plot viewport height in pixels; the card's default when absent. */
  readonly height?: number;
  readonly note?: string;
}

export type NotebookCell = TextCell | AnalysisCell;

interface MetaEntry {
  readonly key: string;
  readonly value: string;
}

type WorkspaceDb = Dexie & {
  datasets: EntityTable<StoredDataset, "id">;
  cells: EntityTable<NotebookCell, "id">;
  meta: EntityTable<MetaEntry, "key">;
};

export interface Workspace {
  saveDataset(dataset: StoredDataset): Promise<void>;
  getDataset(id: string): Promise<StoredDataset | undefined>;
  listDatasets(): Promise<StoredDataset[]>;
  renameDataset(id: string, name: string): Promise<void>;
  deleteDataset(id: string): Promise<void>;
  putCell(cell: NotebookCell): Promise<void>;
  /** Writes a whole renumbered batch (insert/move, D8) in one transaction. */
  putCells(cells: NotebookCell[]): Promise<void>;
  listCells(): Promise<NotebookCell[]>;
  deleteCell(id: string): Promise<void>;
  getTitle(): Promise<string | undefined>;
  setTitle(title: string): Promise<void>;
}

/**
 * The single implicit workspace of the walking skeleton, stored in
 * IndexedDB. `name` names the underlying database; tests pass fresh names
 * for isolation.
 */
export function createWorkspace(name = "compstats"): Workspace {
  const db = new Dexie(name) as WorkspaceDb;
  db.version(1).stores({ datasets: "id, createdAt", cells: "id, position", meta: "key" });

  return {
    async saveDataset(dataset) {
      await db.datasets.put(dataset);
    },
    getDataset: (id) => db.datasets.get(id),
    listDatasets: () => db.datasets.orderBy("createdAt").toArray(),
    async renameDataset(id, name) {
      await db.datasets.update(id, { name });
    },
    async deleteDataset(id) {
      await db.datasets.delete(id);
    },
    async putCell(cell) {
      await db.cells.put(cell);
    },
    async putCells(cells) {
      await db.cells.bulkPut(cells);
    },
    listCells: () => db.cells.orderBy("position").toArray(),
    async deleteCell(id) {
      await db.cells.delete(id);
    },
    async getTitle() {
      return (await db.meta.get("title"))?.value;
    },
    async setTitle(title) {
      await db.meta.put({ key: "title", value: title });
    },
  };
}
