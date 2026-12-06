# Architecture

This page documents the plugin as a portable unit. It describes boundaries rather than prescribing the structure of the repository that hosts it.

## Plugin composition

The plugin root contains the distributable manifests and the resources consumed by supported agent hosts. Its current source layout includes:

- `agents/`: agent definitions.
- `hooks/` and `hooks.json`: lifecycle hook implementation and registration.
- `skills/`: user-facing skill definitions and their supporting knowledge.
- `src/`: plugin-level source.
- `packages/`: independently scoped implementation packages.
- `scripts/`: plugin-scoped development and release helpers.
- `tests/`: plugin-scoped automated tests.
- Host manifests such as `.claude-plugin/`, `.cursor-plugin/`, `.copilot-plugin/`, and `.devin-plugin/`, where present.

The exact inventory is defined by the checked-out plugin tree, not by this list.

## Runtime boundaries

The plugin provides agent-facing capabilities and delegates reusable implementation to its packages. Host-specific manifests and integration metadata describe how a platform discovers those capabilities. Do not assume that every host supports every resource type.

## Project data ownership

Analysis output belongs to the project being analyzed, not to the installed plugin directory. The default data directory is `.ua/`; projects that already use the legacy `.understand-anything/` directory continue to use it.

Do not place generated project graphs, caches, credentials, or user configuration inside the distributable plugin source.

## Dependency direction

Keep host integration at the plugin boundary. Reusable analysis and visualization behavior belongs in the relevant package; skills and agents should consume supported package/runtime interfaces rather than duplicate implementation.

## Portability requirement

All paths, examples, and integration assumptions must work when `{PLUGIN_ROOT}` is placed in an arbitrary host repository or installed through a supported platform. Repository-wide CI, website deployment, and release governance are outside this plugin architecture.
