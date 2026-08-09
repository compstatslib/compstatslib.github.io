import { expect, test } from "bun:test";
import Dexie from "dexie";
import { legacyScratchNames, sweepToolDatabases } from "./legacyScratch";
import { createWorkspace } from "./workspace";
import { toolList } from "../tools/registry";

test("the name list covers every tool and the two retired ids", () => {
  // The app knows every name it ever wrote, so the sweep enumerates instead
  // of asking indexedDB.databases(), which Firefox does not implement.
  expect(legacyScratchNames.length).toBe(toolList.length + 2);
  for (const tool of toolList) {
    expect(legacyScratchNames).toContain(`compstats-t-${tool.id}`);
  }
  expect(legacyScratchNames).toContain("compstats-t-pcaSandbox");
  expect(legacyScratchNames).toContain("compstats-t-logitSandbox");
});

test("the sweep deletes the tool databases and counts what it found", async () => {
  // Written the way a tool used to write them, through a workspace.
  await createWorkspace("compstats-t-tTest").setTitle("t-test power");
  await createWorkspace("compstats-t-pcaSandbox").setTitle("PCA");

  expect(await sweepToolDatabases()).toBe(2);
  expect(await Dexie.exists("compstats-t-tTest")).toBe(false);
  expect(await Dexie.exists("compstats-t-pcaSandbox")).toBe(false);
});

test("a second sweep finds nothing and deletes nothing", async () => {
  expect(await sweepToolDatabases()).toBe(0);
});
