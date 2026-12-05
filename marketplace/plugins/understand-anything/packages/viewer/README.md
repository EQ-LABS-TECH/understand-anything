# understand-anything-viewer

Standalone read-only viewer for [Understand-Anything](https://github.com/EQ-LABS-TECH/understand-anything) knowledge graphs. Opens the full interactive dashboard for a graph that was already generated with `/understand` — no Claude Code, no LLM, no API key. Only Node.js (>= 18) is required.

## Usage

After the first public npm release, install and run the npm package (recommended):

```bash
npx --yes understand-anything-viewer /path/to/analyzed/project
```

The package is configured for independent publication to the public npm registry. The
versioned GitHub Release tarball remains available as an alternative for
air-gapped or manually managed installations:

```bash
npx https://github.com/EQ-LABS-TECH/understand-anything/releases/latest/download/understand-anything-viewer.tgz /path/to/analyzed/project
```

The project directory (default: current directory) must contain a data directory — `.ua/` or legacy `.understand-anything/` — with a `knowledge-graph.json`. The terminal prints a tokenized URL (`http://127.0.0.1:<port>/?token=…`) and opens it in your browser.

Options: `--port <n>` (default 5173, auto-increments if taken), `--no-open`.

Everything is served read-only from local disk, bound to `127.0.0.1`, and gated behind a one-time access token — no data leaves your machine.

## Building the tarball (maintainers)

```bash
pnpm --filter understand-anything-viewer pack:release
gh release upload <tag> packages/viewer/understand-anything-viewer-*.tgz
```

The pack step builds the dashboard and embeds its compiled `dist/` into the package. The published package is self-contained at runtime; its Node.js runtime dependencies are not supplied by a pnpm workspace.
