import { expect, test } from "bun:test";
import { demoDatasets } from "./demos";

test("both bundled demos arrive as column frames with numeric types", () => {
  const demos = demoDatasets();
  expect(demos.map((demo) => demo.key)).toEqual(["moderation", "pca-degenerate"]);

  const moderation = demos[0]!;
  expect(Object.keys(moderation.frame)).toEqual(["y", "x", "z", "w"]);
  expect(moderation.frame["y"]).toHaveLength(200);
  expect(moderation.types).toEqual({ y: "numeric", x: "numeric", z: "numeric", w: "numeric" });

  const pca = demos[1]!;
  expect(Object.keys(pca.frame)).toEqual(["x", "y"]);
  expect(pca.frame["x"]).toHaveLength(16);
  expect(pca.types).toEqual({ x: "numeric", y: "numeric" });
});
