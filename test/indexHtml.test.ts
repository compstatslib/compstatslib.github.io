// The front door is static HTML (PLAN-007 Q2), so these assertions read
// index.html as text. An unfurler reads the same bytes: it runs no
// JavaScript, so anything the bundle adds later is invisible to it.
import { expect, test } from "bun:test";
import { galleryGroups } from "../src/tools/registry";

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

test("the Online Playground door opens the app's hash", () => {
  expect(html).toContain('href="#/play"');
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
