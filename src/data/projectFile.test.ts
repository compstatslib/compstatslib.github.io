import { expect, test } from "bun:test";
import { createWorkspace, type Workspace } from "./workspace";
import { createProjectRegistry, type ProjectRegistry } from "./projects";
import {
  exportProject,
  importProject,
  parseProjectFile,
  projectFileName,
  serializeProject,
} from "./projectFile";

test("projectFileName slugs the title into a safe download name", () => {
  expect(projectFileName("Week 4 — interactions")).toBe("week-4-interactions.compstats.json");
  expect(projectFileName("  ")).toBe("untitled.compstats.json");
  expect(projectFileName("Ökonometrie: Übung/2")).toBe("ökonometrie-übung-2.compstats.json");
});

let counter = 0;

async function seededWorkspace(): Promise<Workspace> {
  counter += 1;
  const ws = createWorkspace(`test-pf-ws-${counter}`);
  await ws.setTitle("Week 4 — interactions");
  await ws.saveDataset({
    id: "d1",
    name: "cars.csv",
    source: "import",
    createdAt: 5,
    frame: { x: [1, NaN, 3], label: ["a", "b", "c"] },
    types: { x: "numeric", label: "categorical" },
  });
  await ws.putCell({ id: "c1", position: 1, kind: "text", text: "# Notes" });
  await ws.putCell({
    id: "c2",
    position: 2,
    kind: "analysis",
    tool: "scatter3d",
    datasetId: "d1",
    options: { x: "x", y: "x", z: "x", size: 6 },
    height: 600,
  });
  return ws;
}

function freshRegistry(): ProjectRegistry {
  counter += 1;
  let clock = 0;
  return createProjectRegistry(`test-pf-reg-${counter}`, () => ++clock);
}

test("exportProject captures title, datasets, and ordered cells under a versioned tag", async () => {
  const file = await exportProject(await seededWorkspace(), 123);
  expect(file.format).toBe("compstats-project");
  expect(file.version).toBe(1);
  expect(file.exportedAt).toBe(123);
  expect(file.title).toBe("Week 4 — interactions");
  expect(file.datasets.map((d) => d.id)).toEqual(["d1"]);
  expect(file.cells.map((c) => c.id)).toEqual(["c1", "c2"]);
});

const minimalFile = {
  format: "compstats-project",
  version: 1,
  exportedAt: 1,
  title: "t",
  datasets: [],
  cells: [],
};

test("parseProjectFile accepts a minimal valid file", () => {
  expect(parseProjectFile(JSON.stringify(minimalFile)).title).toBe("t");
});

test("parseProjectFile refuses files that are not a compstats export", () => {
  expect(() => parseProjectFile("not json {")).toThrow(/JSON/);
  expect(() => parseProjectFile(JSON.stringify({ hello: 1 }))).toThrow(/compstats/);
  expect(() => parseProjectFile(JSON.stringify([1, 2]))).toThrow(/compstats/);
});

test("parseProjectFile refuses a file from a newer app version", () => {
  expect(() =>
    parseProjectFile(JSON.stringify({ ...minimalFile, version: 2 })),
  ).toThrow(/newer/);
});

test("parseProjectFile refuses structural damage with a readable reason", () => {
  expect(() =>
    parseProjectFile(JSON.stringify({ ...minimalFile, title: 5 })),
  ).toThrow(/title/);
  expect(() =>
    parseProjectFile(JSON.stringify({ ...minimalFile, datasets: "x" })),
  ).toThrow(/datasets/);
  expect(() =>
    parseProjectFile(JSON.stringify({ ...minimalFile, cells: [{ id: "c", position: 1 }] })),
  ).toThrow(/cell/);

  const dataset = {
    id: "d",
    name: "n",
    source: "import",
    createdAt: 1,
    frame: { x: [1, 2] },
    types: { x: "numeric" },
  };
  // A numeric column holding a string.
  expect(() =>
    parseProjectFile(
      JSON.stringify({
        ...minimalFile,
        datasets: [{ ...dataset, frame: { x: [1, "oops"] } }],
      }),
    ),
  ).toThrow(/column/);
  // Ragged columns break the DataFrame invariant.
  expect(() =>
    parseProjectFile(
      JSON.stringify({
        ...minimalFile,
        datasets: [
          {
            ...dataset,
            frame: { x: [1, 2], label: ["only-one"] },
            types: { x: "numeric", label: "categorical" },
          },
        ],
      }),
    ),
  ).toThrow(/length/);
});

test("a project round-trips through export → text → import, NaN included", async () => {
  const file = await exportProject(await seededWorkspace(), 123);
  const parsed = parseProjectFile(serializeProject(file));

  const registry = freshRegistry();
  const entry = await importProject(parsed, registry);
  expect(entry.title).toBe("Week 4 — interactions");
  expect((await registry.list()).map((p) => p.id)).toEqual([entry.id]);

  const imported = createWorkspace(entry.dbName);
  expect(await imported.getTitle()).toBe("Week 4 — interactions");
  const dataset = await imported.getDataset("d1");
  expect(dataset?.frame["x"]).toEqual([1, NaN, 3]);
  expect(dataset?.frame["label"]).toEqual(["a", "b", "c"]);
  expect(dataset?.types["x"]).toBe("numeric");

  const cells = await imported.listCells();
  expect(cells.map((c) => c.id)).toEqual(["c1", "c2"]);
  const analysis = cells[1]!;
  if (analysis.kind !== "analysis") throw new Error("expected analysis cell");
  expect(analysis.datasetId).toBe("d1");
  expect(analysis.height).toBe(600);
});
