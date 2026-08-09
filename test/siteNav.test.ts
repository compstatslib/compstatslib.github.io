// The site nav names the three parts of the project, and it is written four
// times: once in each static page, and once in ShellBar.vue (PLAN-007 Q19).
// A static page cannot import the component, so this test is what keeps the
// four copies saying the same thing.
import { expect, test } from "bun:test";

const read = (path: string): Promise<string> =>
  Bun.file(new URL(`../${path}`, import.meta.url)).text();

const [landing, rPage, tsPage, shellBar] = await Promise.all([
  read("index.html"),
  read("r/index.html"),
  read("ts/index.html"),
  read("src/components/ShellBar.vue"),
]);

const LABELS = ["Playground", "R package", "TS/JS package"] as const;

// Each bar links every section it is not on. The targets are relative, and
// the depth of the file decides the prefix.
const BARS = [
  {
    name: "the landing",
    html: landing,
    current: null,
    links: ["#/play", "./r/", "./ts/"],
  },
  { name: "the R page", html: rPage, current: "R package", links: ["../#/play", "../ts/"] },
  {
    name: "the TS page",
    html: tsPage,
    current: "TS/JS package",
    links: ["../#/play", "../r/"],
  },
  { name: "ShellBar", html: shellBar, current: "Playground", links: ["./r/", "./ts/"] },
] as const;

for (const bar of BARS) {
  test(`${bar.name} names all three parts of the project`, () => {
    for (const label of LABELS) expect(bar.html).toContain(label);
  });

  test(`${bar.name} marks one current section and no more`, () => {
    const marked = [...bar.html.matchAll(/class="site-link[^"]*\bon\b[^"]*"/g)];
    expect(marked).toHaveLength(bar.current === null ? 0 : 1);
    if (bar.current !== null) expect(bar.html).toContain('aria-current="page"');
  });

  test(`${bar.name} links every section it is not on`, () => {
    for (const href of bar.links) expect(bar.html).toContain(`href="${href}"`);
  });
}

// The two levels need two shapes. The pill group means the modes of the
// playground and nothing else, so no static page may draw one.
test("only the playground bar draws the mode toggle", () => {
  expect(shellBar).toContain('class="tabs"');
  for (const page of [landing, rPage, tsPage]) expect(page).not.toContain("tabs");
});
