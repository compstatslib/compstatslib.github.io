import { createWorkspace, type NotebookCell, type StoredDataset, type Workspace } from "./workspace";
import type { ProjectEntry, ProjectRegistry } from "./projects";

export const PROJECT_FILE_FORMAT = "compstats-project";
export const PROJECT_FILE_VERSION = 1;

/**
 * The export file (D4): one self-contained JSON document per project — the
 * durable save that browser storage is not.
 */
export interface ProjectFile {
  readonly format: typeof PROJECT_FILE_FORMAT;
  readonly version: number;
  readonly exportedAt: number;
  readonly title: string;
  readonly datasets: StoredDataset[];
  readonly cells: NotebookCell[];
}

export async function exportProject(
  workspace: Workspace,
  exportedAt = Date.now(),
): Promise<ProjectFile> {
  return {
    format: PROJECT_FILE_FORMAT,
    version: PROJECT_FILE_VERSION,
    exportedAt,
    title: (await workspace.getTitle()) ?? "",
    datasets: await workspace.listDatasets(),
    cells: await workspace.listCells(),
  };
}

export function serializeProject(file: ProjectFile): string {
  // JSON has no NaN: stringify writes null, and parseProjectFile revives
  // null → NaN in numeric columns.
  return JSON.stringify(file, null, 2);
}

function refuse(reason: string): never {
  throw new Error(`Not a valid compstats project file: ${reason}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Checks one dataset's shape and revives numeric-column null → NaN (the
 * app's missing-value convention — JSON cannot hold NaN).
 */
function reviveDataset(raw: unknown, index: number): StoredDataset {
  const where = `dataset ${index + 1}`;
  if (!isRecord(raw)) refuse(`${where} is not an object.`);
  const { id, name, source, createdAt, frame, types } = raw;
  if (typeof id !== "string" || typeof name !== "string") refuse(`${where} lacks id/name.`);
  if (source !== "import" && source !== "demo") refuse(`${where} has an unknown source.`);
  if (typeof createdAt !== "number") refuse(`${where} lacks a creation time.`);
  if (!isRecord(frame) || !isRecord(types)) refuse(`${where} lacks its table.`);

  let rows: number | undefined;
  const revived = Object.fromEntries(
    Object.entries(frame).map(([column, values]) => {
      if (!Array.isArray(values)) refuse(`${where}: column "${column}" is not an array.`);
      rows ??= values.length;
      if (values.length !== rows) refuse(`${where}: columns differ in length.`);
      if (types[column] === "numeric") {
        if (!values.every((v) => v === null || typeof v === "number"))
          refuse(`${where}: numeric column "${column}" holds non-numbers.`);
        return [column, values.map((v: number | null) => v ?? NaN)];
      }
      if (!values.every((v) => typeof v === "string"))
        refuse(`${where}: column "${column}" holds non-text values.`);
      return [column, values];
    }),
  );
  return { id, name, source, createdAt, frame: revived, types } as StoredDataset;
}

function checkCell(raw: unknown, index: number): NotebookCell {
  const where = `cell ${index + 1}`;
  if (!isRecord(raw)) refuse(`${where} is not an object.`);
  if (typeof raw["id"] !== "string" || typeof raw["position"] !== "number")
    refuse(`${where} lacks id/position.`);
  if (raw["kind"] === "text") {
    if (typeof raw["text"] !== "string") refuse(`${where} lacks its text.`);
  } else if (raw["kind"] === "analysis") {
    if (typeof raw["tool"] !== "string" || !isRecord(raw["options"]))
      refuse(`${where} lacks tool/options.`);
  } else {
    refuse(`${where} has an unknown kind.`);
  }
  return raw as unknown as NotebookCell;
}

/** Parses and validates export text; throws an Error with a readable reason. */
export function parseProjectFile(text: string): ProjectFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    refuse("not JSON.");
  }
  if (!isRecord(raw) || raw["format"] !== PROJECT_FILE_FORMAT)
    refuse("this is not a compstats project export.");
  const version = raw["version"];
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1)
    refuse("it has no valid version.");
  if (version > PROJECT_FILE_VERSION)
    refuse("it was made by a newer version of this app.");
  if (typeof raw["title"] !== "string") refuse("it has no title.");
  if (typeof raw["exportedAt"] !== "number") refuse("it has no export time.");
  if (!Array.isArray(raw["datasets"])) refuse("it has no datasets list.");
  if (!Array.isArray(raw["cells"])) refuse("it has no cells list.");

  return {
    format: PROJECT_FILE_FORMAT,
    version,
    exportedAt: raw["exportedAt"],
    title: raw["title"],
    datasets: raw["datasets"].map(reviveDataset),
    cells: raw["cells"].map(checkCell),
  };
}

/** Turns a project title into a safe, recognizable download name. */
export function projectFileName(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "untitled"}.compstats.json`;
}

/** Creates a NEW project holding the file's content — never merges. */
export async function importProject(
  file: ProjectFile,
  registry: ProjectRegistry,
): Promise<ProjectEntry> {
  const entry = await registry.create(file.title);
  const workspace = createWorkspace(entry.dbName);
  await workspace.setTitle(file.title);
  for (const dataset of file.datasets) await workspace.saveDataset(dataset);
  await workspace.putCells(file.cells);
  return entry;
}
