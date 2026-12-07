# Development

Run development commands from `{PLUGIN_ROOT}), the directory containing this documentation's parent-level `package.json`.

## Prerequisites

The current workspace declares:

- Node.js `>=22`.
- pnpm `10.6.2` (see the `packageManager` field in `package.json`).

Use the versions declared by the checked-out manifests rather than relying on globally installed, unpinned tools.

## Install dependencies

```bash
pnpm install
```

## Workspace commands

The root package scripts define these supported aggregate commands:

```bash
pnpm run build
pnpm test
pnpm run validate
```

- `build` builds workspace packages and compiles the plugin TypeScript entry point.
- `test` runs package tests and the plugin-level Vitest suite.
- `validate` runs the aggregate build and test workflow.

For package-specific commands, inspect that package's `package.json`; do not assume every package exposes the same scripts.

## Tests and changes

- Keep plugin-specific tests under `tests/` or alongside the package they verify, according to the existing package convention.
- Update tests when changing manifests, package exports, skills, hooks, or host integrations.
- Validate relative paths from the plugin root so the plugin remains relocatable.
- Do not add dependencies on files, scripts, or configuration that exist only in the containing repository.

## Scope boundary

This page covers development of the distributable plugin. Repository-wide CI, benchmark harnesses, website deployment, release governance, and project-level migration records belong to the containing project's documentation.
