import { expect, test } from "bun:test";
import type { Scatter3dSpecOptions } from "@compstats/core/3d";
import { createWorkspace, type AnalysisCell, type Workspace } from "../data/workspace";
import { createNotebook } from "./notebook";

let counter = 0;
function freshWorkspace(): Workspace {
  counter += 1;
  return createWorkspace(`test-notebook-${counter}`);
}

test("load populates title and cells from the workspace", async () => {
  const ws = freshWorkspace();
  await ws.setTitle("Week 4");
  await ws.putCell({ id: "c1", position: 1, kind: "text", text: "hello" });

  const nb = createNotebook(ws);
  await nb.load();
  expect(nb.title.value).toBe("Week 4");
  expect(nb.cells.value.map((cell) => cell.id)).toEqual(["c1"]);
});

test("load without a saved title leaves the title empty", async () => {
  const nb = createNotebook(freshWorkspace());
  await nb.load();
  expect(nb.title.value).toBe("");
});

test("setTitle updates the ref and persists", async () => {
  const ws = freshWorkspace();
  const nb = createNotebook(ws);
  await nb.load();
  await nb.setTitle("Homework 2");
  expect(nb.title.value).toBe("Homework 2");
  expect(await ws.getTitle()).toBe("Homework 2");
});

test("addTextCell appends an empty text cell after existing cells and persists", async () => {
  const ws = freshWorkspace();
  await ws.putCell({ id: "c1", position: 5, kind: "text", text: "first" });
  const nb = createNotebook(ws);
  await nb.load();

  const cell = await nb.addTextCell();
  expect(cell.kind).toBe("text");
  expect(cell.text).toBe("");
  expect(cell.position).toBeGreaterThan(5);
  expect(nb.cells.value.map((c) => c.id)).toEqual(["c1", cell.id]);
  expect((await ws.listCells()).map((c) => c.id)).toEqual(["c1", cell.id]);
});

test("addAnalysisCell appends a cell carrying the given tool id", async () => {
  const nb = createNotebook(freshWorkspace());
  await nb.load();

  const cell = await nb.addAnalysisCell("scatter3d", "d1", { x: "a", y: "b", z: "c" });
  expect(cell.kind).toBe("analysis");
  expect(cell.tool).toBe("scatter3d");
  expect(cell.datasetId).toBe("d1");
  expect(nb.cells.value).toHaveLength(1);
});

test("load defaults cells with a missing or unknown tool id to scatter3d", async () => {
  const ws = freshWorkspace();
  const legacy = {
    id: "old",
    position: 1,
    kind: "analysis",
    datasetId: "d1",
    options: { x: "a", y: "b", z: "c" },
  };
  const foreign = {
    id: "new",
    position: 2,
    kind: "analysis",
    tool: "from-a-future-version",
    datasetId: "d1",
    options: {},
  };
  await ws.putCell(legacy as unknown as AnalysisCell);
  await ws.putCell(foreign as unknown as AnalysisCell);

  const nb = createNotebook(ws);
  await nb.load();
  const tools = nb.cells.value.map((c) => (c.kind === "analysis" ? c.tool : null));
  expect(tools).toEqual(["scatter3d", "scatter3d"]);
});

test("updateTextCell changes the cell in place and persists", async () => {
  const ws = freshWorkspace();
  const nb = createNotebook(ws);
  await nb.load();
  const cell = await nb.addTextCell();

  await nb.updateTextCell(cell.id, "## Findings");
  const inList = nb.cells.value.find((c) => c.id === cell.id);
  if (inList?.kind !== "text") throw new Error("expected text cell");
  expect(inList.text).toBe("## Findings");

  const stored = (await ws.listCells()).find((c) => c.id === cell.id);
  if (stored?.kind !== "text") throw new Error("expected text cell");
  expect(stored.text).toBe("## Findings");
});

test("updateAnalysisCell persists new options and they survive a reload", async () => {
  const ws = freshWorkspace();
  const nb = createNotebook(ws);
  await nb.load();
  const cell = await nb.addAnalysisCell("scatter3d", "d1", { x: "a", y: "b", z: "c" });

  await nb.updateAnalysisCell(cell.id, {
    options: { x: "b", y: "c", z: "a", color: "group", size: 6, opacity: 0.5 },
  });
  const inList = nb.cells.value.find((c) => c.id === cell.id);
  if (inList?.kind !== "analysis") throw new Error("expected analysis cell");
  expect(inList.options).toEqual({
    x: "b",
    y: "c",
    z: "a",
    color: "group",
    size: 6,
    opacity: 0.5,
  });

  const reloaded = createNotebook(ws);
  await reloaded.load();
  const stored = reloaded.cells.value.find((c) => c.id === cell.id);
  if (stored?.kind !== "analysis") throw new Error("expected analysis cell");
  expect((stored.options as Scatter3dSpecOptions).color).toBe("group");
});

test("updateAnalysisCell can rebind the dataset and set the viewport height", async () => {
  const ws = freshWorkspace();
  const nb = createNotebook(ws);
  await nb.load();
  const cell = await nb.addAnalysisCell("scatter3d", "d1", { x: "a", y: "b", z: "c" });

  await nb.updateAnalysisCell(cell.id, { datasetId: "d2", height: 560 });
  const stored = (await ws.listCells()).find((c) => c.id === cell.id);
  if (stored?.kind !== "analysis") throw new Error("expected analysis cell");
  expect(stored.datasetId).toBe("d2");
  expect(stored.height).toBe(560);
  expect(stored.options).toEqual({ x: "a", y: "b", z: "c" });
});

test("overlapping updateAnalysisCell calls both land, in memory and in the store", async () => {
  const ws = freshWorkspace();
  const nb = createNotebook(ws);
  await nb.load();
  const cell = await nb.addAnalysisCell("scatter3d", "d1", { x: "a", y: "b", z: "c" });

  // Fire without awaiting, as the UI does when a dataset rebind immediately
  // triggers the card's option repair. Neither change may be lost.
  await Promise.all([
    nb.updateAnalysisCell(cell.id, { datasetId: "d2" }),
    nb.updateAnalysisCell(cell.id, { options: { x: "q", y: "r", z: "s" } }),
  ]);

  const inMemory = nb.cells.value.find((c) => c.id === cell.id);
  if (inMemory?.kind !== "analysis") throw new Error("expected analysis cell");
  expect(inMemory.datasetId).toBe("d2");
  expect(inMemory.options).toEqual({ x: "q", y: "r", z: "s" });

  const stored = (await ws.listCells()).find((c) => c.id === cell.id);
  if (stored?.kind !== "analysis") throw new Error("expected analysis cell");
  expect(stored.datasetId).toBe("d2");
  expect(stored.options).toEqual({ x: "q", y: "r", z: "s" });
});

test("updateAnalysisCell ignores text cells and unknown ids", async () => {
  const ws = freshWorkspace();
  const nb = createNotebook(ws);
  await nb.load();
  const text = await nb.addTextCell();

  await nb.updateAnalysisCell(text.id, { datasetId: "d9" });
  await nb.updateAnalysisCell("missing", { height: 100 });
  const stored = (await ws.listCells()).find((c) => c.id === text.id);
  expect(stored?.kind).toBe("text");
  expect(await ws.listCells()).toHaveLength(1);
});

test("addTextCell at an index inserts there and the order survives a reload", async () => {
  const ws = freshWorkspace();
  const nb = createNotebook(ws);
  await nb.load();
  const a = await nb.addTextCell();
  const b = await nb.addTextCell();

  const inserted = await nb.addTextCell(1);
  expect(nb.cells.value.map((cell) => cell.id)).toEqual([a.id, inserted.id, b.id]);

  const first = await nb.addTextCell(0);
  const reloaded = createNotebook(ws);
  await reloaded.load();
  expect(reloaded.cells.value.map((cell) => cell.id)).toEqual([
    first.id,
    a.id,
    inserted.id,
    b.id,
  ]);
});

test("an analysis cell can carry no dataset, as simulation cells do", async () => {
  const ws = freshWorkspace();
  const nb = createNotebook(ws);
  await nb.load();

  const cell = await nb.addAnalysisCell("scatter3d", undefined, { x: "a" });
  expect(cell.datasetId).toBeUndefined();

  const reloaded = createNotebook(ws);
  await reloaded.load();
  const stored = reloaded.cells.value.find((c) => c.id === cell.id);
  if (stored?.kind !== "analysis") throw new Error("expected analysis cell");
  expect(stored.datasetId).toBeUndefined();
  expect("datasetId" in stored).toBe(false);
});

test("addAnalysisCell at an index inserts there with its binding intact", async () => {
  const ws = freshWorkspace();
  const nb = createNotebook(ws);
  await nb.load();
  const a = await nb.addTextCell();

  const inserted = await nb.addAnalysisCell("scatter3d", "d1", { x: "a", y: "b", z: "c" }, 0);
  expect(nb.cells.value.map((cell) => cell.id)).toEqual([inserted.id, a.id]);
  expect(inserted.datasetId).toBe("d1");

  const stored = (await ws.listCells())[0];
  if (stored?.kind !== "analysis") throw new Error("expected analysis cell");
  expect(stored.options).toEqual({ x: "a", y: "b", z: "c" });
});

test("moveCell swaps a cell with its neighbor and the order survives a reload", async () => {
  const ws = freshWorkspace();
  const nb = createNotebook(ws);
  await nb.load();
  const a = await nb.addTextCell();
  const b = await nb.addTextCell();
  const c = await nb.addTextCell();

  await nb.moveCell(c.id, "up");
  expect(nb.cells.value.map((cell) => cell.id)).toEqual([a.id, c.id, b.id]);

  await nb.moveCell(a.id, "down");
  expect(nb.cells.value.map((cell) => cell.id)).toEqual([c.id, a.id, b.id]);

  const reloaded = createNotebook(ws);
  await reloaded.load();
  expect(reloaded.cells.value.map((cell) => cell.id)).toEqual([c.id, a.id, b.id]);
});

test("moveCell past either end, or with an unknown id, changes nothing", async () => {
  const ws = freshWorkspace();
  const nb = createNotebook(ws);
  await nb.load();
  const a = await nb.addTextCell();
  const b = await nb.addTextCell();

  await nb.moveCell(a.id, "up");
  await nb.moveCell(b.id, "down");
  await nb.moveCell("missing", "up");
  expect(nb.cells.value.map((cell) => cell.id)).toEqual([a.id, b.id]);
  expect((await ws.listCells()).map((cell) => cell.id)).toEqual([a.id, b.id]);
});

test("deleteCell removes the cell from the list and the store", async () => {
  const ws = freshWorkspace();
  const nb = createNotebook(ws);
  await nb.load();
  const a = await nb.addTextCell();
  const b = await nb.addTextCell();

  await nb.deleteCell(a.id);
  expect(nb.cells.value.map((c) => c.id)).toEqual([b.id]);
  expect((await ws.listCells()).map((c) => c.id)).toEqual([b.id]);
});
