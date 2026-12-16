# @understand-anything/core

Core proporciona el runtime reutilizable de Node.js para análisis estático de código, construcción y persistencia de grafos, búsqueda y análisis de lenguajes.

## Requisitos

- Node.js versión 22 o superior.

## Instalación

~~~sh
npm install @understand-anything/core
~~~

Las gramáticas Tree-sitter de Dart y Swift se instalan como dependencias de ejecución. Core resuelve sus binarios WebAssembly empaquetados; los consumidores no necesitan un checkout del código fuente ni compilar las gramáticas localmente.

Utiliza las exportaciones declaradas en package.json. Las importaciones profundas desde dist/ no forman parte de la API pública compatible.

Consulta la [arquitectura de distribución independiente](../../../../../docs/engineering/specs/UA-ARC-005_Arquitectura_Distribucion_Independiente.md).

## Historial y publicación de generaciones

Core permite registrar snapshots inmutables del grafo local en .ua/generations/ (o en el directorio heredado .understand-anything/). Cada generación incluye el grafo y un manifiesto con repositorio, ref, commit SHA, versiones del analizador y del esquema, modo, disparador, fechas, checksum y conteos.

- publishGeneration(projectRoot, graph, provenance): valida el grafo y la procedencia, escribe la generación y actualiza latest.json solo después de verificar la lectura y el checksum.
- loadLatestGeneration(projectRoot) y loadGeneration(projectRoot, generationId): recuperan y verifican snapshots.
- listGenerations(projectRoot) y compareGenerations(projectRoot, fromId, toId): consultan y comparan el historial local.
- pruneGenerations(projectRoot, keep?): aplica retención; conserva siempre la generación vigente. El valor predeterminado es 50.

Para leer generaciones publicadas en GitHub, Core también exporta:

- fetchLatestPublishedGraph(repository, options?)
- fetchPublishedGeneration(repository, generationId, options?)
- listPublishedGenerations(repository, options?)
- comparePublishedGenerations(repository, fromId, toId, options?)

El repositorio remoto utiliza el formato owner/name. Las opciones admiten una rama de almacenamiento configurable (por defecto ua-graphs) y un token opcional para repositorios privados. El token se utiliza únicamente en las solicitudes de lectura y no se persiste en los resultados.
