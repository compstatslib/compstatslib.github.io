import { expect, test } from "bun:test";
import { importCsv } from "./importCsv";

test("empty text is refused", () => {
  expect(() => importCsv("")).toThrow(RangeError);
  expect(() => importCsv("   \n  ")).toThrow(RangeError);
});

test("header-only text gives empty columns, zero rows", () => {
  const result = importCsv("x,y\n");
  expect(result.rowCount).toBe(0);
  expect(Object.keys(result.frame)).toEqual(["x", "y"]);
  expect(result.frame["x"]).toEqual([]);
});

test("numeric csv parses to numeric columns", () => {
  const result = importCsv("x,y\n1,2\n3.5,-4\n");
  expect(result.frame).toEqual({ x: [1, 3.5], y: [2, -4] });
  expect(result.types).toEqual({ x: "numeric", y: "numeric" });
  expect(result.rowCount).toBe(2);
  expect(result.badRows).toEqual([]);
});

test("a column with any non-number becomes categorical", () => {
  const result = importCsv("id,group\n1,ctrl\n2,treat\n");
  expect(result.frame["group"]).toEqual(["ctrl", "treat"]);
  expect(result.types["group"]).toBe("categorical");
});

test("missing tokens in a numeric column become NaN", () => {
  const result = importCsv("x,y\n1,a\n,b\nNA,c\n4,d\n");
  expect(result.types["x"]).toBe("numeric");
  expect(result.frame["x"]).toEqual([1, NaN, NaN, 4]);
});

test("a column of only missing tokens is categorical", () => {
  const result = importCsv("x,y\nNA,1\nNA,2\n");
  expect(result.types["x"]).toBe("categorical");
  expect(result.frame["x"]).toEqual(["NA", "NA"]);
});

test("type overrides win over inference in both directions", () => {
  const asCat = importCsv("x\n1\n2\n", { types: { x: "categorical" } });
  expect(asCat.frame["x"]).toEqual(["1", "2"]);
  const asNum = importCsv("x\n1\noops\n", { types: { x: "numeric" } });
  expect(asNum.frame["x"]).toEqual([1, NaN]);
});

test("ragged rows are dropped and reported 1-based", () => {
  const result = importCsv("x,y\n1,2\n3\n4,5,6\n7,8\n");
  expect(result.frame).toEqual({ x: [1, 7], y: [2, 8] });
  expect(result.badRows).toEqual([2, 3]);
  expect(result.rowCount).toBe(2);
});

test("tab-separated text is detected", () => {
  const result = importCsv("x\ty\n1\t2\n");
  expect(result.frame).toEqual({ x: [1], y: [2] });
});

test("quoted fields keep their commas", () => {
  const result = importCsv('name,score\n"Ray, S",9\n');
  expect(result.frame["name"]).toEqual(["Ray, S"]);
});
