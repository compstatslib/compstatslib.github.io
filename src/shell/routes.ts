import { resolveToolId, type ToolId } from "../tools/registry";

/**
 * The app's four views (PLAN-003 Q4, PLAN-007), as hash routes so any
 * unconfigured static host can serve deep links: the fragment never reaches
 * the server. Tool links are the shareable thing; notebooks travel as export
 * files, so no notebook ids appear in URLs.
 *
 * `#/` is the landing, the static front door that lives in `index.html` and
 * paints before the bundle. The gallery and its tools share one namespace,
 * `#/play` and `#/play/<toolId>` (PLAN-007 Q10), so the URL says the same
 * word as the door that leads to it. The notebook keeps its own top-level
 * `#/notebook` (Q12): it is meant to grow past a mode of the playground.
 */
export type Route =
  | { readonly view: "landing" }
  | { readonly view: "gallery" }
  | { readonly view: "tool"; readonly tool: ToolId }
  | { readonly view: "notebook" };

export function formatRoute(route: Route): string {
  switch (route.view) {
    case "landing":
      return "#/";
    case "gallery":
      return "#/play";
    case "tool":
      return `#/play/${route.tool}`;
    case "notebook":
      return "#/notebook";
  }
}

/**
 * Reads a location.hash; anything unknown lands on the landing (PLAN-007
 * Q4), because a broken link deserves the page that explains the project. A
 * retired tool id (the Q17 merge) opens the tool that absorbed it, so old
 * deep links keep working.
 */
export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (parts.length === 1 && parts[0] === "notebook") return { view: "notebook" };
  if (parts[0] === "play") {
    if (parts.length === 1) return { view: "gallery" };
    if (parts.length === 2) {
      const tool = resolveToolId(parts[1]);
      if (tool !== undefined) return { view: "tool", tool };
    }
  }
  return { view: "landing" };
}
