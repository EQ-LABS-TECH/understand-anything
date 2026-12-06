# Engineering documentation

This directory contains the engineering plans and technical specifications maintained for Understand Anything.

- `plans/`: implementation plans and execution plans.
- `specs/`: technical and product specifications that define intended behavior and design. Documentos identificados siguen la nomenclatura `UA-TIPO-NNN_Titulo_En_Title_Case.md`.

These documents provide engineering history and design context. They do not replace the current implementation, package contracts, or normative operational documentation under the other `docs/` sections.

## Portability conventions

This documentation belongs to the Understand Anything project, not to the repository that happens to contain it. It must remain usable when the project is moved, vendored, or integrated into another repository.

- `{PROJECT_ROOT}` means the root of the checked-out project source.
- `{PLUGIN_ROOT}` means the root directory of the distributable plugin source. Resolve it from the destination layout; do not assume a fixed parent directory or marketplace path.
- `{PROJECT_REPOSITORY_URL}` is an optional configured URL for the project's canonical source repository. Do not hard-code an organization, owner, repository name, or hosting provider.
- `{PROJECT_RAW_CONTENT_BASE_URL}` is an optional configured raw-content base URL. Use it only when a workflow genuinely needs to fetch project-owned files remotely.
- `{PROJECT_REPOSITORY_SLUG}` is an optional configured owner/repository identifier used by hosting-specific commands; never hard-code the original owner or repository.
- `{PUBLIC_BASE_PATH}` is the configured public URL base path for a website deployment, including any leading slash required by the framework.
- `{DEFAULT_BRANCH}` is the configured default branch name; `{BASE_BRANCH}` is the comparison base for a feature branch; `{DEPLOY_BRANCH}` is an optional deployment output branch.
- `{WORKING_BRANCH}` is the branch selected for the current implementation task.
- `{AGENT_PLUGIN_CACHE_ROOT}` is an optional cache directory supplied by the coding agent or plugin host; omit cache operations when the host does not expose one.
- Paths without an explicit placeholder are relative to the root identified by the surrounding task or section. A plan must state a different working directory when required.
- Package names, package-manager commands, and tool invocations describe the project's implementation contract. They are not repository-host or destination-repository requirements.
- Branch names, local machine paths, repository-host URLs, and issue references retained for traceability are historical context. They must not be prerequisites for applying the design in a destination repository. Where an operation needs a branch or repository identifier, use the corresponding placeholder above.
- Agent/tool workflow references are advisory. The technical requirements remain valid independently of a particular coding agent, plugin, or workflow extension.

## Historical implementation documents

Plans record the implementation context at the time they were written. Their file paths and commands may describe an earlier project layout. Before executing a historical plan against a later checkout, map its paths to the current package layout and verify the relevant package scripts and dependencies. Do not treat a historical path as a required destination-repository structure.

## Repository-specific operational records

Migration manifests, branch checklists, and closure records that identify a particular source repository or integration destination are operational records, not portable engineering specifications. Keep them outside this directory and do not use them as prerequisites when integrating the project into another repository.

## Documentos identificados

- [UA-DOC-001 — Arquitectura de generación y publicación del grafo de repositorios](specs/UA-DOC-001_Repository_Graph_Generation_Architecture.md)
