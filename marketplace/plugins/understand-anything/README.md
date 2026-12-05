# @understand-anything/skill

This npm package contains the compiled runtime library used by Understand Anything's Node-based tooling and MCP server.

It is **not** the platform plugin bundle and does not distribute the Agent Skills, agents, hooks, or platform manifests. Those resources are shipped by the platform-specific plugin manifests under this repository's `marketplace/plugins/understand-anything/` directory.

## Requirements

- Node.js `>=22`
- `@understand-anything/core` (installed as a runtime dependency)

## Installation

```sh
npm install @understand-anything/skill
```

Use only the package's declared public exports. Internal source paths are not a supported API.

See the [Understand Anything repository](https://github.com/EQ-LABS-TECH/understand-anything) for the installable plugin and platform setup.
