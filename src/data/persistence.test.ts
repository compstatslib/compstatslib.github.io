import { expect, test } from "bun:test";
import { createStorageConsent, type StorageManagerLike } from "./persistence";

const ASKED_KEY = "compstats.storageAsked";

/** Lets a pending ask() run its own awaits before the state is read. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function prefs(seed: Record<string, string> = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    like: {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => void map.set(key, value),
      removeItem: (key: string) => void map.delete(key),
    },
  };
}

function storage(
  persisted: boolean,
  grants: boolean | "throws" = true,
): StorageManagerLike & { persistCalls: () => number } {
  let calls = 0;
  return {
    persistCalls: () => calls,
    persisted: () => Promise.resolve(persisted),
    persist() {
      calls += 1;
      return grants === "throws"
        ? Promise.reject(new Error("blocked"))
        : Promise.resolve(grants);
    },
  };
}

test("a browser that already grants storage is never asked again", async () => {
  const store = storage(true);
  const record = prefs();
  const consent = createStorageConsent(store, record.like);

  await consent.ask();
  expect(consent.state.value).toBe("idle");
  expect(consent.outcome.value).toBe("persisted");
  expect(store.persistCalls()).toBe(0);
  expect(record.map.size).toBe(0);
});

test("a browser with no storage manager lets the write through", async () => {
  const consent = createStorageConsent(undefined, prefs().like);
  await consent.ask();
  expect(consent.state.value).toBe("idle");
  expect(consent.outcome.value).toBe("unavailable");
});

test("the first write opens the modal, and waits for the answer", async () => {
  const store = storage(false, true);
  const consent = createStorageConsent(store, prefs().like);

  let through = false;
  const write = consent.ask().then(() => void (through = true));
  await flush();
  expect(consent.state.value).toBe("asking");
  expect(through).toBe(false);

  await consent.answer(true);
  await write;
  expect(through).toBe(true);
  expect(consent.outcome.value).toBe("persisted");
  expect(store.persistCalls()).toBe(1);
});

test("a yes the browser refuses explains itself, and the write still goes", async () => {
  const store = storage(false, false);
  const consent = createStorageConsent(store, prefs().like);

  const write = consent.ask();
  await flush();
  await consent.answer(true);
  await write;

  expect(consent.outcome.value).toBe("denied");
  // The modal stays up to say what a denial costs and how to undo it.
  expect(consent.state.value).toBe("explaining");
  consent.dismiss();
  expect(consent.state.value).toBe("idle");
});

test("a refusal is remembered, and never asks a second time", async () => {
  const store = storage(false, true);
  const record = prefs();
  const consent = createStorageConsent(store, record.like);

  const write = consent.ask();
  await flush();
  await consent.answer(false);
  await write;
  expect(consent.outcome.value).toBe("refused");
  expect(store.persistCalls()).toBe(0);
  expect(record.map.get(ASKED_KEY)).toBeTruthy();
  consent.dismiss();

  // The same session asks no more.
  await consent.ask();
  expect(consent.state.value).toBe("idle");

  // Neither does the next one: the record outlives the page.
  const later = createStorageConsent(store, record.like);
  await later.ask();
  expect(later.state.value).toBe("idle");
  expect(store.persistCalls()).toBe(0);
});

test("a rejected request counts as denied instead of throwing", async () => {
  const consent = createStorageConsent(storage(false, "throws"), prefs().like);
  const write = consent.ask();
  await flush();
  await consent.answer(true);
  await write;
  expect(consent.outcome.value).toBe("denied");
});

test("one modal serves every write waiting on the same answer", async () => {
  const store = storage(false, true);
  const consent = createStorageConsent(store, prefs().like);

  const writes = Promise.all([consent.ask(), consent.ask(), consent.ask()]);
  await flush();
  expect(consent.state.value).toBe("asking");
  await consent.answer(true);
  await writes;
  expect(store.persistCalls()).toBe(1);
});

test("reask forgets the answer and puts the question back (Q5)", async () => {
  const store = storage(false, true);
  const record = prefs();
  const consent = createStorageConsent(store, record.like);

  const write = consent.ask();
  await flush();
  await consent.answer(false);
  await write;
  consent.dismiss();

  await consent.reask();
  expect(record.map.get(ASKED_KEY)).toBeUndefined();
  expect(consent.state.value).toBe("asking");
  expect(consent.outcome.value).toBe("unknown");

  await consent.answer(true);
  expect(consent.outcome.value).toBe("persisted");
});

test("reask on a browser that already grants says so instead of asking", async () => {
  const consent = createStorageConsent(storage(true), prefs().like);
  await consent.reask();
  expect(consent.state.value).toBe("explaining");
  expect(consent.outcome.value).toBe("persisted");
});
