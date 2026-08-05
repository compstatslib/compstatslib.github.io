import { expect, test } from "bun:test";
import { createSimCard } from "./simCard";

interface Options {
  a: number;
  b: number;
}
const sanitize = (saved: Partial<Options>): Options => ({
  a: Math.min(saved.a ?? 1, 10),
  b: saved.b ?? 2,
});

test("initializes to the saved options repaired, without persisting", () => {
  const calls: Options[] = [];
  const card = createSimCard(sanitize, { a: 99 }, (options) => {
    calls.push(options);
  });

  expect(card.options.value).toEqual({ a: 10, b: 2 });
  expect(calls).toHaveLength(0);
});

test("set merges a patch, sanitizes, and persists the result", async () => {
  const calls: Options[] = [];
  const card = createSimCard(sanitize, { a: 3, b: 4 }, (options) => {
    calls.push(options);
  });

  await card.set({ a: 50 });
  expect(card.options.value).toEqual({ a: 10, b: 4 });
  expect(calls).toEqual([{ a: 10, b: 4 }]);
});
