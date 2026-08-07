import type { DataFrame } from "@compstats/core";
import { expect, test } from "bun:test";
import Dexie from "dexie";
import { parseProjectFile, serializeProject } from "../data/projectFile";
import { createWorkspace, type StoredDataset } from "../data/workspace";
import {
  addScratchToNotebook,
  createToolScratch,
  deleteScratch,
  scratchDbName,
  scratchExists,
} from "./scratch";
import type { TTestCellOptions } from "./tTest";

let nextDb = 0;
const freshName = () => `scratch-test-${++nextDb}`;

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

test("scratch DBs are named per tool and hidden from the registry scheme", () => {
  expect(scratchDbName("tTest")).toBe("compstats-t-tTest");
  expect(scratchDbName("moderation3d")).toBe("compstats-t-moderation3d");
});

test("a fresh dataset-free tool starts with defaults and writes nothing", async () => {
  const name = freshName();
  const scratch = createToolScratch("tTest", name);
  await scratch.load();
  expect(scratch.analysis.value?.tool).toBe("tTest");
  expect(scratch.analysis.value?.options).toBeTruthy();
  expect(scratch.note.value).toBe("");
  // Only a change creates the DB: visiting a tool is not work (Q12).
  expect(await Dexie.exists(name)).toBe(false);
});

test("a change persists, and a new controller resumes from it", async () => {
  const name = freshName();
  const scratch = createToolScratch("tTest", name);
  await scratch.load();
  const options = { ...(scratch.analysis.value!.options as TTestCellOptions), n: 77 };
  await scratch.patch({ options });
  await scratch.setNote("power rises with n");
  expect(await Dexie.exists(name)).toBe(true);

  const resumed = createToolScratch("tTest", name);
  await resumed.load();
  expect((resumed.analysis.value!.options as TTestCellOptions).n).toBe(77);
  expect(resumed.note.value).toBe("power rises with n");
});

test("a data tool has no analysis until a dataset arrives", async () => {
  const name = freshName();
  const scratch = createToolScratch("scatter3d", name);
  await scratch.load();
  expect(scratch.analysis.value).toBeUndefined();
  expect(scratch.dataset.value).toBeUndefined();

  await scratch.setDataset(dataset("demo", frame3));
  expect(scratch.dataset.value?.name).toBe("demo");
  expect(scratch.analysis.value?.datasetId).toBe(scratch.dataset.value!.id);
  expect(scratch.analysis.value?.options).toEqual({ x: "a", y: "b", z: "c" });
});

test("a new dataset replaces the single slot and repairs the options", async () => {
  const name = freshName();
  const scratch = createToolScratch("scatter3d", name);
  await scratch.load();
  await scratch.setDataset(dataset("first", frame3));
  await scratch.setDataset(
    dataset("second", { b: [1, 2], c: [3, 4], d: [5, 6] }),
  );
  expect(scratch.dataset.value?.name).toBe("second");
  // Same repair contract as a notebook rebind: valid picks stay, the
  // vanished column falls back to the new frame's default.
  expect(scratch.analysis.value?.options).toEqual({ x: "b", y: "b", z: "c" });
  // One slot (Q15): the replaced dataset is gone from the store.
  const stored = await createWorkspace(name).listDatasets();
  expect(stored.map((d) => d.name)).toEqual(["second"]);
});

test("reset deletes the scratch and the tool starts fresh again", async () => {
  const name = freshName();
  const scratch = createToolScratch("tTest", name);
  await scratch.load();
  await scratch.setNote("something");
  expect(await Dexie.exists(name)).toBe(true);
  await scratch.reset();
  expect(await Dexie.exists(name)).toBe(false);
  expect(scratch.note.value).toBe("");
});

test("scratchExists reports work for the default-named scratch", async () => {
  expect(await scratchExists("sampling")).toBe(false);
  const scratch = createToolScratch("sampling");
  await scratch.load();
  await scratch.setNote("draws");
  expect(await scratchExists("sampling")).toBe(true);
  await scratch.reset();
  expect(await scratchExists("sampling")).toBe(false);
});

test("buildFile emits a standard notebook file the importer accepts", async () => {
  const name = freshName();
  const scratch = createToolScratch("scatter3d", name);
  await scratch.load();
  await scratch.setDataset(dataset("demo", frame3));
  await scratch.setNote("three columns");

  const file = parseProjectFile(serializeProject(scratch.buildFile(123)));
  expect(file.title).toBe("3D scatter");
  expect(file.datasets.map((d) => d.name)).toEqual(["demo"]);
  expect(file.cells.map((c) => c.kind)).toEqual(["text", "analysis"]);
});

test("buildFile skips an empty note", async () => {
  const name = freshName();
  const scratch = createToolScratch("tTest", name);
  await scratch.load();
  const file = scratch.buildFile(123);
  expect(file.cells.map((c) => c.kind)).toEqual(["analysis"]);
});

test("a legacy sandbox scratch opens under the merged tool", async () => {
  // Work saved before the Q17 merge lives in the retired tool's DB. The
  // merged tool finds it, rewrites the cell's tool id, and reads the old
  // options as its sketch side.
  const legacy = createWorkspace("compstats-t-pcaSandbox");
  await legacy.putCell({
    id: "a1",
    position: 2,
    kind: "analysis",
    tool: "pcaSandbox" as never,
    options: { points: [{ x: 1, y: 2 }] } as never,
  });

  expect(await scratchExists("pca")).toBe(true);
  const scratch = createToolScratch("pca");
  await scratch.load();
  expect(scratch.analysis.value?.tool).toBe("pca");
  // Q18: a sandbox save is just points now — no source field survives.
  expect(scratch.analysis.value?.options).toEqual({
    points: [{ x: 1, y: 2 }],
  });

  // A later change keeps writing to the DB the work was found in.
  await scratch.setNote("kept");
  expect(await scratchExists("pca")).toBe(true);

  await deleteScratch("pca");
  expect(await scratchExists("pca")).toBe(false);
  expect(await Dexie.exists("compstats-t-pcaSandbox")).toBe(false);
});

test("a pre-Q18 data-side cell materializes against its slot dataset", async () => {
  // A Q17-era 2D scratch stored column names and a source; under Q18 the
  // load() migration zips the named columns into points and records the
  // origin (Q18e).
  const name = freshName();
  const store = createWorkspace(name);
  await store.saveDataset(dataset("pantry", { a: [1, 2], b: [3, 4] }));
  await store.putCell({
    id: "a1",
    position: 2,
    kind: "analysis",
    tool: "regression",
    options: { source: "data", points: [{ x: 9, y: 9 }], x: "a", y: "b" } as never,
  });

  const scratch = createToolScratch("regression", name);
  await scratch.load();
  expect(scratch.analysis.value?.options).toEqual({
    points: [
      { x: 1, y: 3 },
      { x: 2, y: 4 },
    ],
    origin: { dataset: "pantry", x: "a", y: "b", edited: 0 },
  });
});

test("addScratchToNotebook copies no dataset for a 2D model (Q18e)", async () => {
  const scratchName = freshName();
  const scratch = createToolScratch("regression", scratchName);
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

test("clearDataset empties the slot and forgets the stored dataset", async () => {
  // "Clear data" returns a 2D tool to its fresh state (Q18): the plot
  // empties, and the slot dataset goes with it.
  const name = freshName();
  const scratch = createToolScratch("regression", name);
  await scratch.load();
  await scratch.setDataset(dataset("cars", { a: [1, 2], b: [3, 4] }));
  await scratch.clearDataset();

  expect(scratch.dataset.value).toBeUndefined();
  expect(scratch.analysis.value?.datasetId).toBeUndefined();
  expect(await createWorkspace(name).listDatasets()).toEqual([]);

  const resumed = createToolScratch("regression", name);
  await resumed.load();
  expect(resumed.dataset.value).toBeUndefined();
  expect(resumed.analysis.value?.datasetId).toBeUndefined();
});

test("clearDataset before any persisted change writes nothing", async () => {
  const name = freshName();
  const scratch = createToolScratch("regression", name);
  await scratch.load();
  await scratch.clearDataset();
  expect(await Dexie.exists(name)).toBe(false);
});

test("seed fills the slot in memory without creating the DB", async () => {
  const name = freshName();
  const scratch = createToolScratch("scatter3d", name);
  await scratch.load();
  scratch.seed(dataset("demo", frame3));

  expect(scratch.dataset.value?.name).toBe("demo");
  expect(scratch.analysis.value?.options).toEqual({ x: "a", y: "b", z: "c" });
  // A visited tool is not work (Q12): no DB until a real change.
  expect(await Dexie.exists(name)).toBe(false);
});

test("the first change after a seed persists the cells and the dataset together", async () => {
  const name = freshName();
  const scratch = createToolScratch("scatter3d", name);
  await scratch.load();
  scratch.seed(dataset("demo", frame3));
  await scratch.patch({ height: 300 });

  expect(await Dexie.exists(name)).toBe(true);
  const resumed = createToolScratch("scatter3d", name);
  await resumed.load();
  expect(resumed.dataset.value?.name).toBe("demo");
  expect(resumed.analysis.value?.height).toBe(300);
});

test("addScratchToNotebook appends the cells and copies the dataset", async () => {
  const scratchName = freshName();
  const scratch = createToolScratch("scatter3d", scratchName);
  await scratch.load();
  await scratch.setDataset(dataset("demo", frame3));
  await scratch.setNote("worth keeping");

  const target = createWorkspace(freshName());
  await target.putCell({ id: "t1", position: 1, kind: "text", text: "intro" });
  await addScratchToNotebook(scratch, target);

  const cells = await target.listCells();
  expect(cells.map((c) => c.kind)).toEqual(["text", "text", "analysis"]);
  const datasets = await target.listDatasets();
  expect(datasets.map((d) => d.name)).toEqual(["demo"]);
  const analysis = cells[2]!;
  expect(analysis.kind === "analysis" && analysis.datasetId).toBe(datasets[0]!.id);
});

test("a repeated add reuses the same dataset by name and content", async () => {
  const scratchName = freshName();
  const scratch = createToolScratch("scatter3d", scratchName);
  await scratch.load();
  await scratch.setDataset(dataset("demo", frame3));

  const target = createWorkspace(freshName());
  await addScratchToNotebook(scratch, target);
  await addScratchToNotebook(scratch, target);

  expect((await target.listDatasets()).length).toBe(1);
  expect((await target.listCells()).filter((c) => c.kind === "analysis").length).toBe(2);
});

test("a name clash with different content keeps both datasets apart", async () => {
  const scratchName = freshName();
  const scratch = createToolScratch("scatter3d", scratchName);
  await scratch.load();
  await scratch.setDataset(dataset("demo", frame3));

  const target = createWorkspace(freshName());
  await target.saveDataset(dataset("demo", { x: [9], y: [8], z: [7] }));
  await addScratchToNotebook(scratch, target);

  const names = (await target.listDatasets()).map((d) => d.name).sort();
  expect(names).toEqual(["demo", "demo (2)"]);
});
