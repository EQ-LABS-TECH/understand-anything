# Installation

Installation is host-specific, but the plugin payload is rooted at this directory's parent: `{PLUGIN_ROOT}`.

## Identify the plugin root

The plugin root is the directory containing `plugin.json`, `package.json`, `skills/`, and the host-specific manifests. Do not assume a fixed path such as `marketplace/plugins/understand-anything`; that is only one possible source-repository layout.

## Host entry points

Use the manifest and installation mechanism supported by the target agent platform:

- Claude-compatible hosts: `.claude-plugin/`.
- Cursor-compatible hosts: `.cursor-plugin/`.
- Copilot-compatible hosts: `.copilot-plugin/`.
- Devin-compatible hosts: `.devin-plugin/`.
- Portable Agent Plugin metadata: `plugin.json`.

Only use a host format when its manifest exists in the distributed plugin version and the target host supports that format.

## Runtime prerequisites

The current plugin package declares Node.js `>=22` and pnpm `10.6.2` as its package manager. Runtime installation behavior may differ from source-development setup; consult the plugin scripts and host manifest before installing build dependencies.

## Installation integrity

- Install or copy the complete plugin payload, including required hidden manifest directories.
- Preserve relative paths inside the plugin root.
- Do not require the containing repository's root-level scripts, workflows, documentation, or lockfiles.
- Keep host credentials and user-specific configuration outside the distributable source.

This page intentionally does not prescribe a single marketplace URL or repository URL. Those values belong to the distribution channel selected by the integrator.
