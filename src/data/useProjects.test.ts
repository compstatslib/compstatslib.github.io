import { expect, test } from "bun:test";
import { createWorkspace } from "./workspace";
import { createProjectRegistry, type ProjectRegistry } from "./projects";
import { exportProject, serializeProject } from "./projectFile";
import { createProjectSwitcher, type ProjectSwitcher } from "./useProjects";

let counter = 0;

interface Harness {
  switcher: ProjectSwitcher;
  registry: ProjectRegistry;
  prefs: Map<string, string>;
}

function harness(prefs = new Map<string, string>()): Harness {
  counter += 1;
  let clock = 0;
  const registry = createProjectRegistry(`test-sw-${counter}`, () => ++clock);
  const switcher = createProjectSwitcher(registry, {
    getItem: (key) => prefs.get(key) ?? null,
    setItem: (key, value) => void prefs.set(key, value),
  });
  return { switcher, registry, prefs };
}

test("init on a fresh install creates and opens one untitled project", async () => {
  const { switcher } = harness();
  await switcher.init();
  expect(switcher.projects.value.length).toBe(1);
  expect(switcher.current.value?.id).toBe(switcher.projects.value[0]!.id);
  expect(switcher.current.value?.title).toBe("");
});

test("init reopens the last-open project; a stale pref falls back to the most recent", async () => {
  const { switcher, registry, prefs } = harness();
  const a = await registry.create("A");
  await registry.create("B");
  prefs.set("compstats.lastProjectId", a.id);
  await switcher.init();
  expect(switcher.current.value?.id).toBe(a.id);

  const stale = harness(new Map([["compstats.lastProjectId", "gone"]]));
  const c = await stale.registry.create("C");
  await stale.switcher.init();
  expect(stale.switcher.current.value?.id).toBe(c.id);
});

test("open switches, moves the project to the front, and persists the pref", async () => {
  const { switcher, registry, prefs } = harness();
  const a = await registry.create("A");
  await registry.create("B");
  await switcher.init();
  await switcher.open(a.id);
  expect(switcher.current.value?.id).toBe(a.id);
  expect(switcher.projects.value[0]!.id).toBe(a.id);
  expect(prefs.get("compstats.lastProjectId")).toBe(a.id);
});

test("create opens a fresh untitled project", async () => {
  const { switcher, registry } = harness();
  await registry.create("existing");
  await switcher.init();
  await switcher.create();
  expect(switcher.projects.value.length).toBe(2);
  expect(switcher.current.value?.title).toBe("");
  expect(switcher.current.value?.id).toBe(switcher.projects.value[0]!.id);
});

test("remove deletes a closed project and keeps the open one current", async () => {
  const { switcher, registry } = harness();
  const a = await registry.create("A");
  const b = await registry.create("B");
  await switcher.open(b.id);
  await switcher.remove(a.id);
  expect(switcher.projects.value.map((p) => p.id)).toEqual([b.id]);
  expect(switcher.current.value?.id).toBe(b.id);
});

test("remove of the open project switches to the most recent remaining one", async () => {
  const { switcher, registry, prefs } = harness();
  const a = await registry.create("A");
  const b = await registry.create("B");
  await switcher.open(a.id);
  await switcher.open(b.id);
  await switcher.remove(b.id);
  expect(switcher.projects.value.map((p) => p.id)).toEqual([a.id]);
  expect(switcher.current.value?.id).toBe(a.id);
  expect(prefs.get("compstats.lastProjectId")).toBe(a.id);
});

test("remove of the last project opens a fresh blank one", async () => {
  const { switcher, registry } = harness();
  await switcher.init();
  const doomed = switcher.current.value!;
  await switcher.remove(doomed.id);
  expect(switcher.projects.value.length).toBe(1);
  expect(switcher.current.value?.id).not.toBe(doomed.id);
  expect(switcher.current.value?.title).toBe("");
  expect(await registry.get(doomed.id)).toBeUndefined();
});

test("setTitle writes through to the registry list and the current entry", async () => {
  const { switcher } = harness();
  await switcher.init();
  await switcher.setTitle("Week 4");
  expect(switcher.current.value?.title).toBe("Week 4");
  expect(switcher.projects.value[0]!.title).toBe("Week 4");
});

test("importText opens a new project from a valid export and reports bad files", async () => {
  counter += 1;
  const source = createWorkspace(`test-sw-src-${counter}`);
  await source.setTitle("Imported");
  await source.putCell({ id: "c1", position: 1, kind: "text", text: "hi" });
  const text = serializeProject(await exportProject(source, 1));

  const { switcher } = harness();
  await switcher.init();
  expect(await switcher.importText(text)).toBe(true);
  expect(switcher.current.value?.title).toBe("Imported");
  expect(switcher.importError.value).toBe("");
  const cells = await createWorkspace(switcher.current.value!.dbName).listCells();
  expect(cells.map((c) => c.id)).toEqual(["c1"]);

  const before = switcher.current.value?.id;
  expect(await switcher.importText("garbage")).toBe(false);
  expect(switcher.importError.value).toContain("JSON");
  expect(switcher.current.value?.id).toBe(before);
});
