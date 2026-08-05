import { expect, test } from "bun:test";
import type { Scatter3dSpecOptions } from "@compstats/core/3d";
import { createWorkspace, type Workspace } from "./workspace";

let counter = 0;
function freshWorkspace(): Workspace {
  counter += 1;
  return createWorkspace(`test-workspace-${counter}`);
}

test("a dataset round-trips, NaN included", async () => {
  const ws = freshWorkspace();
  await ws.saveDataset({
    id: "d1",
    name: "cars.csv",
    source: "import",
    createdAt: 1000,
    frame: { x: [1, NaN, 3], label: ["a", "b", "c"] },
    types: { x: "numeric", label: "categorical" },
  });
  const back = await ws.getDataset("d1");
  expect(back?.name).toBe("cars.csv");
  expect(back?.frame["x"]).toEqual([1, NaN, 3]);
  expect(back?.types["label"]).toBe("categorical");
});

test("datasets list in creation order; rename and delete stick", async () => {
  const ws = freshWorkspace();
  const base = { source: "import" as const, frame: { x: [1] }, types: { x: "numeric" as const } };
  await ws.saveDataset({ id: "b", name: "second", createdAt: 2, ...base });
  await ws.saveDataset({ id: "a", name: "first", createdAt: 1, ...base });
  expect((await ws.listDatasets()).map((d) => d.id)).toEqual(["a", "b"]);

  await ws.renameDataset("a", "renamed");
  expect((await ws.getDataset("a"))?.name).toBe("renamed");

  await ws.deleteDataset("a");
  expect(await ws.getDataset("a")).toBeUndefined();
});

test("cells list by position and round-trip their options", async () => {
  const ws = freshWorkspace();
  await ws.putCell({ id: "c2", position: 2, kind: "text", text: "Interpretation…" });
  await ws.putCell({
    id: "c1",
    position: 1,
    kind: "analysis",
    tool: "scatter3d",
    datasetId: "d1",
    options: { x: "wt", y: "hp", z: "mpg", color: "cyl", size: 6 },
  });
  const cells = await ws.listCells();
  expect(cells.map((cell) => cell.id)).toEqual(["c1", "c2"]);
  const analysis = cells[0]!;
  if (analysis.kind !== "analysis") throw new Error("expected analysis cell");
  expect((analysis.options as Scatter3dSpecOptions).color).toBe("cyl");

  await ws.deleteCell("c1");
  expect((await ws.listCells()).map((cell) => cell.id)).toEqual(["c2"]);
});

test("putCells writes a batch of renumbered cells in one shot", async () => {
  const ws = freshWorkspace();
  await ws.putCell({ id: "a", position: 1, kind: "text", text: "A" });
  await ws.putCell({ id: "b", position: 2, kind: "text", text: "B" });

  // A reorder: b moves above a, both renumbered, plus a new inserted cell.
  await ws.putCells([
    { id: "b", position: 1, kind: "text", text: "B" },
    { id: "n", position: 2, kind: "text", text: "new" },
    { id: "a", position: 3, kind: "text", text: "A" },
  ]);
  expect((await ws.listCells()).map((cell) => cell.id)).toEqual(["b", "n", "a"]);
});

test("the notebook title starts unset and persists across instances", async () => {
  counter += 1;
  const name = `test-workspace-${counter}`;
  const ws = createWorkspace(name);
  expect(await ws.getTitle()).toBeUndefined();

  await ws.setTitle("Week 4 — interactions");
  expect(await ws.getTitle()).toBe("Week 4 — interactions");

  const again = createWorkspace(name);
  expect(await again.getTitle()).toBe("Week 4 — interactions");
});
