import { expect, test } from "bun:test";
import Dexie from "dexie";
import { createWorkspace } from "./workspace";
import { createProjectRegistry, type ProjectRegistry } from "./projects";

let counter = 0;

/** Fresh registry DB per test, with a deterministic incrementing clock. */
function freshRegistry(): ProjectRegistry {
  counter += 1;
  let clock = 0;
  return createProjectRegistry(`test-projects-${counter}`, () => ++clock);
}

test("the registry starts empty", async () => {
  expect(await freshRegistry().list()).toEqual([]);
});

test("exists reports stored state without creating the registry", async () => {
  // Reading an absent registry would create it, so the caller probes first
  // (PLAN-008 slice 3): a visitor to the gallery must leave no database.
  counter += 1;
  const name = `test-projects-${counter}`;
  const registry = createProjectRegistry(name, () => 1);
  expect(await registry.exists(`${name}-legacy`)).toBe(false);
  expect(await Dexie.exists(name)).toBe(false);

  await registry.create("first");
  expect(await registry.exists(`${name}-legacy`)).toBe(true);
});

test("exists also reports a legacy workspace waiting to be adopted", async () => {
  counter += 1;
  const name = `test-projects-${counter}`;
  const legacy = `${name}-legacy`;
  const registry = createProjectRegistry(name, () => 1);
  await createWorkspace(legacy).setTitle("old work");

  expect(await registry.exists(legacy)).toBe(true);
  expect(await Dexie.exists(name)).toBe(false);
});

test("create registers a project and list returns it", async () => {
  const registry = freshRegistry();
  const entry = await registry.create("Week 4 — interactions");
  expect(entry.title).toBe("Week 4 — interactions");
  expect(entry.dbName).not.toBe("");
  expect(await registry.list()).toEqual([entry]);
  expect(await registry.get(entry.id)).toEqual(entry);
});

test("each project gets its own database name", async () => {
  const registry = freshRegistry();
  const a = await registry.create("A");
  const b = await registry.create("B");
  expect(a.dbName).not.toBe(b.dbName);
});

test("list orders by most recently opened; touch reorders", async () => {
  const registry = freshRegistry();
  const a = await registry.create("A");
  await registry.create("B");
  expect((await registry.list()).map((p) => p.title)).toEqual(["B", "A"]);

  await registry.touch(a.id);
  expect((await registry.list()).map((p) => p.title)).toEqual(["A", "B"]);
});

test("remove drops the entry and deletes the project's database", async () => {
  const registry = freshRegistry();
  const entry = await registry.create("doomed");
  // Materialize the project's database with real content.
  await createWorkspace(entry.dbName).setTitle("doomed");
  expect(await Dexie.exists(entry.dbName)).toBe(true);

  await registry.remove(entry.id);
  expect(await registry.list()).toEqual([]);
  expect(await Dexie.exists(entry.dbName)).toBe(false);
});

test("setTitle renames the listed project", async () => {
  const registry = freshRegistry();
  const entry = await registry.create("draft");
  await registry.setTitle(entry.id, "Final analysis");
  expect((await registry.get(entry.id))?.title).toBe("Final analysis");
});

test("ensureAdopted registers an existing legacy workspace in place, with its title", async () => {
  counter += 1;
  const legacy = `test-legacy-${counter}`;
  await createWorkspace(legacy).setTitle("My notebook");

  const registry = freshRegistry();
  await registry.ensureAdopted(legacy);
  const listed = await registry.list();
  expect(listed.map((p) => [p.dbName, p.title])).toEqual([[legacy, "My notebook"]]);
});

test("ensureAdopted is one-shot: no duplicates, no resurrection after remove", async () => {
  counter += 1;
  const legacy = `test-legacy-${counter}`;
  await createWorkspace(legacy).setTitle("My notebook");

  const registry = freshRegistry();
  await registry.ensureAdopted(legacy);
  await registry.ensureAdopted(legacy);
  const listed = await registry.list();
  expect(listed.length).toBe(1);

  // The user deletes the adopted project, then the app boots again with a
  // database of the same name present: it must stay deleted.
  await registry.remove(listed[0]!.id);
  await createWorkspace(legacy).setTitle("recreated");
  await registry.ensureAdopted(legacy);
  expect(await registry.list()).toEqual([]);
});

test("ensureAdopted on a fresh install registers nothing and must not create the legacy database", async () => {
  counter += 1;
  const legacy = `test-legacy-${counter}`;
  const registry = freshRegistry();
  await registry.ensureAdopted(legacy);
  expect(await registry.list()).toEqual([]);
  expect(await Dexie.exists(legacy)).toBe(false);
});
