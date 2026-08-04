import { expect, test } from "bun:test";
import type { Scatter3dSpecOptions } from "@compstats/core/3d";
import { createScatter3dCard } from "./scatter3dCard";

const frame = {
  y: [1, 2],
  x: [3, 4],
  z: [5, 6],
  w: [7, 8],
  group: ["a", "b"],
};

function recorder(): { calls: Scatter3dSpecOptions[]; persist: (o: Scatter3dSpecOptions) => void } {
  const calls: Scatter3dSpecOptions[] = [];
  return { calls, persist: (options) => calls.push(options) };
}

test("initializes to the saved options repaired against the frame, without persisting", () => {
  const { calls, persist } = recorder();
  const card = createScatter3dCard(frame, { x: "w", y: "gone", z: "z", size: 7 }, persist);

  expect(card.options.value).toEqual({ x: "w", y: "x", z: "z", size: 7 });
  expect(card.canPlot.value).toBe(true);
  expect(card.choices.value.axes).toEqual(["y", "x", "z", "w"]);
  expect(calls).toHaveLength(0);
});

test("set merges a patch, updates options, and persists the full spec", async () => {
  const { calls, persist } = recorder();
  const card = createScatter3dCard(frame, { x: "y", y: "x", z: "z" }, persist);

  await card.set({ color: "group", opacity: 0.4 });
  expect(card.options.value).toEqual({ x: "y", y: "x", z: "z", color: "group", opacity: 0.4 });
  expect(calls).toEqual([{ x: "y", y: "x", z: "z", color: "group", opacity: 0.4 }]);
});

test("set with an undefined color clears it", async () => {
  const { calls, persist } = recorder();
  const card = createScatter3dCard(frame, { x: "y", y: "x", z: "z", color: "group" }, persist);

  await card.set({ color: undefined });
  expect(card.options.value).toEqual({ x: "y", y: "x", z: "z" });
  expect(calls).toEqual([{ x: "y", y: "x", z: "z" }]);
});

test("setFrame repairs options that the new frame invalidates, and persists once", async () => {
  const { calls, persist } = recorder();
  const card = createScatter3dCard(frame, { x: "w", y: "x", z: "z", color: "group" }, persist);

  const smaller = { a: [1], b: [2], c: [3] };
  await card.setFrame(smaller);
  expect(card.options.value).toEqual({ x: "a", y: "b", z: "c" });
  expect(card.choices.value.axes).toEqual(["a", "b", "c"]);
  expect(calls).toEqual([{ x: "a", y: "b", z: "c" }]);
});

test("setFrame leaves still-valid options alone and does not persist", async () => {
  const { calls, persist } = recorder();
  const card = createScatter3dCard(frame, { x: "y", y: "x", z: "z" }, persist);

  await card.setFrame({ ...frame, extra: [9, 10] });
  expect(card.options.value).toEqual({ x: "y", y: "x", z: "z" });
  expect(card.choices.value.axes).toEqual(["y", "x", "z", "w", "extra"]);
  expect(calls).toHaveLength(0);
});

test("a frame without three numeric columns reports canPlot false", () => {
  const { persist } = recorder();
  const card = createScatter3dCard({ x: [1], label: ["a"] }, {}, persist);
  expect(card.canPlot.value).toBe(false);
});
