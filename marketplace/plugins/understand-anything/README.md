# @understand-anything/skill

This npm package contains the compiled runtime library used by Understand Anything's Node-based tooling and MCP server.

It is **not** the platform plugin bundle and does not distribute the Agent Skills, agents, hooks, or platform manifests. Those resources live in this directory and are exposed by platform manifests at the repository root.

## Claude Code plugin installation

To install the complete Claude Code plugin from the repository marketplace:

```text
/plugin marketplace add EQ-LABS-TECH/understand-anything
/plugin install understand-anything --marketplace EQ-LABS-TECH/understand-anything
```

This installs the platform plugin bundle. It is separate from the npm runtime package documented below.

## Requirements

- Node.js `>=22`
- `@understand-anything/core` (installed as a runtime dependency)

## npm package installation

```sh
npm install @understand-anything/skill
```

Use only the package's declared public exports. Internal source paths are not a supported API.

See the [Understand Anything repository](https://github.com/EQ-LABS-TECH/understand-anything) for the installable plugin and platform setup.
