import type { DataFrame } from "@compstats/core";
import type { Scatter3dSpecOptions } from "@compstats/core/3d";
import {
  canPlotScatter3d,
  defaultScatter3dOptions,
  sanitizeScatter3dOptions,
} from "./scatter3d";
import {
  canPlotModeration3d,
  defaultModeration3dOptions,
  sanitizeModeration3dOptions,
  type Moderation3dOptions,
} from "./moderation3d";

/** Ids of every tool an analysis cell can carry; widens per tool phase. */
export type ToolId = "scatter3d" | "moderation3d";

/** Options of any registered tool; per-tool card modules narrow this. */
export type AnalysisOptions = Scatter3dSpecOptions | Moderation3dOptions;

/**
 * One entry of the tool registry (PLAN-001 Phase 4): everything the chooser,
 * the cell dispatcher, and the persistence layer need to know about a tool
 * without importing its module directly.
 */
export interface ToolDefinition {
  readonly id: ToolId;
  /** Chooser and card-header label. */
  readonly label: string;
  /** False for the concept simulations (Phase 6), which take no dataset. */
  readonly needsDataset: boolean;
  /** Why a dataset cannot back this tool; shown on disabled chooser rows. */
  readonly datasetHint: string;
  /** Whether this dataset's frame can back the tool. */
  canUse(frame: DataFrame): boolean;
  /** The options a fresh cell starts from. */
  defaultOptions(frame: DataFrame): AnalysisOptions;
  /** Repairs saved options against the dataset the cell now faces. */
  sanitize(frame: DataFrame, saved: AnalysisOptions): AnalysisOptions;
}

const scatter3d: ToolDefinition = {
  id: "scatter3d",
  label: "3D scatter",
  needsDataset: true,
  datasetHint: "needs 3 numeric columns",
  canUse: canPlotScatter3d,
  defaultOptions: defaultScatter3dOptions,
  sanitize: sanitizeScatter3dOptions,
};

const moderation3d: ToolDefinition = {
  id: "moderation3d",
  label: "Moderation surface",
  needsDataset: true,
  datasetHint: "needs 3 numeric columns",
  canUse: canPlotModeration3d,
  defaultOptions: defaultModeration3dOptions,
  sanitize: (frame, saved) =>
    sanitizeModeration3dOptions(frame, saved as Partial<Moderation3dOptions>),
};

/** Every registered tool, in chooser order. */
export const toolList: readonly ToolDefinition[] = [scatter3d, moderation3d];

const byId = new Map(toolList.map((tool) => [tool.id, tool]));

export function getTool(id: ToolId): ToolDefinition {
  return byId.get(id)!;
}

/**
 * Migration rule: cells persisted before tool ids stabilized (or by a newer
 * app version) load as the walking skeleton's tool, scatter3d — sanitize
 * then repairs the options against the frame.
 */
export function normalizeToolId(id: unknown): ToolId {
  return byId.has(id as ToolId) ? (id as ToolId) : "scatter3d";
}
