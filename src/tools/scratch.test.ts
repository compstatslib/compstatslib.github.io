import type { DataFrame } from "@compstats/core";
import { expect, test } from "bun:test";
import Dexie from "dexie";
import { parseProjectFile, serializeProject } from "../data/projectFile";
import { createWorkspace, type StoredDataset } from "../data/workspace";
import { addScratchToNotebook, createToolScratch } from "./scratch";
import type { ToolId } from "./registry";
import type { TTestCellOptions } from "./tTest";

let nextDb = 0;
const freshName = () => `scratch-test-${++nextDb}`;

/**
 * A tool writes nothing (PLAN-008 slice 2). The name is the one the tool
 * used to write, so the check still catches a write that came back.
 */
async function wroteNothing(tool: ToolId): Promise<boolean> {
  return !(await Dexie.exists(`compstats-t-${tool}`));
}

function dataset(name: string, frame: DataFrame): StoredDataset {
  return {
    id: crypto.randomUUID(),
    name,
    source: "import",
    createdAt: 1,
    frame,
    types: Object.fromEntries(Object.keys(frame).map((k) => [k, "numeric"])),
  } as StoredDataset;
}

const frame3: DataFrame = { a: [1, 2, 3], b: [4, 5, 6], c: [7, 8, 9] };

test("a fresh dataset-free tool starts with defaults", async () => {
  const scratch = createToolScratch("tTest");
  await scratch.load();
  expect(scratch.analysis.value?.tool).toBe("tTest");
  expect(scratch.analysis.value?.options).toBeTruthy();
});

test("a change stays in memory and writes nothing", async () => {
  const scratch = createToolScratch("tTest");
  await scratch.load();
  const options = { ...(scratch.analysis.value!.options as TTestCellOptions), n: 77 };
  await scratch.patch({ options });
  expect((scratch.analysis.value!.options as TTestCellOptions).n).toBe(77);
  expect(await wroteNothing("tTest")).toBe(true);
});

test("a second controller for the same tool starts empty", async () => {
  // The point of the change: a tool is a one-off instrument, so the work
  // goes when the page does.
  const first = createToolScratch("tTest");
  await first.load();
  const fresh = (first.analysis.value!.options as TTestCellOptions).n;
  await first.patch({
    options: { ...(first.analysis.value!.options as TTestCellOptions), n: 77 },
  });

  const second = createToolScratch("tTest");
  await second.load();
  expect((second.analysis.value!.options as TTestCellOptions).n).toBe(fresh);
  expect(await wroteNothing("tTest")).toBe(true);
});

test("a data tool keeps its dataset in memory and writes nothing", async () => {
  const scratch = createToolScratch("scatter3d");
  await scratch.load();
  expect(scratch.analysis.value).toBeUndefined();
  expect(scratch.dataset.value).toBeUndefined();

  await scratch.setDataset(dataset("demo", frame3));
  expect(scratch.dataset.value?.name).toBe("demo");
  expect(scratch.analysis.value?.datasetId).toBe(scratch.dataset.value!.id);
  expect(scratch.analysis.value?.options).toEqual({ x: "a", y: "b", z: "c" });
  expect(await wroteNothing("scatter3d")).toBe(true);

  const resumed = createToolScratch("scatter3d");
  await resumed.load();
  expect(resumed.dataset.value).toBeUndefined();
});

test("a new dataset replaces the single slot and repairs the options", async () => {
  const scratch = createToolScratch("scatter3d");
  await scratch.load();
  await scratch.setDataset(dataset("first", frame3));
  await scratch.setDataset(
    dataset("second", { b: [1, 2], c: [3, 4], d: [5, 6] }),
  );
  // One slot (Q15): the replaced dataset is gone.
  expect(scratch.dataset.value?.name).toBe("second");
  // Same repair contract as a notebook rebind: valid picks stay, the
  // vanished column falls back to the new frame's default.
  expect(scratch.analysis.value?.options).toEqual({ x: "b", y: "b", z: "c" });
});

test("clearDataset empties the slot", async () => {
  // "Clear data" returns a 2D tool to its fresh state (Q18): the plot
  // empties, and the slot dataset goes with it.
  const scratch = createToolScratch("regression");
  await scratch.load();
  await scratch.setDataset(dataset("cars", { a: [1, 2], b: [3, 4] }));
  await scratch.clearDataset();

  expect(scratch.dataset.value).toBeUndefined();
  expect(scratch.analysis.value?.datasetId).toBeUndefined();
  expect(await wroteNothing("regression")).toBe(true);
});

test("buildFile emits a standard notebook file the importer accepts", async () => {
  const scratch = createToolScratch("scatter3d");
  await scratch.load();
  await scratch.setDataset(dataset("demo", frame3));

  const file = parseProjectFile(serializeProject(scratch.buildFile(123)));
  expect(file.title).toBe("3D scatter");
  expect(file.datasets.map((d) => d.name)).toEqual(["demo"]);
  expect(file.cells.map((c) => c.kind)).toEqual(["analysis"]);
});

test("addScratchToNotebook appends the cell and copies the dataset", async () => {
  const scratch = createToolScratch("scatter3d");
  await scratch.load();
  await scratch.setDataset(dataset("demo", frame3));

  const target = createWorkspace(freshName());
  await target.putCell({ id: "t1", position: 1, kind: "text", text: "intro" });
  await addScratchToNotebook(scratch, target);

  // The target's own opening text cell, then the copy of the sketch.
  const cells = await target.listCells();
  expect(cells.map((c) => c.kind)).toEqual(["text", "analysis"]);
  const datasets = await target.listDatasets();
  expect(datasets.map((d) => d.name)).toEqual(["demo"]);
  const analysis = cells[1]!;
  expect(analysis.kind === "analysis" && analysis.datasetId).toBe(datasets[0]!.id);
});

test("addScratchToNotebook copies no dataset for a 2D model (Q18e)", async () => {
  const scratch = createToolScratch("regression");
  await scratch.load();
  await scratch.setDataset(dataset("cars", { a: [1, 2], b: [3, 4] }));
  await scratch.patch({
    options: {
      points: [{ x: 1, y: 3 }],
      origin: { dataset: "cars", x: "a", y: "b", edited: 0 },
    },
  });

  const target = createWorkspace(freshName());
  await addScratchToNotebook(scratch, target);

  // The cell is self-contained: points travel, the dataset stays behind.
  expect(await target.listDatasets()).toEqual([]);
  const cells = await target.listCells();
  expect(cells.map((c) => c.kind)).toEqual(["analysis"]);
  const analysis = cells[0]!;
  expect(analysis.kind === "analysis" && analysis.datasetId).toBeUndefined();
});

test("a repeated add reuses the same dataset by name and content", async () => {
  const scratch = createToolScratch("scatter3d");
  await scratch.load();
  await scratch.setDataset(dataset("demo", frame3));

  const target = createWorkspace(freshName());
  await addScratchToNotebook(scratch, target);
  await addScratchToNotebook(scratch, target);

  expect((await target.listDatasets()).length).toBe(1);
  expect((await target.listCells()).filter((c) => c.kind === "analysis").length).toBe(2);
});

test("a name clash with different content keeps both datasets apart", async () => {
  const scratch = createToolScratch("scatter3d");
  await scratch.load();
  await scratch.setDataset(dataset("demo", frame3));

  const target = createWorkspace(freshName());
  await target.saveDataset(dataset("demo", { x: [9], y: [8], z: [7] }));
  await addScratchToNotebook(scratch, target);

  const names = (await target.listDatasets()).map((d) => d.name).sort();
  expect(names).toEqual(["demo", "demo (2)"]);
});
