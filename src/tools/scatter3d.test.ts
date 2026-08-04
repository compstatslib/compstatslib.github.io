import { expect, test } from "bun:test";
import {
  canPlotScatter3d,
  defaultScatter3dOptions,
  sanitizeScatter3dOptions,
  scatter3dColumnChoices,
  scatter3dViewportHeight,
} from "./scatter3d";

const frame = {
  y: [1, 2],
  x: [3, 4],
  z: [5, 6],
  w: [7, 8],
  group: ["a", "b"],
};

test("axis choices are the numeric columns; color can be any column", () => {
  const choices = scatter3dColumnChoices(frame);
  expect(choices.axes).toEqual(["y", "x", "z", "w"]);
  expect(choices.color).toEqual(["y", "x", "z", "w", "group"]);
});

test("defaults take the first three numeric columns and no color", () => {
  expect(defaultScatter3dOptions(frame)).toEqual({ x: "y", y: "x", z: "z" });
});

test("a frame with fewer than three numeric columns cannot plot", () => {
  expect(canPlotScatter3d(frame)).toBe(true);
  expect(canPlotScatter3d({ x: [1], label: ["a"] })).toBe(false);
});

test("viewport height grows with a vertical aspect stretch, never shrinks, and caps at 2x", () => {
  expect(scatter3dViewportHeight(420, undefined)).toBe(420);
  expect(scatter3dViewportHeight(420, [1, 1, 1])).toBe(420);
  expect(scatter3dViewportHeight(420, [1, 1, 2])).toBe(840);
  expect(scatter3dViewportHeight(300, [2, 1, 3])).toBe(450);
  expect(scatter3dViewportHeight(420, [2, 2, 1])).toBe(420);
  expect(scatter3dViewportHeight(420, [1, 1, 0.5])).toBe(420);
  expect(scatter3dViewportHeight(420, [0.2, 0.2, 3])).toBe(840);
});

test("sanitize keeps options whose columns all exist in the frame", () => {
  const saved = {
    x: "w",
    y: "z",
    z: "x",
    color: "group",
    size: 6,
    opacity: 0.5,
    aspect: [1, 1, 2],
  };
  expect(sanitizeScatter3dOptions(frame, saved)).toEqual(saved);
});

test("sanitize replaces axis columns the frame no longer has with defaults", () => {
  expect(sanitizeScatter3dOptions(frame, { x: "gone", y: "z", z: "group" })).toEqual({
    x: "y",
    y: "z",
    z: "z",
  });
});

test("sanitize fills absent axes with defaults and drops an unknown color", () => {
  expect(sanitizeScatter3dOptions(frame, { color: "vanished" })).toEqual({
    x: "y",
    y: "x",
    z: "z",
  });
});
