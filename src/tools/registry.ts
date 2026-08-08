import type { DataFrame } from "@compstats/core";
import type { Scatter3dSpecOptions } from "@compstats/core/3d";
import {
  canPlotLogit,
  defaultLogitOptions,
  sanitizeLogitOptions,
  type LogitCellOptions,
} from "./logit";
import {
  defaultMatrixInverseOptions,
  sanitizeMatrixInverseOptions,
  type MatrixInverseCellOptions,
} from "./matrixInverse";
import {
  canPlotModeration3d,
  defaultModeration3dOptions,
  sanitizeModeration3dOptions,
  type Moderation3dOptions,
} from "./moderation3d";
import { canPlotPca, defaultPcaOptions, sanitizePcaOptions, type PcaCellOptions } from "./pca";
import {
  canPlotRegression,
  defaultRegressionOptions,
  sanitizeRegressionOptions,
  type RegressionCellOptions,
} from "./regression";
import {
  defaultSampleCiOptions,
  sanitizeSampleCiOptions,
  type SampleCiCellOptions,
} from "./sampleCi";
import {
  defaultSamplingOptions,
  sanitizeSamplingOptions,
  type SamplingCellOptions,
} from "./sampling";
import {
  canPlotScatter3d,
  defaultScatter3dOptions,
  sanitizeScatter3dOptions,
} from "./scatter3d";
import { defaultTTestOptions, sanitizeTTestOptions, type TTestCellOptions } from "./tTest";

/** Ids of every tool an analysis cell can carry; widens per tool phase. */
export type ToolId =
  | "scatter3d"
  | "moderation3d"
  | "pca"
  | "logit"
  | "regression"
  | "tTest"
  | "sampling"
  | "sampleCi"
  | "matrixInverse";

/** Options of any registered tool; per-tool card modules narrow this. */
export type AnalysisOptions =
  | Scatter3dSpecOptions
  | Moderation3dOptions
  | PcaCellOptions
  | LogitCellOptions
  | RegressionCellOptions
  | TTestCellOptions
  | SamplingCellOptions
  | SampleCiCellOptions
  | MatrixInverseCellOptions;

/** Gallery family of a tool (PLAN-003 Q7/Q17); orders the gallery, not the chooser. */
export type ToolGroup = "simulations" | "models2d" | "models3d";

/**
 * One entry of the tool registry (PLAN-001 Phase 4): everything the chooser,
 * the cell dispatcher, and the persistence layer need to know about a tool
 * without importing its module directly.
 */
export interface ToolDefinition {
  readonly id: ToolId;
  /** Chooser and card-header label. */
  readonly label: string;
  /** Gallery family (PLAN-003 Q7/Q17). */
  readonly group: ToolGroup;
  /** One-line gallery description (PLAN-003 Q7). */
  readonly blurb: string;
  /**
   * True only for the 3D tools, which cannot draw without a frame. The 2D
   * models take a dataset but do not need one: their sketch side works with
   * clicked points alone (Q17).
   */
  readonly needsDataset: boolean;
  /** Why a dataset cannot back this tool; shown on disabled chooser rows. */
  readonly datasetHint: string;
  /** Demo key that seeds the first open of a tool that needs data (Q17b). */
  readonly defaultDemo?: string;
  /** Whether this dataset's frame can back the tool (its data side, Q17). */
  canUse(frame: DataFrame): boolean;
  /** The options a fresh cell starts from; no frame for a dataset-free start. */
  defaultOptions(frame: DataFrame | undefined): AnalysisOptions;
  /** Repairs saved options against the dataset the cell now faces. */
  sanitize(frame: DataFrame | undefined, saved: AnalysisOptions): AnalysisOptions;
}

const scatter3d: ToolDefinition = {
  id: "scatter3d",
  label: "3D scatter",
  group: "models3d",
  blurb: "See three numeric columns as one rotatable cloud of points.",
  needsDataset: true,
  datasetHint: "needs 3 numeric columns",
  defaultDemo: "moderation",
  canUse: canPlotScatter3d,
  defaultOptions: defaultScatter3dOptions,
  sanitize: sanitizeScatter3dOptions,
};

const moderation3d: ToolDefinition = {
  id: "moderation3d",
  label: "Moderation surface",
  group: "models3d",
  blurb: "Fit y ~ x × z and see the interaction as a tilted surface.",
  needsDataset: true,
  datasetHint: "needs 3 numeric columns",
  defaultDemo: "moderation",
  canUse: canPlotModeration3d,
  // The 3D tools are only ever drawn with a real frame (needsDataset gates
  // the chooser and the cell view), hence the assertion.
  defaultOptions: (frame) => defaultModeration3dOptions(frame as DataFrame),
  sanitize: (frame, saved) =>
    sanitizeModeration3dOptions(
      frame as DataFrame,
      saved as Partial<Moderation3dOptions>,
    ),
};

// The merged 2D models (Q18): one set of points per cell, however loaded.
// Their defaults and sanitize never read the frame — a fresh cell is an
// empty sketch, and loads happen in the shell (`load2d`), not here. `canUse`
// stays: it gates the load lists.
const pca: ToolDefinition = {
  id: "pca",
  label: "PCA",
  group: "models2d",
  blurb: "Interactively find the directions of most variance in data.",
  needsDataset: false,
  datasetHint: "needs 2 numeric columns",
  canUse: canPlotPca,
  defaultOptions: () => defaultPcaOptions(),
  sanitize: (_frame, saved) => sanitizePcaOptions(saved as Partial<PcaCellOptions>),
};

const logit: ToolDefinition = {
  id: "logit",
  label: "Logistic regression",
  group: "models2d",
  blurb: "Interactively see an S-curve fit to a binary outcome.",
  needsDataset: false,
  datasetHint: "needs a binary outcome and a continuous predictor",
  canUse: canPlotLogit,
  defaultOptions: () => defaultLogitOptions(),
  sanitize: (_frame, saved) => sanitizeLogitOptions(saved as Partial<LogitCellOptions>),
};

const regression: ToolDefinition = {
  id: "regression",
  label: "Regression",
  group: "models2d",
  blurb: "Interactively see a regression line fit to data.",
  needsDataset: false,
  datasetHint: "needs 2 numeric columns",
  canUse: canPlotRegression,
  defaultOptions: () => defaultRegressionOptions(),
  sanitize: (_frame, saved) =>
    sanitizeRegressionOptions(saved as Partial<RegressionCellOptions>),
};

/** Shared shape of the concept simulations, which never touch a dataset. */
function simulation(
  id: ToolId,
  label: string,
  blurb: string,
  defaults: () => AnalysisOptions,
  sanitize: (saved: AnalysisOptions) => AnalysisOptions,
): ToolDefinition {
  return {
    id,
    label,
    group: "simulations",
    blurb,
    needsDataset: false,
    datasetHint: "",
    canUse: () => true,
    defaultOptions: defaults,
    sanitize: (_frame, saved) => sanitize(saved),
  };
}

const tTest = simulation(
  "tTest",
  "t-test power",
  "See how effect size, alpha, and n move statistical power.",
  defaultTTestOptions,
  (saved) => sanitizeTTestOptions(saved as Partial<TTestCellOptions>),
);
const sampling = simulation(
  "sampling",
  "Sampling distribution",
  "Draw repeated samples from any population and watch a statistic pile up.",
  defaultSamplingOptions,
  (saved) => sanitizeSamplingOptions(saved as Partial<SamplingCellOptions>),
);
const sampleCi = simulation(
  "sampleCi",
  "CI coverage",
  "Draw repeated intervals from any population and count how many catch the mean.",
  () => defaultSampleCiOptions(),
  (saved) => sanitizeSampleCiOptions(saved as Partial<SampleCiCellOptions>),
);
const matrixInverse = simulation(
  "matrixInverse",
  "Matrix inverse",
  "See a matrix and its inverse as paired geometry.",
  defaultMatrixInverseOptions,
  (saved) => sanitizeMatrixInverseOptions(saved as Partial<MatrixInverseCellOptions>),
);

/** Every registered tool, in chooser order: 3D, 2D models, then simulations. */
export const toolList: readonly ToolDefinition[] = [
  scatter3d,
  moderation3d,
  pca,
  logit,
  regression,
  tTest,
  sampling,
  sampleCi,
  matrixInverse,
];

/** One gallery section: a family of tools with its heading and caption. */
export interface GalleryGroup {
  readonly id: ToolGroup;
  readonly name: string;
  readonly caption: string;
  readonly tools: readonly ToolDefinition[];
}

/**
 * The gallery's presentation order (PLAN-003 Q7/Q17): the zero-data families
 * greet a visitor who owns nothing yet. The chooser keeps toolList's order.
 */
export const galleryGroups: readonly GalleryGroup[] = [
  {
    id: "simulations",
    name: "Simulations",
    caption: "explore concept by manipulating parameters — no data needed",
    tools: [tTest, sampling, sampleCi, matrixInverse],
  },
  {
    id: "models2d",
    name: "2D models",
    caption: "create data by clicking on these plots, or bring your own data",
    tools: [regression, pca, logit],
  },
  {
    id: "models3d",
    name: "3D models",
    caption: "use demo data, or bring your own data",
    tools: [scatter3d, moderation3d],
  },
];

const byId = new Map(toolList.map((tool) => [tool.id, tool]));

/** Ids retired by the Q17 merge, mapped to the tool that absorbed them. */
const RETIRED: Readonly<Record<string, ToolId>> = {
  pcaSandbox: "pca",
  logitSandbox: "logit",
};

export function getTool(id: ToolId): ToolDefinition {
  return byId.get(id)!;
}

/**
 * A live tool for a live or retired id, and undefined for anything else.
 * Routes use this so a retired deep link opens the merged tool while an
 * unknown one still lands on the gallery.
 */
export function resolveToolId(id: unknown): ToolId | undefined {
  if (byId.has(id as ToolId)) return id as ToolId;
  return RETIRED[id as string];
}

/**
 * Migration rule: a retired id loads as the tool that absorbed it (sanitize
 * reads the old options as its sketch side). Cells persisted before tool ids
 * stabilized (or by a newer app version) load as the walking skeleton's
 * tool, scatter3d — sanitize then repairs the options against the frame.
 */
export function normalizeToolId(id: unknown): ToolId {
  return resolveToolId(id) ?? "scatter3d";
}
