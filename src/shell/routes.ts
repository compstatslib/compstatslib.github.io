import { getTool, type ToolId } from "../tools/registry";

/**
 * The app's three views (PLAN-003 Q4), as hash routes so any unconfigured
 * static host can serve deep links: the fragment never reaches the server.
 * Tool links are the shareable thing; notebooks travel as export files, so
 * no notebook ids appear in URLs.
 */
export type Route =
  | { readonly view: "gallery" }
  | { readonly view: "tool"; readonly tool: ToolId }
  | { readonly view: "notebook" };

export function formatRoute(route: Route): string {
  switch (route.view) {
    case "gallery":
      return "#/tools";
    case "tool":
      return `#/tools/${route.tool}`;
    case "notebook":
      return "#/notebook";
  }
}

/** Reads a location.hash; anything unknown lands on the gallery. */
export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (parts.length === 1 && parts[0] === "notebook") return { view: "notebook" };
  if (parts[0] === "tools" && parts.length === 2) {
    const tool = parts[1] as ToolId;
    if (getTool(tool) !== undefined) return { view: "tool", tool };
  }
  return { view: "gallery" };
}
