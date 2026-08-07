import { expect, test } from "bun:test";
import { formatRoute, parseRoute } from "./routes";

test("the three routes format as the decided hashes", () => {
  expect(formatRoute({ view: "gallery" })).toBe("#/tools");
  expect(formatRoute({ view: "tool", tool: "tTest" })).toBe("#/tools/tTest");
  expect(formatRoute({ view: "notebook" })).toBe("#/notebook");
});

test("parseRoute reads the three routes back", () => {
  expect(parseRoute("#/tools")).toEqual({ view: "gallery" });
  expect(parseRoute("#/tools/moderation3d")).toEqual({
    view: "tool",
    tool: "moderation3d",
  });
  expect(parseRoute("#/notebook")).toEqual({ view: "notebook" });
});

test("parseRoute accepts every registered tool id", () => {
  expect(parseRoute("#/tools/matrixInverse")).toEqual({
    view: "tool",
    tool: "matrixInverse",
  });
  expect(parseRoute("#/tools/scatter3d")).toEqual({
    view: "tool",
    tool: "scatter3d",
  });
});

test("unknown hashes and unknown tool ids land on the gallery", () => {
  expect(parseRoute("")).toEqual({ view: "gallery" });
  expect(parseRoute("#")).toEqual({ view: "gallery" });
  expect(parseRoute("#/")).toEqual({ view: "gallery" });
  expect(parseRoute("#/nowhere")).toEqual({ view: "gallery" });
  expect(parseRoute("#/tools/no-such-tool")).toEqual({ view: "gallery" });
  expect(parseRoute("#/tools/moderation3d/extra")).toEqual({ view: "gallery" });
});

test("formatRoute and parseRoute round-trip", () => {
  for (const route of [
    { view: "gallery" } as const,
    { view: "notebook" } as const,
    { view: "tool", tool: "regression" } as const,
  ]) {
    expect(parseRoute(formatRoute(route))).toEqual(route);
  }
});

test("a retired tool id deep-links to the tool that absorbed it", () => {
  expect(parseRoute("#/tools/pcaSandbox")).toEqual({ view: "tool", tool: "pca" });
  expect(parseRoute("#/tools/logitSandbox")).toEqual({
    view: "tool",
    tool: "logit",
  });
});
