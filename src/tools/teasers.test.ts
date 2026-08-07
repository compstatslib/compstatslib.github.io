import { expect, test } from "bun:test";
import { toolList } from "./registry";
import { toolTeaser } from "./teasers";

test("every registered tool has a static SVG teaser", () => {
  for (const tool of toolList) {
    const svg = toolTeaser(tool.id);
    expect(svg).toContain("<svg");
    expect(svg).toContain("viewBox");
  }
});
