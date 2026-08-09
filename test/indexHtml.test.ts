// The front door is static HTML (PLAN-007 Q2), so these assertions read
// index.html as text. An unfurler reads the same bytes: it runs no
// JavaScript, so anything the bundle adds later is invisible to it.
import { expect, test } from "bun:test";
import { galleryGroups } from "../src/tools/registry";
import { toolTeaser } from "../src/tools/teasers";

const html = await Bun.file(new URL("../index.html", import.meta.url)).text();

/** The content of <meta name="x"> or <meta property="x">, or undefined. */
function meta(name: string): string | undefined {
  const tag = html.match(
    new RegExp(`<meta[^>]*(?:name|property)="${name}"[^>]*>`, "i"),
  )?.[0];
  return tag?.match(/content="([^"]*)"/i)?.[1];
}

test("the head carries a title and a description", () => {
  expect(html).toMatch(/<title>CompStatsLib[^<]*<\/title>/);
  expect(meta("description")).toBeTruthy();
});

test("the head carries the unfurl tags", () => {
  for (const name of [
    "og:title",
    "og:description",
    "og:url",
    "og:image",
    "twitter:card",
  ]) {
    expect(meta(name)).toBeTruthy();
  }
});

test("the unfurl URLs are absolute, because an unfurler resolves nothing", () => {
  expect(meta("og:url")).toStartWith("https://");
  expect(meta("og:image")).toStartWith("https://");
});

test("the head carries a canonical link", () => {
  const canonical = html
    .match(/<link[^>]*rel="canonical"[^>]*>/i)?.[0]
    ?.match(/href="([^"]*)"/i)?.[1];
  expect(canonical).toStartWith("https://");
});

test("the body holds the landing element, hidden until the route says otherwise", () => {
  expect(html).toMatch(/<div id="landing"[^>]*hidden/);
});

test("the landing element holds the name and all three doors", () => {
  const landing = html.slice(html.indexOf('<div id="landing"'), html.indexOf('<div id="app"'));
  for (const text of [
    "CompStatsLib",
    "Online Playground",
    "R Package",
    "TS/JS Package",
  ]) {
    expect(landing).toContain(text);
  }
});

test("each door opens what its label names", () => {
  expect(html).toContain('href="#/play"');
  expect(html).toContain('href="./r/"');
  expect(html).toContain('href="./ts/"');
});

// The landing is static, so it cannot read the registry. This holds the
// copy in step with it instead (task 2.10): rename a family in the gallery
// and this test says the front door still says the old name.
test("the tool-family cards say what galleryGroups says", () => {
  const flat = html.replace(/\s+/g, " ");
  for (const group of galleryGroups) {
    expect(flat).toContain(group.name);
    expect(flat).toContain(group.caption);
  }
});

// Each card draws the gallery teaser of the first tool of its family, so the
// same picture greets a visitor before and after the door. Redraw a teaser
// and this test says the front door still shows the old one.
test("the tool-family cards draw the gallery's own teasers", () => {
  const flat = html.replace(/\s+/g, " ");
  for (const group of galleryGroups) {
    expect(flat).toContain(toolTeaser(group.tools[0].id).replace(/\s+/g, " "));
  }
});
