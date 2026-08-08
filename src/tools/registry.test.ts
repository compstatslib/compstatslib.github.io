import { expect, test } from "bun:test";
import type { DataFrame } from "@compstats/core";
import {
  galleryGroups,
  getTool,
  normalizeToolId,
  resolveToolId,
  toolList,
} from "./registry";

const frame: DataFrame = {
  a: [1, 2, 3],
  b: [4, 5, 6],
  c: [7, 8, 9],
  group: ["x", "y", "x"],
};

test("scatter3d is registered with a label and needs a dataset", () => {
  const tool = getTool("scatter3d");
  expect(tool.id).toBe("scatter3d");
  expect(tool.label).toBe("3D scatter");
  expect(tool.needsDataset).toBe(true);
});

test("toolList lists the nine merged tools for the chooser", () => {
  expect(toolList.map((tool) => tool.id)).toEqual([
    "scatter3d",
    "moderation3d",
    "pca",
    "logit",
    "regression",
    "tTest",
    "sampling",
    "sampleCi",
    "matrixInverse",
  ]);
});

test("pca is a merged 2D model and delegates to its helpers", () => {
  const tool = getTool("pca");
  expect(tool.label).toBe("PCA");
  expect(tool.needsDataset).toBe(false);
  expect(tool.group).toBe("models2d");
  expect(tool.datasetHint).toBe("needs 2 numeric columns");
  expect(tool.canUse(frame)).toBe(true);
  expect(tool.canUse({ a: [1], group: ["x"] })).toBe(false);
  // Q18: every fresh 2D cell is an empty sketch — the frame changes nothing.
  expect(tool.defaultOptions(undefined)).toEqual({ points: [] });
  expect(tool.defaultOptions(frame)).toEqual({ points: [] });
  expect(
    tool.sanitize(frame, {
      points: [{ x: 1, y: 2 }],
      origin: { dataset: "d", x: "a", y: "b", edited: 1 },
    } as never),
  ).toEqual({
    points: [{ x: 1, y: 2 }],
    origin: { dataset: "d", x: "a", y: "b", edited: 1 },
  });
});

test("logit is a merged 2D model and delegates to its helpers", () => {
  const withBinary: DataFrame = { ...frame, am: [0, 1, 1] };
  const tool = getTool("logit");
  expect(tool.label).toBe("Logistic regression");
  expect(tool.needsDataset).toBe(false);
  expect(tool.group).toBe("models2d");
  expect(tool.datasetHint).toBe("needs a binary outcome and a continuous predictor");
  expect(tool.canUse(withBinary)).toBe(true);
  // No column of only 0s and 1s: nothing can be the outcome.
  expect(tool.canUse(frame)).toBe(false);
  expect(tool.defaultOptions(withBinary)).toEqual({ points: [] });
  // The 0/1 filter holds through the registry adapter.
  expect(
    tool.sanitize(withBinary, {
      points: [
        { x: 1, y: 0 },
        { x: 2, y: 0.4 },
      ],
    } as never),
  ).toEqual({ points: [{ x: 1, y: 0 }] });
});

test("regression is a merged 2D model with a sketch default", () => {
  const tool = getTool("regression");
  expect(tool.label).toBe("Regression");
  expect(tool.needsDataset).toBe(false);
  expect(tool.group).toBe("models2d");
  expect(tool.datasetHint).toBe("needs 2 numeric columns");
  expect(tool.canUse(frame)).toBe(true);
  expect(tool.canUse({ a: [1], group: ["x"] })).toBe(false);
  expect(tool.defaultOptions(undefined)).toEqual({ points: [] });
  expect(
    tool.sanitize(undefined, {
      points: [{ x: 1, y: 2 }],
      regression: false,
    } as never),
  ).toEqual({ points: [{ x: 1, y: 2 }], regression: false });
});

test("the simulations need no dataset and work without a frame", () => {
  for (const id of ["tTest", "sampling", "sampleCi", "matrixInverse"] as const) {
    const tool = getTool(id);
    expect(tool.needsDataset).toBe(false);
    expect(tool.canUse(frame)).toBe(true);
    // Captured once: sampleCi defaults draw a fresh random seed per call.
    const defaults = tool.defaultOptions(undefined);
    expect(defaults).toBeTruthy();
    expect(tool.sanitize(undefined, defaults)).toEqual(
      defaults as Record<string, unknown>,
    );
    expect(normalizeToolId(id)).toBe(id);
  }
});

test("simulation labels read as the chooser should show them", () => {
  expect(getTool("tTest").label).toBe("t-test power");
  expect(getTool("sampling").label).toBe("Sampling distribution");
  expect(getTool("sampleCi").label).toBe("CI coverage");
  expect(getTool("matrixInverse").label).toBe("Matrix inverse");
});

test("moderation3d is registered and delegates to its helpers", () => {
  const tool = getTool("moderation3d");
  expect(tool.label).toBe("Moderation surface");
  expect(tool.needsDataset).toBe(true);
  expect(tool.datasetHint).toBe("needs 3 numeric columns");
  expect(tool.canUse(frame)).toBe(true);
  expect(tool.canUse({ a: [1], group: ["x"] })).toBe(false);
  expect(tool.defaultOptions(frame)).toEqual({ outcome: "a", iv: "b", mod: "c" });
  expect(tool.sanitize(frame, { outcome: "c", iv: "gone", mod: "c" })).toEqual({
    outcome: "c",
    iv: "a",
    mod: "b",
  });
});

test("the 3D tools name the demo that seeds their first open", () => {
  expect(getTool("scatter3d").defaultDemo).toBe("moderation");
  expect(getTool("moderation3d").defaultDemo).toBe("moderation");
  expect(getTool("pca").defaultDemo).toBeUndefined();
});

test("scatter3d canUse requires three numeric columns", () => {
  const tool = getTool("scatter3d");
  expect(tool.canUse(frame)).toBe(true);
  expect(tool.canUse({ a: [1], group: ["x"] })).toBe(false);
  expect(tool.datasetHint).toBe("needs 3 numeric columns");
});

test("scatter3d defaultOptions picks the first three numeric columns", () => {
  expect(getTool("scatter3d").defaultOptions(frame)).toEqual({
    x: "a",
    y: "b",
    z: "c",
  });
});

test("scatter3d sanitize repairs saved options against the frame", () => {
  const repaired = getTool("scatter3d").sanitize(frame, {
    x: "gone",
    y: "b",
    z: "c",
    color: "group",
  });
  expect(repaired).toEqual({ x: "a", y: "b", z: "c", color: "group" });
});

test("resolveToolId knows live ids, retired ids, and nothing else", () => {
  expect(resolveToolId("pca")).toBe("pca");
  expect(resolveToolId("pcaSandbox")).toBe("pca");
  expect(resolveToolId("logitSandbox")).toBe("logit");
  expect(resolveToolId("no-such-tool")).toBeUndefined();
  expect(resolveToolId(undefined)).toBeUndefined();
});

test("normalizeToolId maps retired ids to their merged tool", () => {
  expect(normalizeToolId("pcaSandbox")).toBe("pca");
  expect(normalizeToolId("logitSandbox")).toBe("logit");
});

test("normalizeToolId maps missing or unknown ids to scatter3d", () => {
  expect(normalizeToolId(undefined)).toBe("scatter3d");
  expect(normalizeToolId("no-such-tool")).toBe("scatter3d");
  expect(normalizeToolId("scatter3d")).toBe("scatter3d");
});

test("every tool carries a group and a one-line blurb for the gallery", () => {
  for (const tool of toolList) {
    expect(["simulations", "models2d", "models3d"]).toContain(tool.group);
    expect(tool.blurb.length).toBeGreaterThan(0);
  }
});

test("gallery groups run simulations, then 2D models, then 3D models", () => {
  expect(galleryGroups.map((group) => group.id)).toEqual([
    "simulations",
    "models2d",
    "models3d",
  ]);
  expect(galleryGroups.map((group) => group.tools.map((tool) => tool.id))).toEqual([
    ["tTest", "sampling", "sampleCi", "matrixInverse"],
    ["regression", "pca", "logit"],
    ["scatter3d", "moderation3d"],
  ]);
});

test("gallery groups carry their captions and cover every tool once", () => {
  for (const group of galleryGroups) {
    expect(group.name.length).toBeGreaterThan(0);
    expect(group.caption.length).toBeGreaterThan(0);
    for (const tool of group.tools) expect(tool.group).toBe(group.id);
  }
  const covered = galleryGroups.flatMap((group) => group.tools.map((t) => t.id));
  expect([...covered].sort()).toEqual(toolList.map((t) => t.id).sort());
});

test("the chooser order of toolList is unchanged by the gallery grouping", () => {
  expect(toolList[0]!.id).toBe("scatter3d");
  expect(toolList.length).toBe(9);
});
