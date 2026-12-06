# Understand Anything plugin documentation

This documentation is part of the distributable plugin. It must remain usable when the plugin is copied, installed, vendored, or integrated into a different repository.

## Documentation map

- [Architecture](architecture/README.md): plugin composition, runtime boundaries, and data ownership.
- [Contracts](contracts/README.md): manifests, package interfaces, skills, hooks, and compatibility expectations.
- [Installation](installation/README.md): plugin-root identification and host installation entry points.
- [Operations](operations/README.md): normal use, generated project data, updates, and troubleshooting.
- [Development](development/README.md): prerequisites, workspace commands, tests, and contribution workflow.

## Portability rules

- Treat the directory containing this file as `{PLUGIN_ROOT}`.
- Resolve all paths in this documentation relative to `{PLUGIN_ROOT}`, unless a command explicitly changes directory.
- Do not assume the plugin is located under a particular marketplace, monorepo, organization, or repository.
- Do not use files outside `{PLUGIN_ROOT}` as prerequisites for installing, configuring, using, or developing the plugin.
- Keep repository-wide policies, release governance, deployment infrastructure, benchmarks, and project history in the containing project's documentation.
- Keep this documentation aligned with the manifests, package scripts, skills, hooks, and source code shipped in this directory.

## Source of truth

Implementation and manifests are authoritative for actual behavior. If this documentation conflicts with the shipped files, follow the implementation and update the relevant page in the same change.
