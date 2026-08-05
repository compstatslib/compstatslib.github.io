import { expect, test } from "bun:test";
import {
  canPlotModeration3d,
  defaultModeration3dOptions,
  missingRowsNote,
  moderation3dColumns,
  sanitizeModeration3dOptions,
} from "./moderation3d";

// Mirrors the bundled moderationData column order: outcome first, then the
// two predictors, then noise, plus a categorical column no role may take.
const frame = {
  y: [1, 2, 3],
  x: [4, 5, 6],
  z: [7, 8, 9],
  w: [10, 11, 12],
  group: ["a", "b", "a"],
};

test("moderation3dColumns offers the numeric columns for every role", () => {
  expect(moderation3dColumns(frame)).toEqual(["y", "x", "z", "w"]);
});

test("canPlotModeration3d needs three numeric columns", () => {
  expect(canPlotModeration3d(frame)).toBe(true);
  expect(canPlotModeration3d({ y: [1], x: [2], group: ["a"] })).toBe(false);
});

test("sanitize keeps a saved mapping the frame still supports", () => {
  const saved = { outcome: "w", iv: "z", mod: "x" };
  expect(sanitizeModeration3dOptions(frame, saved)).toEqual(saved);
});

test("sanitize replaces roles the frame cannot back", () => {
  // "gone" is absent and "group" is categorical; each falls back to the
  // first default column not already taken by another role.
  expect(
    sanitizeModeration3dOptions(frame, { outcome: "gone", iv: "x", mod: "group" }),
  ).toEqual({ outcome: "y", iv: "x", mod: "z" });
});

test("sanitize breaks up duplicate roles, keeping the first claim", () => {
  // moderationSurface throws when iv === mod, and a duplicated outcome fits
  // nonsense; later claims on a taken column move to free default columns.
  expect(
    sanitizeModeration3dOptions(frame, { outcome: "x", iv: "x", mod: "x" }),
  ).toEqual({ outcome: "x", iv: "y", mod: "z" });
});

test("sanitize fills missing roles with the defaults", () => {
  expect(sanitizeModeration3dOptions(frame, {})).toEqual({
    outcome: "y",
    iv: "x",
    mod: "z",
  });
});

test("sanitize passes the interaction flag and finite rotations through", () => {
  const saved = { outcome: "y", iv: "x", mod: "z", interaction: false, zRot: 90, xRot: -45 };
  expect(sanitizeModeration3dOptions(frame, saved)).toEqual(saved);
});

test("sanitize drops rotations that are not finite numbers", () => {
  // cameraFromRotations throws a RangeError on a non-finite angle; a broken
  // saved value must not wedge the card, so the library default returns.
  expect(
    sanitizeModeration3dOptions(frame, { outcome: "y", iv: "x", mod: "z", zRot: NaN, xRot: -70 }),
  ).toEqual({ outcome: "y", iv: "x", mod: "z", xRot: -70 });
});

// The library pads `fitted` with NaN where a row was dropped for missing
// values (R's na.omit). The app derives its reporting from that padding, so
// it never re-implements which rows enter a fit.
test("missingRowsNote is silent when every row was fitted", () => {
  expect(missingRowsNote([1.5, 2.5, 3.5])).toBeNull();
});

test("missingRowsNote reports one dropped row", () => {
  expect(missingRowsNote([1.5, NaN, 3.5])).toBe(
    "Fitted on 2 of 3 rows (1 row dropped for missing values).",
  );
});

test("missingRowsNote reports several dropped rows", () => {
  expect(missingRowsNote([NaN, 2.5, NaN, 4.5])).toBe(
    "Fitted on 2 of 4 rows (2 rows dropped for missing values).",
  );
});

test("defaults map the first three numeric columns to outcome, iv, mod", () => {
  // On the bundled moderationData this yields R's own y ~ x * z.
  expect(defaultModeration3dOptions(frame)).toEqual({
    outcome: "y",
    iv: "x",
    mod: "z",
  });
});
