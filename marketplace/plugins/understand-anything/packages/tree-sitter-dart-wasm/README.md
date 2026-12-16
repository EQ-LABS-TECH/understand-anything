# @understand-anything/tree-sitter-dart-wasm

Este paquete distribuye el binario WebAssembly precompilado de la gramática Tree-sitter para Dart, consumido internamente por @understand-anything/core.

Es una dependencia de implementación en tiempo de ejecución, no una API de parser independiente. Instala Core en lugar de importar este paquete directamente.

Core resuelve el binario desde el paquete instalado. No se necesita un checkout del código fuente ni una cadena de compilación durante la ejecución.

Consulta [LICENSE](./LICENSE) para conocer el texto de licencia distribuido y la [documentación de procedencia y compatibilidad](../../../../../docs/engineering/specs/UA-ARC-005_Arquitectura_Distribucion_Independiente.md).
