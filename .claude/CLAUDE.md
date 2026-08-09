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
documents, and design sketches (the prose in `.claude/plans/*.html` included).
STE-flavored mode for general prose, strict mode for procedures and
safety-critical text. Apply it at writing time, not as an afterthought.

## Design sketches

UI sketches and design docs are local HTML files in `.claude/plans/` (user
preference), not cloud artifacts, so they sync with the plans via Sideways.

## Plans

Planning and working docs live in `.claude/plans/` (gitignored; synced across
machines via Sideways when configured). Name each file `NNN-PURPOSE-name.ext`
where `NNN` is a zero-padded sequence number starting at `001`, `PURPOSE` is an
uppercase kind tag (`PLAN`, `BUGFIX`, `SKETCHES`, ...), and `name` is a short
kebab-case slug — e.g. `001-PLAN-onboard.md`, `002-PLAN-refactor-gateway.md`.
Plans get a fresh number: it strictly increments and is never reused. Auxiliary
docs (sketches, bugfix logs) share the number of the plan they belong to, so
the directory sorts by work stream. The extension may be `.md` or `.html`.
Before creating a new plan, list `.claude/plans/` and use the next unused
number.
