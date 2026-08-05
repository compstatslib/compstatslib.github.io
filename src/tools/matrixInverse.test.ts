import { expect, test } from "bun:test";
import {
  defaultMatrixInverseOptions,
  sanitizeMatrixInverseOptions,
} from "./matrixInverse";

test("defaults are the library's own starting matrix", () => {
  expect(defaultMatrixInverseOptions()).toEqual({ x1: 1, y1: 2, x2: 2, y2: 1 });
});

test("sanitize keeps a matrix inside the slider range", () => {
  const saved = { x1: -1.5, y1: 0.4, x2: 2, y2: -2 };
  expect(sanitizeMatrixInverseOptions(saved)).toEqual(saved);
});

test("sanitize clamps runaway entries to the slider range", () => {
  expect(sanitizeMatrixInverseOptions({ x1: 5, y1: -9, x2: 1, y2: 1 })).toEqual({
    x1: 2,
    y1: -2,
    x2: 1,
    y2: 1,
  });
});

test("sanitize replaces missing or non-finite entries with defaults", () => {
  expect(sanitizeMatrixInverseOptions({ x1: NaN })).toEqual(
    defaultMatrixInverseOptions(),
  );
});
