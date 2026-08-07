import { expect, test } from "bun:test";
import type { DataFrame } from "@compstats/core";
import { createDualCard } from "./dualCard";
import { canPlotPca, sanitizePcaOptions, type PcaCellOptions } from "./pca";

const frame: DataFrame = {
  a: [1, 2],
  b: [3, 4],
  c: [5, 6],
  group: ["x", "y"],
};

function pcaCard(
  start: DataFrame | undefined,
  saved: Partial<PcaCellOptions>,
  persist: (options: PcaCellOptions) => void,
) {
  return createDualCard(sanitizePcaOptions, canPlotPca, start, saved, persist);
}

function recorder(): {
  calls: PcaCellOptions[];
  persist: (options: PcaCellOptions) => void;
} {
  const calls: PcaCellOptions[] = [];
  return { calls, persist: (options) => calls.push(options) };
}

test("initializes to the saved options repaired against the frame, without persisting", () => {
  const { calls, persist } = recorder();
  const card = pcaCard(frame, { source: "data", points: [], x: "c", y: "gone" }, persist);

  expect(card.options.value).toEqual({ source: "data", points: [], x: "c", y: "a" });
  expect(card.canPlotData.value).toBe(true);
  expect(calls).toHaveLength(0);
});

test("works without a frame: the sketch side needs none", () => {
  const { calls, persist } = recorder();
  const card = pcaCard(undefined, { source: "sketch", points: [{ x: 1, y: 2 }] }, persist);

  expect(card.options.value).toEqual({ source: "sketch", points: [{ x: 1, y: 2 }] });
  expect(card.canPlotData.value).toBe(false);
  expect(calls).toHaveLength(0);
});

test("set merges a patch, sanitizes, and persists the result", async () => {
  const { calls, persist } = recorder();
  const card = pcaCard(frame, { source: "data", points: [], x: "a", y: "b" }, persist);

  await card.set({ meancenter: false });
  expect(card.options.value).toEqual({
    source: "data",
    points: [],
    x: "a",
    y: "b",
    meancenter: false,
  });
  expect(calls).toEqual([
    { source: "data", points: [], x: "a", y: "b", meancenter: false },
  ]);
});

test("setFrame repairs options the new frame invalidates, and persists once", async () => {
  const { calls, persist } = recorder();
  const card = pcaCard(frame, { source: "data", points: [], x: "c", y: "b" }, persist);

  await card.setFrame({ p: [1], q: [2] });
  expect(card.options.value).toEqual({ source: "data", points: [], x: "p", y: "q" });
  expect(calls).toEqual([{ source: "data", points: [], x: "p", y: "q" }]);
});

test("setFrame leaves still-valid options alone and does not persist", async () => {
  const { calls, persist } = recorder();
  const card = pcaCard(frame, { source: "data", points: [], x: "a", y: "b" }, persist);

  await card.setFrame({ ...frame, extra: [9, 9] });
  expect(card.options.value).toEqual({ source: "data", points: [], x: "a", y: "b" });
  expect(calls).toHaveLength(0);
});

test("setFrame to undefined keeps the options and turns the data side off", async () => {
  const { calls, persist } = recorder();
  const card = pcaCard(frame, { source: "data", points: [], x: "a", y: "b" }, persist);

  await card.setFrame(undefined);
  expect(card.options.value).toEqual({ source: "data", points: [], x: "a", y: "b" });
  expect(card.canPlotData.value).toBe(false);
  expect(calls).toHaveLength(0);
});

test("canPlotData follows the frame across setFrame", async () => {
  const { persist } = recorder();
  const card = pcaCard(frame, {}, persist);
  expect(card.canPlotData.value).toBe(true);

  await card.setFrame({ lone: [1], group: ["x"] });
  expect(card.canPlotData.value).toBe(false);
});
