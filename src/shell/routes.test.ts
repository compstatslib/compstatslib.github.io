import { expect, test } from "bun:test";
import { formatRoute, parseRoute } from "./routes";

test("the four routes format as the decided hashes", () => {
  expect(formatRoute({ view: "landing" })).toBe("#/");
  expect(formatRoute({ view: "gallery" })).toBe("#/play");
  expect(formatRoute({ view: "tool", tool: "tTest" })).toBe("#/play/tTest");
  expect(formatRoute({ view: "notebook" })).toBe("#/notebook");
});

test("parseRoute reads the four routes back", () => {
  expect(parseRoute("#/")).toEqual({ view: "landing" });
  expect(parseRoute("#/play")).toEqual({ view: "gallery" });
  expect(parseRoute("#/play/tTest")).toEqual({ view: "tool", tool: "tTest" });
  expect(parseRoute("#/play/moderation3d")).toEqual({
    view: "tool",
    tool: "moderation3d",
  });
  expect(parseRoute("#/notebook")).toEqual({ view: "notebook" });
});

test("parseRoute accepts every registered tool id", () => {
  expect(parseRoute("#/play/matrixInverse")).toEqual({
    view: "tool",
    tool: "matrixInverse",
  });
  expect(parseRoute("#/play/scatter3d")).toEqual({
    view: "tool",
    tool: "scatter3d",
  });
});

test("an empty hash is the landing", () => {
  expect(parseRoute("")).toEqual({ view: "landing" });
  expect(parseRoute("#")).toEqual({ view: "landing" });
});

test("unknown hashes and unknown tool ids land on the landing (Q4)", () => {
  expect(parseRoute("#/nowhere")).toEqual({ view: "landing" });
  expect(parseRoute("#/play/no-such-tool")).toEqual({ view: "landing" });
  expect(parseRoute("#/play/moderation3d/extra")).toEqual({ view: "landing" });
});

test("formatRoute and parseRoute round-trip", () => {
  for (const route of [
    { view: "landing" } as const,
    { view: "gallery" } as const,
    { view: "notebook" } as const,
    { view: "tool", tool: "regression" } as const,
  ]) {
    expect(parseRoute(formatRoute(route))).toEqual(route);
  }
});

test("a retired tool id deep-links to the tool that absorbed it", () => {
  expect(parseRoute("#/play/pcaSandbox")).toEqual({ view: "tool", tool: "pca" });
  expect(parseRoute("#/play/logitSandbox")).toEqual({
    view: "tool",
    tool: "logit",
  });
});
