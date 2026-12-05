# @understand-anything/tree-sitter-swift-wasm

This package distributes the prebuilt Tree-sitter Swift grammar WebAssembly binary consumed internally by `@understand-anything/core`.

It is a runtime implementation dependency, not a standalone parser API. Install Core rather than importing this package directly.

The binary is resolved by Core from the installed package. No source checkout or build toolchain is required at runtime.

See [LICENSE](./LICENSE) for the distributed license text and the [Understand Anything repository](https://github.com/EQ-LABS-TECH/understand-anything) for provenance and compatibility details.
