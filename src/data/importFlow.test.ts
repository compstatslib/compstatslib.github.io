import { expect, test } from "bun:test";
import { createWorkspace, type Workspace } from "./workspace";
import { createImportFlow, datasetNameFromFile } from "./importFlow";
import { demoDatasets } from "./demos";

let counter = 0;
function freshWorkspace(): Workspace {
  counter += 1;
  return createWorkspace(`test-import-flow-${counter}`);
}

const CSV = "x,label\n1,a\n2,b\nNA,c\n";

test("datasetNameFromFile strips the extension only", () => {
  expect(datasetNameFromFile("cars.csv")).toBe("cars");
  expect(datasetNameFromFile("my.data.tsv")).toBe("my.data");
  expect(datasetNameFromFile("plain")).toBe("plain");
});

test("start builds a preview with inferred types and the file's base name", () => {
  const flow = createImportFlow(freshWorkspace());
  flow.start("cars.csv", CSV);

  expect(flow.error.value).toBeNull();
  expect(flow.name.value).toBe("cars");
  expect(flow.preview.value?.types).toEqual({ x: "numeric", label: "categorical" });
  expect(flow.preview.value?.rowCount).toBe(3);
  expect(flow.preview.value?.frame["x"]).toEqual([1, 2, NaN]);
});

test("overrideType re-parses the column under the new type", () => {
  const flow = createImportFlow(freshWorkspace());
  flow.start("cars.csv", CSV);

  flow.overrideType("x", "categorical");
  expect(flow.preview.value?.types["x"]).toBe("categorical");
  expect(flow.preview.value?.frame["x"]).toEqual(["1", "2", "NA"]);

  flow.overrideType("x", "numeric");
  expect(flow.preview.value?.frame["x"]).toEqual([1, 2, NaN]);
});

test("start with unusable text sets an error instead of throwing", () => {
  const flow = createImportFlow(freshWorkspace());
  flow.start("empty.csv", "   ");
  expect(flow.preview.value).toBeNull();
  expect(flow.error.value).toContain("no data");
});

test("commit stores the previewed dataset under the (possibly edited) name", async () => {
  const ws = freshWorkspace();
  const flow = createImportFlow(ws);
  flow.start("cars.csv", CSV);
  flow.name.value = "my cars";

  const stored = await flow.commit();
  expect(stored.source).toBe("import");
  expect(stored.name).toBe("my cars");

  const back = await ws.getDataset(stored.id);
  expect(back?.frame["label"]).toEqual(["a", "b", "c"]);
  expect(back?.types["x"]).toBe("numeric");
});

test("commit without a preview rejects", async () => {
  const flow = createImportFlow(freshWorkspace());
  expect(flow.commit()).rejects.toThrow();
});

test("commitDemo stores a bundled demo as a demo-source dataset", async () => {
  const ws = freshWorkspace();
  const flow = createImportFlow(ws);
  const demo = demoDatasets()[0]!;

  const stored = await flow.commitDemo(demo);
  expect(stored.source).toBe("demo");
  expect(stored.name).toBe(demo.name);
  expect((await ws.getDataset(stored.id))?.types).toEqual(demo.types);
});
