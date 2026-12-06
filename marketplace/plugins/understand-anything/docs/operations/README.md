# Operations

## Analyze a project

Use the skill entry points shipped under `skills/` to run analysis and related capabilities. Invocation prefixes and available commands depend on the host platform; follow the host's discovery behavior and the skill instructions installed with the plugin.

## Generated data

Analysis data is stored in the target project:

- Default: `.ua/`.
- Legacy compatibility: `.understand-anything/`, when that directory already exists.

The generated graph and related project artifacts are not part of the plugin installation. Apply the target project's own version-control and data-retention policies to them.

## Incremental analysis

The analysis workflow supports incremental updates. Use the skill's documented command options for full or scoped analysis; do not assume that every host exposes identical invocation syntax.

## Dashboard and integrations

Dashboard, viewer, and MCP capabilities are supplied by the packages and skills included in the installed version. Their exact availability depends on the package and host integration shipped with that version.

## Troubleshooting

1. Confirm that the host has discovered the intended plugin installation.
2. Confirm that the relevant skill or capability is available in that host.
3. Check the host's runtime requirements and the plugin's declared Node.js requirement.
4. Confirm that the target project is writable and that its data directory is available.
5. Inspect host logs and the plugin's own diagnostics before changing generated data.

Do not delete project data or plugin caches as a first troubleshooting step. Preserve the generated graph when diagnosing analysis or dashboard failures.
