import { expect, test } from "bun:test";
import { createViewState, type HashLocation } from "./viewState";

/** A fake location: setHash fires the listener like a browser hashchange. */
function fakeLocation(initial = ""): HashLocation & { hash: string } {
  const listeners: Array<() => void> = [];
  const loc = {
    hash: initial,
    getHash: () => loc.hash,
    setHash(next: string) {
      loc.hash = next;
      for (const fire of listeners) fire();
    },
    listen(fire: () => void) {
      listeners.push(fire);
    },
  };
  return loc;
}

test("the initial route comes from the location hash", () => {
  expect(createViewState(fakeLocation("#/notebook")).route.value).toEqual({
    view: "notebook",
  });
  expect(createViewState(fakeLocation("#/play/tTest")).route.value).toEqual({
    view: "tool",
    tool: "tTest",
  });
  expect(createViewState(fakeLocation("")).route.value).toEqual({ view: "landing" });
});

test("go() updates the route and writes the hash", () => {
  const loc = fakeLocation("#/play");
  const state = createViewState(loc);
  state.go({ view: "tool", tool: "moderation3d" });
  expect(state.route.value).toEqual({ view: "tool", tool: "moderation3d" });
  expect(loc.hash).toBe("#/play/moderation3d");
});

test("an outside hash change (back button, typed URL) updates the route", () => {
  const loc = fakeLocation("#/play");
  const state = createViewState(loc);
  loc.setHash("#/notebook");
  expect(state.route.value).toEqual({ view: "notebook" });
});

test("an unknown outside hash lands on the landing (PLAN-007 Q4)", () => {
  const loc = fakeLocation("#/play");
  const state = createViewState(loc);
  loc.setHash("#/bogus/route");
  expect(state.route.value).toEqual({ view: "landing" });
});

function fakePrefs(seed: Record<string, string> = {}) {
  const store = new Map(Object.entries(seed));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
}

test("the first visit lands on the landing (Q2, PLAN-007)", () => {
  const loc = fakeLocation("");
  const state = createViewState(loc, fakePrefs());
  expect(state.route.value).toEqual({ view: "landing" });
});

test("a later visit opens at the last point, tool views included (Q2/Q8)", () => {
  const loc = fakeLocation("");
  const prefs = fakePrefs({ "compstats.lastRoute": "#/play/sampling" });
  const state = createViewState(loc, prefs);
  expect(state.route.value).toEqual({ view: "tool", tool: "sampling" });
});

test("an explicit hash in the URL wins over the remembered route", () => {
  const loc = fakeLocation("#/notebook");
  const prefs = fakePrefs({ "compstats.lastRoute": "#/play/sampling" });
  const state = createViewState(loc, prefs);
  expect(state.route.value).toEqual({ view: "notebook" });
});

test("every navigation is remembered for the next visit", () => {
  const loc = fakeLocation("");
  const prefs = fakePrefs();
  const state = createViewState(loc, prefs);
  state.go({ view: "tool", tool: "pca" });
  expect(prefs.getItem("compstats.lastRoute")).toBe("#/play/pca");
  loc.setHash("#/notebook");
  expect(prefs.getItem("compstats.lastRoute")).toBe("#/notebook");
});
