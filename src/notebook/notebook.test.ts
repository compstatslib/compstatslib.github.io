import { expect, test } from "bun:test";
import { createWorkspace, type Workspace } from "../data/workspace";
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

test("addAnalysisCell appends a scatter3d cell bound to a dataset", async () => {
  const nb = createNotebook(freshWorkspace());
  await nb.load();

  const cell = await nb.addAnalysisCell("d1", { x: "a", y: "b", z: "c" });
  expect(cell.kind).toBe("analysis");
  expect(cell.tool).toBe("scatter3d");
  expect(cell.datasetId).toBe("d1");
  expect(nb.cells.value).toHaveLength(1);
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
