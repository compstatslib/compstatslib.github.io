# compstats

A browser-based interactive statistics workbench for teachers, students, and
analysts, built on [`@compstats/core`](https://github.com/compstatslib/compstatslib-ts).
Upload your own data (or start from bundled demos), explore it through
interactive statistical tools, and keep your work in the browser — no server,
no install, no account.

Everything runs client-side: data parsing, statistics, plotting, and storage
(IndexedDB). The app is a static bundle deployable to any static host.

## Status

Early development, not yet deployed. The app is a notebook-style document
with a data drawer. All tool families of the library are available: 3D
scatter and moderation surfaces, 2D regression / logit / PCA on your own
data, click-to-add sandboxes, and four concept simulations. Work stays in
browser storage across sessions. You can keep several projects and export
each one to a single file. Import of that file restores the project.

## Development

Bun is the package manager, script runner, and test runner; Vite compiles the
Vue single-file components.

```bash
bun install
bun run dev        # Vite dev server
bun test           # unit tests (happy-dom + fake-indexeddb)
bun run typecheck  # vue-tsc
bun run build      # typecheck + production bundle to dist/
```

`@compstats/core` comes from npm, so `bun install` is the only setup a fresh
machine needs.

To try an unreleased library change, point the app at the sibling checkout for
as long as you need it:

```bash
cd ../compstatslib-ts && bun run build && bun link
cd ../compstats-webapp && bun link @compstats/core   # leaves package.json alone
```

Under a link the app reads the library's `dist/`, so rebuild the library after
every change or the app sees old code.

```bash
bun install --force   # back to the npm release
```

Plain `bun install` does not undo the link: it keeps the symlink it finds.

## License

MIT
