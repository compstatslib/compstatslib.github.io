import { expect, test } from "bun:test";
import { moderationData } from "@compstats/core";

test("scaffold: library link resolves and DOM is available", () => {
  expect(Object.keys(moderationData)).toEqual(["y", "x", "z", "w"]);
  expect(document.createElement("canvas").tagName).toBe("CANVAS");
});
