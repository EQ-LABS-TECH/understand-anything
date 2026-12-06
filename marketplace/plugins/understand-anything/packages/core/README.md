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

See the [distribution contract](https://github.com/EQ-LABS-TECH/understand-anything/blob/main/docs/implementacion/distribution-independence.md).


## Historial y publicación de generaciones

Core permite registrar snapshots inmutables del grafo local en `.ua/generations/` (o en el directorio heredado `.understand-anything/`). Cada generación incluye el grafo y un manifiesto con repositorio, ref, commit SHA, versiones del analizador y del esquema, modo, disparador, fechas, checksum y conteos.

- `publishGeneration(projectRoot, graph, provenance)`: valida el grafo y la procedencia, escribe la generación y actualiza `latest.json` solo después de verificar la lectura y el checksum.
- `loadLatestGeneration(projectRoot)` y `loadGeneration(projectRoot, generationId)`: recuperan y verifican snapshots.
- `listGenerations(projectRoot)` y `compareGenerations(projectRoot, fromId, toId)`: consultan y comparan el historial local.
- `pruneGenerations(projectRoot, keep?)`: aplica retención; conserva siempre la generación vigente. El valor predeterminado es 50.

Para leer generaciones publicadas en GitHub, Core también exporta:

- `fetchLatestPublishedGraph(repository, options?)`
- `fetchPublishedGeneration(repository, generationId, options?)`
- `listPublishedGenerations(repository, options?)`
- `comparePublishedGenerations(repository, fromId, toId, options?)`

El repositorio remoto utiliza el formato `owner/name`. Las opciones admiten una rama de almacenamiento configurable (por defecto `ua-graphs`) y un token opcional para repositorios privados. El token se utiliza únicamente en las solicitudes de lectura y no se persiste en los resultados.
