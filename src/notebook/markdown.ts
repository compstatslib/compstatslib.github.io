import { marked } from "marked";

/**
 * Render a text cell's markdown to HTML. Newlines between tags are dropped
 * (they carry no meaning in HTML); newlines inside text stay, rendering as
 * spaces. Sanitize before any sharing feature ships (PLAN-001 Q9).
 */
export function renderMarkdown(text: string): string {
  const html = marked.parse(text, { async: false });
  return html.trim().replace(/>\n</g, "><");
}
