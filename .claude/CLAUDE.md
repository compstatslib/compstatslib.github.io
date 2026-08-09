# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this project is

**CompStatsLib** is a pure browser-based web application that
exposes the functionality of `@compstats/core` (the TypeScript library at
`../compstatslib-ts`) to end users — teachers, students, and analysts. It is
**not** a demo site for the library. It is a usable application in its own
right: users upload their own data (or start from bundled defaults) to play
with statistical concepts, learn, and generate exportable reports.

The lineage is:

- `../compstatslib` — the original R package (interactive gadgets in RStudio).
- `../compstatslib-ts` — its browser port, published as `@compstats/core`.
  Pure library: canvas-based 2D plots, Plotly-based 3D plots behind a
  separate `/3d` entry point, and DOM-free statistical cores.
- **this repo** — the application layer on top of `@compstats/core`.

The name is settled (PLAN-007 Q11): the app is **CompStatsLib**, and the
`<title>` and the topbar wordmark both say it. The `name` field in
`package.json` stays `compstats`, because the package is private and never
publishes.

## Stack

- **Bun** is the toolchain: runtime, package manager, test runner, bundler
  (`bun install`, `bun test`, `bun run dev`, `bun build`). No Node, no npm.
- **TypeScript** throughout, ESM only.
- **Pure browser app**: no server-side compute. Everything — data parsing,
  statistics, plotting, report export — runs client-side. A static host must
  be able to serve the built app.
- Statistical computation and plotting come from `@compstats/core`, a normal
  npm dependency; this app should not reimplement statistics. If a statistic or
  plot is missing, prefer adding it to `../compstatslib-ts`, publishing a new
  library version, and raising the range here. To try the change before it
  publishes, `bun link` the sibling checkout (see the README).

## What `@compstats/core` provides (the surface this app builds on)

Every function family in the library has three layers, usable independently:
a DOM-free **core** (statistics only), a **plot** function (draws once on a
given target), and an **interactive** component (owns controls, returns a
handle with `getValues()` / `getStats()` / `destroy()`).

- **Own-data tools**: 3D scatter (`interactiveScatter3d`), moderation
  surfaces (`interactiveModeration3d`), 2D regression / logit / PCA.
- **Concept simulations** (no user data): t-test power, sampling
  distributions, confidence-interval coverage, matrix inversion.
- `handle.getValues()` returns the options that reproduce a picture — the
  natural building block for saving state into reports and shareable URLs.
- 2D draws on plain `<canvas>`; 3D imports Plotly lazily via
  `@compstats/core/3d` so 2D-only pages never pay for it.

## Application concerns this repo owns (the library does not)

- Data upload, parsing, and validation (CSV etc.), plus bundled default
  datasets for first-run demos.
- Navigation/shell around the function families; choosing and configuring
  which tool applies to which columns of the user's data.
- Exportable reports (the library's `getValues()`/`getStats()` handles are
  the raw material).
- Persistence of user state (URL params, localStorage — no accounts, no
  backend).

## What writes to disk, and when (PLAN-008)

A gallery tool writes nothing. It is a one-off instrument: it holds its work
in memory, and a page change loses it. The tool page says so, above its two
exits.

A notebook is the only document, so a notebook is the only thing that writes.
The app creates one on demand, never on load, and before the first write of a
cell it explains durable storage in a modal and reads the answer. A first
visitor who only looks at the gallery leaves no database at all.

## Development status

Greenfield: the repo currently has scaffolding only (no application code
yet). When package.json exists, the conventional commands are `bun install`,
`bun test`, `bun run dev`, `bun run typecheck`, `bun run build` — mirror the
script names used in `../compstatslib-ts`.

## Agent delegation

When spawning subagents or workflows, match model tier to task: the session's
model (whatever it is) orchestrates; Fable for complex or risky coding; Opus
for routine coding; Sonnet (or even Haiku) for non-coding tasks such as
comments, docs, or searching.

## Prose style

Use the `write-ste` skill for **all** prose documents of this app — README,
docs, PR descriptions, error messages, release notes, in-app copy, plan
documents, and design sketches (the prose in `.claude/plans/**/*.html`
included).
STE-flavored mode for general prose, strict mode for procedures and
safety-critical text. Apply it at writing time, not as an afterthought.

## Design sketches

UI sketches and design docs are local HTML files in `.claude/plans/` (user
preference), not cloud artifacts, so they sync with the plans via Sideways.

## Plans

Planning and working docs live in `.claude/plans/` (gitignored, and synced
across machines via Sideways when configured). Each work stream gets one
folder, named `NNN-PURPOSE-slug`:

- `NNN` is a zero-padded sequence number that starts at `001`. It strictly
  increments and it is never reused.
- `PURPOSE` is an uppercase tag for the kind of document that started the
  stream: `PLAN`, `BUGFIX`, `REFACTOR`, and so on.
- `slug` is a short kebab-case name, normally taken from the branch.

Inside the folder, the main document takes the name of its kind: `PLAN.md`,
`BUGFIX.md`. When a folder holds two or more of these, prefix each one with a
letter that gives the reading order, as in `a-PLAN.md` and `b-BUGFIX.md`. A
lone document takes no letter.

Supporting files keep a kind tag and take no letter: `SKETCHES.html`,
`SKETCHES-hifi.html`, `ASSET-og-card.html`. Add a suffix when a folder holds
several files of one kind.

A reference inside one folder uses the bare filename. A reference to another
folder uses the full path from the repository root, such as
`.claude/plans/001-PLAN-design-initial/SKETCHES-shell-options.html`.

Before you create a new plan, list `.claude/plans/` and take the next unused
number.
