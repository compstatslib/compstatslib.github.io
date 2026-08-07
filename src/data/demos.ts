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
    {
      key: "admissions",
      name: "Admissions demo",
      description: "32 applicants: an exam score and a 0/1 admission outcome.",
      // The outcomes overlap in the middle scores, so the fitted curve is a
      // real estimate and not a perfectly separated step.
      frame: {
        score: [
          48, 51, 53, 55, 57, 58, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70,
          71, 72, 73, 74, 75, 76, 78, 80, 82, 84, 86, 88, 90, 92, 95,
        ],
        admit: [
          0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1, 0,
          1, 1, 1, 1, 0, 1, 1, 1, 1,
        ],
      },
      types: { score: "numeric", admit: "numeric" },
    },
  ];
}
