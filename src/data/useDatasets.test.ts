import { expect, test } from "bun:test";
import { createWorkspace, type StoredDataset, type Workspace } from "./workspace";
import { createDatasetList } from "./useDatasets";

let counter = 0;
function freshWorkspace(): Workspace {
  counter += 1;
  return createWorkspace(`test-dataset-list-${counter}`);
}

function dataset(id: string, name: string, createdAt: number): StoredDataset {
  return {
    id,
    name,
    source: "import",
    createdAt,
    frame: { x: [1, 2] },
    types: { x: "numeric" },
  };
}

test("refresh loads datasets in creation order", async () => {
  const ws = freshWorkspace();
  await ws.saveDataset(dataset("b", "second", 2));
  await ws.saveDataset(dataset("a", "first", 1));

  const list = createDatasetList(ws);
  await list.refresh();
  expect(list.datasets.value.map((d) => d.name)).toEqual(["first", "second"]);
});

test("rename and remove write through and update the list", async () => {
  const ws = freshWorkspace();
  await ws.saveDataset(dataset("a", "cars", 1));
  const list = createDatasetList(ws);
  await list.refresh();

  await list.rename("a", "vehicles");
  expect(list.datasets.value[0]?.name).toBe("vehicles");
  expect((await ws.getDataset("a"))?.name).toBe("vehicles");

  await list.remove("a");
  expect(list.datasets.value).toEqual([]);
  expect(await ws.getDataset("a")).toBeUndefined();
});
