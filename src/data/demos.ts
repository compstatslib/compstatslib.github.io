import { moderationData, pcaDegenerate } from "@compstats/core";
import type { DataFrame } from "@compstats/core";
import type { ColumnType } from "./importCsv";

export interface DemoDataset {
  readonly key: string;
  readonly name: string;
  readonly description: string;
  readonly frame: DataFrame;
  readonly types: Record<string, ColumnType>;
}

/** The library's bundled tables, shaped as app datasets a user can pick. */
export function demoDatasets(): DemoDataset[] {
  return [
    {
      key: "moderation",
      name: "Moderation demo",
      description: "200 simulated rows (y, x, z, w) with an interaction between x and z.",
      frame: moderationData,
      types: { y: "numeric", x: "numeric", z: "numeric", w: "numeric" },
    },
    {
      key: "pca-degenerate",
      name: "PCA degenerate demo",
      description: "16 points whose two principal components carry almost equal variance.",
      frame: {
        x: pcaDegenerate.map((point) => point.x),
        y: pcaDegenerate.map((point) => point.y),
      },
      types: { x: "numeric", y: "numeric" },
    },
  ];
}
