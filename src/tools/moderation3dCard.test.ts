import { expect, test } from "bun:test";
import type { Moderation3dOptions } from "./moderation3d";
import { createModeration3dCard } from "./moderation3dCard";

const frame = {
  y: [1, 2],
  x: [3, 4],
  z: [5, 6],
  w: [7, 8],
  group: ["a", "b"],
};

function recorder(): {
  calls: Moderation3dOptions[];
  persist: (o: Moderation3dOptions) => void;
} {
  const calls: Moderation3dOptions[] = [];
  return { calls, persist: (options) => calls.push(options) };
}

test("initializes to the saved options repaired against the frame, without persisting", () => {
  const { calls, persist } = recorder();
  const card = createModeration3dCard(
    frame,
    { outcome: "w", iv: "gone", mod: "z", zRot: 90 },
    persist,
  );

  expect(card.options.value).toEqual({ outcome: "w", iv: "y", mod: "z", zRot: 90 });
  expect(card.canPlot.value).toBe(true);
  expect(card.columns.value).toEqual(["y", "x", "z", "w"]);
  expect(calls).toHaveLength(0);
});

test("set merges a patch, updates options, and persists the result", async () => {
  const { calls, persist } = recorder();
  const card = createModeration3dCard(frame, { outcome: "y", iv: "x", mod: "z" }, persist);

  await card.set({ interaction: false, xRot: -45 });
  expect(card.options.value).toEqual({
    outcome: "y",
    iv: "x",
    mod: "z",
    interaction: false,
    xRot: -45,
  });
  expect(calls).toEqual([card.options.value]);
});

test("set repairs a role collision before persisting", async () => {
  const { calls, persist } = recorder();
  const card = createModeration3dCard(frame, { outcome: "y", iv: "x", mod: "z" }, persist);

  await card.set({ iv: "z" });
  expect(card.options.value).toEqual({ outcome: "y", iv: "z", mod: "x" });
  expect(calls).toEqual([{ outcome: "y", iv: "z", mod: "x" }]);
});

test("setFrame repairs options the new frame invalidates, and persists once", async () => {
  const { calls, persist } = recorder();
  const card = createModeration3dCard(frame, { outcome: "w", iv: "x", mod: "z" }, persist);

  const smaller = { a: [1], b: [2], c: [3] };
  await card.setFrame(smaller);
  expect(card.options.value).toEqual({ outcome: "a", iv: "b", mod: "c" });
  expect(card.columns.value).toEqual(["a", "b", "c"]);
  expect(calls).toEqual([{ outcome: "a", iv: "b", mod: "c" }]);
});

test("setFrame leaves still-valid options alone and does not persist", async () => {
  const { calls, persist } = recorder();
  const card = createModeration3dCard(frame, { outcome: "y", iv: "x", mod: "z" }, persist);

  await card.setFrame({ ...frame, extra: [9, 10] });
  expect(card.options.value).toEqual({ outcome: "y", iv: "x", mod: "z" });
  expect(card.columns.value).toEqual(["y", "x", "z", "w", "extra"]);
  expect(calls).toHaveLength(0);
});

test("a frame without three numeric columns reports canPlot false", () => {
  const { persist } = recorder();
  const card = createModeration3dCard({ x: [1], label: ["a"] }, {}, persist);
  expect(card.canPlot.value).toBe(false);
});
