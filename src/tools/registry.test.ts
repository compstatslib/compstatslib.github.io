import { expect, test } from "bun:test";
import type { DataFrame } from "@compstats/core";
import { getTool, normalizeToolId, toolList } from "./registry";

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

test("toolList lists every registered tool for the chooser", () => {
  expect(toolList.map((tool) => tool.id)).toEqual(["scatter3d"]);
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

test("normalizeToolId maps missing or unknown ids to scatter3d", () => {
  expect(normalizeToolId(undefined)).toBe("scatter3d");
  expect(normalizeToolId("no-such-tool")).toBe("scatter3d");
  expect(normalizeToolId("scatter3d")).toBe("scatter3d");
});
