import { expect, test } from "bun:test";
import type { DataFrame } from "@compstats/core";
import { createDataCard } from "./dataCard";
import { canPlotPca, sanitizePcaOptions, type PcaCellOptions } from "./pca";

const frame: DataFrame = {
  a: [1, 2],
  b: [3, 4],
  c: [5, 6],
  group: ["x", "y"],
};

function pcaCard(
  start: DataFrame,
  saved: Partial<PcaCellOptions>,
  persist: (options: PcaCellOptions) => void,
) {
  return createDataCard(sanitizePcaOptions, canPlotPca, start, saved, persist);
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
  const card = pcaCard(frame, { x: "c", y: "gone" }, persist);

  expect(card.options.value).toEqual({ x: "c", y: "a" });
  expect(card.canPlot.value).toBe(true);
  expect(calls).toHaveLength(0);
});

test("set merges a patch, sanitizes, and persists the result", async () => {
  const { calls, persist } = recorder();
  const card = pcaCard(frame, { x: "a", y: "b" }, persist);

  await card.set({ meancenter: false });
  expect(card.options.value).toEqual({ x: "a", y: "b", meancenter: false });
  expect(calls).toEqual([{ x: "a", y: "b", meancenter: false }]);
});

test("setFrame repairs options the new frame invalidates, and persists once", async () => {
  const { calls, persist } = recorder();
  const card = pcaCard(frame, { x: "c", y: "b" }, persist);

  await card.setFrame({ p: [1], q: [2] });
  expect(card.options.value).toEqual({ x: "p", y: "q" });
  expect(calls).toEqual([{ x: "p", y: "q" }]);
});

test("setFrame leaves still-valid options alone and does not persist", async () => {
  const { calls, persist } = recorder();
  const card = pcaCard(frame, { x: "a", y: "b" }, persist);

  await card.setFrame({ ...frame, extra: [9, 9] });
  expect(card.options.value).toEqual({ x: "a", y: "b" });
  expect(calls).toHaveLength(0);
});

test("canPlot follows the frame across setFrame", async () => {
  const { persist } = recorder();
  const card = pcaCard(frame, {}, persist);
  expect(card.canPlot.value).toBe(true);

  await card.setFrame({ lone: [1], group: ["x"] });
  expect(card.canPlot.value).toBe(false);
});
