import type { Route } from "./routes";

/**
 * Shows the static landing for `#/`, and hides it for every app route
 * (PLAN-007 Q2). The landing is markup in `index.html`, not a component: Vue
 * clears the element it mounts, so the landing sits beside `#app` and this
 * function is the only thing that moves it.
 *
 * It takes the element instead of reading the document, so a test can pass a
 * plain element and no window is needed.
 */
export function syncLanding(el: HTMLElement | null, route: Route): void {
  if (el === null) return;
  el.hidden = route.view !== "landing";
}
