import { expect, test } from "bun:test";
import { canPlotLogit } from "../tools/logit";
import { demoDatasets } from "./demos";

test("the bundled demos arrive as column frames with numeric types", () => {
  const demos = demoDatasets();
  expect(demos.map((demo) => demo.key)).toEqual([
    "moderation",
    "pca-degenerate",
    "admissions",
  ]);

  const moderation = demos[0]!;
  expect(Object.keys(moderation.frame)).toEqual(["y", "x", "z", "w"]);
  expect(moderation.frame["y"]).toHaveLength(200);
  expect(moderation.types).toEqual({ y: "numeric", x: "numeric", z: "numeric", w: "numeric" });

  const pca = demos[1]!;
  expect(Object.keys(pca.frame)).toEqual(["x", "y"]);
  expect(pca.frame["x"]).toHaveLength(16);
  expect(pca.types).toEqual({ x: "numeric", y: "numeric" });
});

test("the admissions demo backs the logit data side", () => {
  const admissions = demoDatasets().find((demo) => demo.key === "admissions")!;
  expect(Object.keys(admissions.frame)).toEqual(["score", "admit"]);
  expect(admissions.types).toEqual({ score: "numeric", admit: "numeric" });
  expect(admissions.frame["score"]).toHaveLength(32);
  expect(canPlotLogit(admissions.frame)).toBe(true);
  // Overlapping outcomes: the fit must not be perfectly separated.
  const scores = admissions.frame["score"] as number[];
  const admits = admissions.frame["admit"] as number[];
  const admittedLow = Math.min(...scores.filter((_, i) => admits[i] === 1));
  const rejectedHigh = Math.max(...scores.filter((_, i) => admits[i] === 0));
  expect(admittedLow).toBeLessThan(rejectedHigh);
});
