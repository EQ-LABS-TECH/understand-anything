# WebAssembly de tree-sitter-dart (incluido en el repositorio)

Este directorio distribuye un archivo tree-sitter-dart.wasm precompilado porque la versión npm upstream no proporciona un binario compatible con el runtime utilizado por el proyecto.

## Motivo de incluir el binario

El tarball publicado de `tree-sitter-dart@1.0.0` (2023-02-24) sí contiene tree-sitter-dart.wasm, pero fue compilado con una versión antigua de tree-sitter CLI, anterior a dylink.0. `web-tree-sitter@0.26.x`, utilizado por este proyecto, espera el nombre moderno de la sección personalizada dylink.0 y rechaza el formato anterior; el fallo aparece en getDylinkMetadata.

Reconstruir el mismo grammar.js upstream con ``tree-sitter-cli@0.26.x`` produce un binario WASM dylink.0 que se carga correctamente.

## Reconstrucción

~~~bash
npm install -g tree-sitter-cli@latest
cd /tmp && npm pack tree-sitter-dart@1.0.0
tar xzf tree-sitter-dart-1.0.0.tgz
cd package
tree-sitter build --wasm
cp tree-sitter-dart.wasm {PLUGIN_ROOT}/packages/tree-sitter-dart-wasm/
~~~

Verifica el binario resultante:

~~~bash
head -c 30 tree-sitter-dart.wasm | xxd | head -1
# Resultado esperado: ...dylin / k.0...
~~~

## Procedencia

- Fuente de la gramática: UserNobody14/tree-sitter-dart, versión 1.0.0; grammar.js permanece sin cambios y solo se regenera el artefacto WASM.
- Compilación: `tree-sitter-cli@0.26.x` y wasi-sdk-29-arm64-macos.
- Archivo de licencia: texto MIT, copyright UserNobody14 y otros (2020–2023).
- **Revisión requerida antes de publicar:** el package.json del repositorio upstream declara ISC, mientras que su archivo LICENSE contiene texto de licencia MIT. Este paquete incluye el LICENSE upstream y utiliza SEE LICENSE IN LICENSE en su manifiesto para no contradecir los metadatos del paquete original. Confirma los metadatos de licencia antes de publicar.

## Cuándo retirar este paquete

Si los mantenedores upstream publican una versión actualizada de tree-sitter-dart con un WASM dylink.0, este paquete del workspace puede eliminarse y la dependencia de @understand-anything/core puede apuntar al paquete upstream.
