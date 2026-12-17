# WebAssembly de tree-sitter-swift (incluido en el repositorio)

Este directorio distribuye un archivo tree-sitter-swift.wasm precompilado porque el paquete npm `tree-sitter-swift@0.7.1` publica binarios nativos .node y código C, pero no un artefacto WASM.

## Motivo de incluir el binario

El analizador Core carga gramáticas mediante ``web-tree-sitter@0.26.x``, que espera módulos WASM modernos con dylink.0. Incluir la gramática Swift mantiene coherente la carga en tiempo de ejecución con el paquete de gramática Dart del workspace y evita depender de un bundle externo que incluya muchas gramáticas no relacionadas.

## Reconstrucción

~~~bash
git clone https://github.com/alex-pinkus/tree-sitter-swift.git /tmp/tree-sitter-swift
cd /tmp/tree-sitter-swift
git checkout d42e9bb24646c4dbf1f5ec476a35b96d817da448
npx -y tree-sitter-cli@0.26.9 build --wasm --output tree-sitter-swift.wasm .
cp tree-sitter-swift.wasm {PLUGIN_ROOT}/packages/tree-sitter-swift-wasm/
~~~

Verifica el binario resultante:

~~~bash
node -e "const b=require('fs').readFileSync('tree-sitter-swift.wasm'); console.log(b.toString('latin1').includes('dylink.0'))"
# Resultado esperado: true
~~~

## Procedencia

- Fuente de la gramática: alex-pinkus/tree-sitter-swift en el commit d42e9bb24646c4dbf1f5ec476a35b96d817da448, registrado en .swift-grammar-pin.
- Fuente del artefacto actual: extraído de `@plurnk/plurnk-mimetypes-text-swift@0.2.3`, que incluye un tree-sitter-swift.wasm compatible con esta revisión de la gramática.
- El artefacto versionado se verificó con el runtime `web-tree-sitter@0.26.x` de este repositorio y contiene la sección personalizada dylink.0.
- Licencia: MIT, heredada de tree-sitter-swift.

## Cuándo retirar este paquete

Si tree-sitter-swift publica un paquete npm actualizado con un tree-sitter-swift.wasm compatible, este paquete del workspace puede eliminarse y @understand-anything/core podrá depender directamente del paquete de gramática upstream.
