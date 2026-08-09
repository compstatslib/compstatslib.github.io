import { expect, test } from "bun:test";
import { syncLanding } from "./landing";
import { createViewState, type HashLocation } from "./viewState";

function element(): HTMLElement {
  return document.createElement("div");
}

test("the landing route shows the static element", () => {
  const el = element();
  el.hidden = true;
  syncLanding(el, { view: "landing" });
  expect(el.hidden).toBe(false);
});

test("every app route hides the static element", () => {
  for (const route of [
    { view: "gallery" } as const,
    { view: "tool", tool: "tTest" } as const,
    { view: "notebook" } as const,
  ]) {
    const el = element();
    syncLanding(el, route);
    expect(el.hidden).toBe(true);
  }
});

test("a missing element is not an error", () => {
  expect(() => syncLanding(null, { view: "landing" })).not.toThrow();
});

// The returning visitor: no hash in the URL, but a remembered route. The
// app opens that route without writing the hash, so a landing that read
// location.hash on its own would show over the tool. It reads the same view
// state instead, and this test holds that wiring.
test("a remembered route hides the landing, even with no hash in the URL", () => {
  const location: HashLocation = {
    getHash: () => "",
    setHash: () => {},
    listen: () => {},
  };
  const prefs = { getItem: () => "#/play/sampling", setItem: () => {} };
  const el = document.createElement("div");

  syncLanding(el, createViewState(location, prefs).route.value);

  expect(el.hidden).toBe(true);
});
