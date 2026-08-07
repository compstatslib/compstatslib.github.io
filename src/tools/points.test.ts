import { describe, expect, test } from "bun:test";

import {
  migratedImportOptions,
  originLabel,
  sanitizeOrigin,
  zipColumns,
} from "./points";
import type { DataFrame } from "@compstats/core";

const FRAME: DataFrame = {
  mpg: [21, 22.8, Number.NaN, 14.3],
  hp: [110, 93, 175, 245],
  name: ["Mazda", "Datsun", "Hornet", "Duster"],
};

describe("sanitizeOrigin", () => {
  test("keeps a complete record and floors the edited count", () => {
    expect(
      sanitizeOrigin({ dataset: "Admissions demo", x: "score", y: "admit", edited: 2.9 }),
    ).toEqual({
      origin: { dataset: "Admissions demo", x: "score", y: "admit", edited: 2 },
    });
  });

  test("reads a missing or negative count as zero", () => {
    expect(sanitizeOrigin({ dataset: "d", x: "a", y: "b" })).toEqual({
      origin: { dataset: "d", x: "a", y: "b", edited: 0 },
    });
    expect(sanitizeOrigin({ dataset: "d", x: "a", y: "b", edited: -3 })).toEqual({
      origin: { dataset: "d", x: "a", y: "b", edited: 0 },
    });
  });

  test("drops a malformed record", () => {
    expect(sanitizeOrigin(undefined)).toEqual({});
    expect(sanitizeOrigin("junk")).toEqual({});
    expect(sanitizeOrigin({ dataset: "d", x: "a" })).toEqual({});
    expect(sanitizeOrigin({ dataset: 7, x: "a", y: "b" })).toEqual({});
  });
});

describe("originLabel", () => {
  test("names the dataset and the columns", () => {
    expect(
      originLabel({ dataset: "Admissions demo", x: "score", y: "admit", edited: 0 }),
    ).toBe("From Admissions demo: score × admit");
  });

  test("appends the clicked count once points were added", () => {
    expect(originLabel({ dataset: "d", x: "a", y: "b", edited: 3 })).toBe(
      "From d: a × b · edited (+3 clicked)",
    );
  });
});

describe("zipColumns", () => {
  test("zips two numeric columns and drops non-finite rows", () => {
    expect(zipColumns(FRAME, "mpg", "hp")).toEqual([
      { x: 21, y: 110 },
      { x: 22.8, y: 93 },
      { x: 14.3, y: 245 },
    ]);
  });

  test("answers the empty list for a missing or non-numeric column", () => {
    expect(zipColumns(FRAME, "gone", "hp")).toEqual([]);
    expect(zipColumns(FRAME, "name", "hp")).toEqual([]);
  });
});

describe("migratedImportOptions", () => {
  const DATASET = { name: "Cars", frame: FRAME };

  test("materializes a pre-Q18 data-side save against its dataset", () => {
    expect(
      migratedImportOptions(
        { source: "data", points: [{ x: 9, y: 9 }], x: "mpg", y: "hp", stats: false },
        DATASET,
      ),
    ).toEqual({
      stats: false,
      points: [
        { x: 21, y: 110 },
        { x: 22.8, y: 93 },
        { x: 14.3, y: 245 },
      ],
      origin: { dataset: "Cars", x: "mpg", y: "hp", edited: 0 },
    });
  });

  test("falls to an empty sketch when the dataset or its columns are gone", () => {
    expect(
      migratedImportOptions({ source: "data", points: [{ x: 9, y: 9 }], x: "mpg", y: "hp" }),
    ).toEqual({ points: [] });
    expect(
      migratedImportOptions(
        { source: "data", points: [], x: "gone", y: "hp" },
        DATASET,
      ),
    ).toEqual({ points: [] });
  });

  test("strips the retired fields from a sketch-side save", () => {
    expect(
      migratedImportOptions(
        { source: "sketch", points: [{ x: 1, y: 2 }], x: "mpg", y: "hp" },
        DATASET,
      ),
    ).toEqual({ points: [{ x: 1, y: 2 }] });
  });

  test("passes a modern save through unchanged", () => {
    const modern = {
      points: [{ x: 1, y: 2 }],
      origin: { dataset: "Cars", x: "mpg", y: "hp", edited: 1 },
    };
    expect(migratedImportOptions(modern, DATASET)).toEqual(modern);
  });
});
