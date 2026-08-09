import { shallowRef, type InjectionKey, type Ref } from "vue";
import { formatRoute, parseRoute, type Route } from "./routes";

/** main.ts provides go() under this key; ShellBar and the views inject it. */
export const GoKey: InjectionKey<(route: Route) => void> = Symbol("shell-go");

/**
 * The whole view state, under a second key. main.ts owns it now, because
 * the static landing lives outside the Vue tree and has to follow the same
 * route (PLAN-007 task 2.8). App.vue injects it to pick a view.
 */
export const ViewStateKey: InjectionKey<ViewState> = Symbol("shell-view-state");

/** The subset of window/location the view state needs; injected for tests. */
export interface HashLocation {
  getHash(): string;
  setHash(hash: string): void;
  /** Registers a hashchange listener. */
  listen(fire: () => void): void;
}

export function windowHashLocation(): HashLocation {
  return {
    getHash: () => window.location.hash,
    setHash(hash) {
      window.location.hash = hash;
    },
    listen(fire) {
      window.addEventListener("hashchange", fire);
    },
  };
}

export interface ViewState {
  /** The current view, parsed from the hash. */
  readonly route: Ref<Route>;
  /** Navigates: sets the route now and writes the hash for the URL bar. */
  go(route: Route): void;
}

/** The subset of Storage the view state needs; injected for tests. */
export interface PrefsLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const LAST_ROUTE_KEY = "compstats.lastRoute";

/**
 * One `hashchange` listener instead of a router library (PLAN-003 Q4).
 * The hash is the source of truth: go() writes it, the browser's back
 * button and typed URLs change it, and the listener folds both into the
 * same reactive route.
 *
 * With prefs, the app remembers its last point (Q2/Q8): an explicit hash
 * in the URL wins, then the stored route, then the gallery — the first
 * visit's front door.
 */
export function createViewState(location: HashLocation, prefs?: PrefsLike): ViewState {
  const remember = (route: Route): void =>
    prefs?.setItem(LAST_ROUTE_KEY, formatRoute(route));

  const initial =
    location.getHash() === ""
      ? parseRoute(prefs?.getItem(LAST_ROUTE_KEY) ?? "")
      : parseRoute(location.getHash());
  const route = shallowRef(initial);
  remember(initial);

  location.listen(() => {
    route.value = parseRoute(location.getHash());
    remember(route.value);
  });
  return {
    route,
    go(next) {
      route.value = next;
      remember(next);
      location.setHash(formatRoute(next));
    },
  };
}
