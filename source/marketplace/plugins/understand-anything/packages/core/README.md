# @understand-anything/core

Core provides the reusable Node.js runtime for static code analysis, graph construction, persistence, search, and language parsing.

## Requirements

- Node.js `>=22`

## Installation

```sh
npm install @understand-anything/core
```

Tree-sitter grammars for Dart and Swift are installed as runtime dependencies. Core resolves their packaged WebAssembly binaries; consumers do not need a source checkout or a local grammar build.

Use the package's declared exports in `package.json`. Deep imports into `dist/` are not a supported public API.

See the [distribution contract](https://github.com/EQ-LABS-TECH/understand-anything/blob/main/source/docs/implementacion/distribution-independence.md).
