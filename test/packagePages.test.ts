// The two package pages (user, 2026-08-09). Each one is static HTML with its
// own unfurl, so a link to it shares as itself and not as the landing. They
// load no JavaScript, so these assertions read the files as text.
import { expect, test } from "bun:test";

const PAGES = [
  {
    dir: "r",
    name: "compstatslib",
    install: 'install.packages("compstatslib")',
    // Where it is published, then where its source lives.
    links: [
      "https://cran.r-project.org/package=compstatslib",
      "https://github.com/compstatslib/compstatslib",
    ],
  },
  {
    dir: "ts",
    name: "@compstats/core",
    install: "bun add @compstats/core",
    links: [
      "https://www.npmjs.com/package/@compstats/core",
      "https://github.com/compstatslib/compstatslib-ts",
    ],
  },
] as const;

const pages = await Promise.all(
  PAGES.map(async (page) => ({
    ...page,
    html: await Bun.file(new URL(`../${page.dir}/index.html`, import.meta.url)).text(),
  })),
);

/** The content of <meta name="x"> or <meta property="x">, or undefined. */
function meta(html: string, name: string): string | undefined {
  const tag = html.match(
    new RegExp(`<meta[^>]*(?:name|property)="${name}"[^>]*>`, "i"),
  )?.[0];
  return tag?.match(/content="([^"]*)"/i)?.[1];
}

for (const page of pages) {
  test(`the ${page.dir} page names itself in the head`, () => {
    expect(page.html).toMatch(/<title>[^<]+<\/title>/);
    expect(meta(page.html, "description")).toBeTruthy();
    expect(meta(page.html, "og:title")).toContain(page.name);
  });

  test(`the ${page.dir} page unfurls as its own page`, () => {
    expect(meta(page.html, "og:url")).toBe(`https://compstatslib.github.io/${page.dir}/`);
    expect(meta(page.html, "og:image")).toStartWith("https://");
    expect(meta(page.html, "og:description")).toBeTruthy();
    expect(meta(page.html, "twitter:card")).toBeTruthy();
    expect(page.html).toContain(`rel="canonical" href="https://compstatslib.github.io/${page.dir}/"`);
  });

  test(`the ${page.dir} page loads no JavaScript`, () => {
    expect(page.html).not.toContain("<script");
  });

  test(`the ${page.dir} page says how to install it and where it lives`, () => {
    const flat = page.html.replace(/\s+/g, " ");
    expect(flat).toContain(page.name);
    expect(flat).toContain(page.install);
    for (const link of page.links) expect(flat).toContain(link);
  });

  test(`the ${page.dir} page leads back to the site and into the playground`, () => {
    expect(page.html).toContain('href="../"');
    expect(page.html).toContain('href="../#/play"');
  });
}
