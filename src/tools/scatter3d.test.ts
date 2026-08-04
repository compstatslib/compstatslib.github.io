import { expect, test } from "bun:test";
import {
  canPlotScatter3d,
  defaultScatter3dOptions,
  scatter3dColumnChoices,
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
