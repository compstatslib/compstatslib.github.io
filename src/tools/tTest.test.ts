import { expect, test } from "bun:test";
import { defaultTTestOptions, sanitizeTTestOptions } from "./tTest";

test("defaults are the library's own", () => {
  expect(defaultTTestOptions()).toEqual({ diff: 0.5, sd: 4, n: 100, alpha: 0.05 });
});

test("sanitize keeps values inside the gadget's slider ranges", () => {
  const saved = { diff: 1.2, sd: 2.5, n: 30, alpha: 0.01, errorMatrix: true };
  expect(sanitizeTTestOptions(saved)).toEqual(saved);
});

test("sanitize clamps to the slider ranges and rounds n", () => {
  expect(
    sanitizeTTestOptions({ diff: 9, sd: 0, n: 2.6, alpha: 0.5 }),
  ).toEqual({ diff: 4, sd: 1, n: 3, alpha: 0.1 });
});

test("sanitize replaces missing or non-finite fields with defaults", () => {
  expect(sanitizeTTestOptions({ diff: NaN })).toEqual(defaultTTestOptions());
});

test("sanitize drops a non-boolean errorMatrix", () => {
  expect(
    sanitizeTTestOptions({ errorMatrix: "yes" as unknown as boolean }),
  ).toEqual(defaultTTestOptions());
});
