# Contracts

This page identifies the plugin's externally meaningful contracts. The checked-in manifests and implementation remain authoritative.

## Plugin identity and metadata

- `plugin.json` defines the portable Agent Plugin metadata.
- Host-specific manifests under the plugin root define discovery and integration for their respective platforms.
- Keep plugin identity, version, capabilities, and declared resources consistent across supported manifests.

## Package contract

- `package.json` defines the plugin workspace package, package scripts, dependencies, runtime engine requirement, and package-manager declaration.
- `pnpm-workspace.yaml` defines workspace package membership.
- Package-local manifests define their own public entry points and scripts.

Do not infer a package API from its directory name. Use the package's exports, types, README, and tests as the contract.

## Skills and agents

- Skill entry points and instructions live under `skills/`.
- Agent definitions live under `agents/`.
- Keep referenced files within the plugin root so a copied plugin remains complete.
- Skill names, invocation syntax, and supported frontmatter must match the target host's manifest format.

## Hooks

- `hooks.json` is the registration contract for plugin hooks.
- Hook scripts and their runtime dependencies must ship with the plugin.
- Hook behavior must be safe when invoked by the host and must not assume a particular containing repository layout.

## Compatibility

A change to a manifest, package export, skill entry point, hook event, or runtime requirement is a contract change. Update the corresponding tests and documentation, and check every supported host format affected by the change.
