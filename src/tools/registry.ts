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
import { defaultTTestOptions, sanitizeTTestOptions, type TTestCellOptions } from "./tTest";
import {
  defaultSamplingOptions,
  sanitizeSamplingOptions,
  type SamplingCellOptions,
} from "./sampling";
import {
  defaultSampleCiOptions,
  sanitizeSampleCiOptions,
  type SampleCiCellOptions,
} from "./sampleCi";
import {
  defaultMatrixInverseOptions,
  sanitizeMatrixInverseOptions,
  type MatrixInverseCellOptions,
} from "./matrixInverse";
import { canPlotPca, defaultPcaOptions, sanitizePcaOptions, type PcaCellOptions } from "./pca";
import {
  canPlotLogit,
  defaultLogitOptions,
  sanitizeLogitOptions,
  type LogitCellOptions,
} from "./logit";
import {
  defaultRegressionOptions,
  sanitizeRegressionOptions,
  type RegressionCellOptions,
} from "./regression";
import {
  defaultPcaSandboxOptions,
  sanitizePcaSandboxOptions,
  type PcaSandboxCellOptions,
} from "./pcaSandbox";
import {
  defaultLogitSandboxOptions,
  sanitizeLogitSandboxOptions,
  type LogitSandboxCellOptions,
} from "./logitSandbox";

/** Ids of every tool an analysis cell can carry; widens per tool phase. */
export type ToolId =
  | "scatter3d"
  | "moderation3d"
  | "pca"
  | "logit"
  | "regression"
  | "pcaSandbox"
  | "logitSandbox"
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
  | PcaSandboxCellOptions
  | LogitSandboxCellOptions
  | TTestCellOptions
  | SamplingCellOptions
  | SampleCiCellOptions
  | MatrixInverseCellOptions;

/** Gallery family of a tool (PLAN-003 Q7); orders the gallery, not the chooser. */
export type ToolGroup = "simulations" | "sandboxes" | "data";

/**
 * One entry of the tool registry (PLAN-001 Phase 4): everything the chooser,
 * the cell dispatcher, and the persistence layer need to know about a tool
 * without importing its module directly.
 */
export interface ToolDefinition {
  readonly id: ToolId;
  /** Chooser and card-header label. */
  readonly label: string;
  /** Gallery family (PLAN-003 Q7). */
  readonly group: ToolGroup;
  /** One-line gallery description (PLAN-003 Q7). */
  readonly blurb: string;
  /** False for the concept simulations (Phase 6), which take no dataset. */
  readonly needsDataset: boolean;
  /** Why a dataset cannot back this tool; shown on disabled chooser rows. */
  readonly datasetHint: string;
  /** Whether this dataset's frame can back the tool. */
  canUse(frame: DataFrame): boolean;
  /** The options a fresh cell starts from; no frame for a dataset-free tool. */
  defaultOptions(frame: DataFrame | undefined): AnalysisOptions;
  /** Repairs saved options against the dataset the cell now faces. */
  sanitize(frame: DataFrame | undefined, saved: AnalysisOptions): AnalysisOptions;
}

const scatter3d: ToolDefinition = {
  id: "scatter3d",
  label: "3D scatter",
  group: "data",
  blurb: "See three numeric columns as one rotatable cloud of points.",
  needsDataset: true,
  datasetHint: "needs 3 numeric columns",
  canUse: canPlotScatter3d,
  defaultOptions: defaultScatter3dOptions,
  sanitize: sanitizeScatter3dOptions,
};

const moderation3d: ToolDefinition = {
  id: "moderation3d",
  label: "Moderation surface",
  group: "data",
  blurb: "Fit y ~ x × z and see the interaction as a tilted surface.",
  needsDataset: true,
  datasetHint: "needs 3 numeric columns",
  canUse: canPlotModeration3d,
  // Data tools are only ever called with a real frame (needsDataset gates
  // the chooser and the cell view), hence the assertion.
  defaultOptions: (frame) => defaultModeration3dOptions(frame as DataFrame),
  sanitize: (frame, saved) =>
    sanitizeModeration3dOptions(
      frame as DataFrame,
      saved as Partial<Moderation3dOptions>,
    ),
};

const pca: ToolDefinition = {
  id: "pca",
  label: "PCA",
  group: "data",
  blurb: "Find the directions that carry the most variance in your columns.",
  needsDataset: true,
  datasetHint: "needs 2 numeric columns",
  canUse: canPlotPca,
  defaultOptions: (frame) => defaultPcaOptions(frame as DataFrame),
  sanitize: (frame, saved) =>
    sanitizePcaOptions(frame as DataFrame, saved as Partial<PcaCellOptions>),
};

const logit: ToolDefinition = {
  id: "logit",
  label: "Logistic regression",
  group: "data",
  blurb: "Fit an S-curve from a numeric predictor to a 0/1 outcome.",
  needsDataset: true,
  datasetHint: "needs a 0/1 column and a numeric predictor",
  canUse: canPlotLogit,
  defaultOptions: (frame) => defaultLogitOptions(frame as DataFrame),
  sanitize: (frame, saved) =>
    sanitizeLogitOptions(frame as DataFrame, saved as Partial<LogitCellOptions>),
};

/** Shared shape of the dataset-free tools: simulations and sandboxes. */
function datasetFree(
  id: ToolId,
  label: string,
  group: ToolGroup,
  blurb: string,
  defaults: () => AnalysisOptions,
  sanitize: (saved: AnalysisOptions) => AnalysisOptions,
): ToolDefinition {
  return {
    id,
    label,
    group,
    blurb,
    needsDataset: false,
    datasetHint: "",
    canUse: () => true,
    defaultOptions: defaults,
    sanitize: (_frame, saved) => sanitize(saved),
  };
}

const tTest = datasetFree(
  "tTest",
  "t-test power",
  "simulations",
  "See how effect size, alpha, and n move statistical power.",
  defaultTTestOptions,
  (saved) => sanitizeTTestOptions(saved as Partial<TTestCellOptions>),
);
const sampling = datasetFree(
  "sampling",
  "Sampling distribution",
  "simulations",
  "Draw repeated samples and watch their means pile up.",
  defaultSamplingOptions,
  (saved) => sanitizeSamplingOptions(saved as Partial<SamplingCellOptions>),
);
const sampleCi = datasetFree(
  "sampleCi",
  "CI coverage",
  "simulations",
  "Draw repeated intervals and count how many catch the mean.",
  () => defaultSampleCiOptions(),
  (saved) => sanitizeSampleCiOptions(saved as Partial<SampleCiCellOptions>),
);
const matrixInverse = datasetFree(
  "matrixInverse",
  "Matrix inverse",
  "simulations",
  "See a matrix and its inverse as paired geometry.",
  defaultMatrixInverseOptions,
  (saved) => sanitizeMatrixInverseOptions(saved as Partial<MatrixInverseCellOptions>),
);

// The sandboxes are dataset-free like the simulations, but sit with their 2D
// data kin in the chooser: they teach the same models the data tools fit.
const regression = datasetFree(
  "regression",
  "Regression sandbox",
  "sandboxes",
  "Click to place points and watch the fit line follow.",
  defaultRegressionOptions,
  (saved) => sanitizeRegressionOptions(saved as Partial<RegressionCellOptions>),
);
const pcaSandbox = datasetFree(
  "pcaSandbox",
  "PCA sandbox",
  "sandboxes",
  "Place points, then rotate the axes onto the variance.",
  defaultPcaSandboxOptions,
  (saved) => sanitizePcaSandboxOptions(saved as Partial<PcaSandboxCellOptions>),
);
const logitSandbox = datasetFree(
  "logitSandbox",
  "Logit sandbox",
  "sandboxes",
  "Place 0s and 1s and see the curve bend.",
  defaultLogitSandboxOptions,
  (saved) => sanitizeLogitSandboxOptions(saved as Partial<LogitSandboxCellOptions>),
);

/** Every registered tool, in chooser order: data tools, then simulations. */
export const toolList: readonly ToolDefinition[] = [
  scatter3d,
  moderation3d,
  pca,
  logit,
  regression,
  pcaSandbox,
  logitSandbox,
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
 * The gallery's presentation order (PLAN-003 Q7): the zero-data families
 * greet a visitor who owns nothing yet. The chooser keeps toolList's order.
 */
export const galleryGroups: readonly GalleryGroup[] = [
  {
    id: "simulations",
    name: "Simulations",
    caption: "explore a concept with sliders — no data needed",
    tools: [tTest, sampling, sampleCi, matrixInverse],
  },
  {
    id: "sandboxes",
    name: "Sandboxes",
    caption: "create your own data — click to place points",
    tools: [regression, pcaSandbox, logitSandbox],
  },
  {
    id: "data",
    name: "With your data",
    caption: "upload a CSV, or start from a bundled demo",
    tools: [scatter3d, moderation3d, pca, logit],
  },
];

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
