# WebAssembly de tree-sitter-swift

Este paquete distribuye el artefacto WebAssembly oficial de la gramática Swift. Se conserva dentro del workspace porque Core lo carga mediante `web-tree-sitter` y necesita una gramática compatible con el runtime publicado por el proyecto.

## Procedencia del artefacto

- Proyecto upstream: [alex-pinkus/tree-sitter-swift](https://github.com/alex-pinkus/tree-sitter-swift).
- Release: [release-0.7.6](https://github.com/alex-pinkus/tree-sitter-swift/releases/tag/release-0.7.6).
- Commit exacto de la gramática: `f6f054343c4fcac573bf9a10af980ca62a9e393c`, registrado en `.swift-grammar-pin`.
- Artefacto oficial: [tree-sitter-swift.wasm](https://github.com/alex-pinkus/tree-sitter-swift/releases/download/release-0.7.6/tree-sitter-swift.wasm).
- SHA-256 del artefacto: `1e80e378d38e24240e2c343b3b86d14b784c5942ecff7e1ce5c9ebea07845c01`.
- Licencia upstream: MIT.

El binario versionado corresponde al artefacto de la release, no a una compilación obtenida de un paquete npm de terceros.

## Reconstrucción

La release upstream fija `tree-sitter-cli@0.26.9`, genera la gramática con ABI 14 y construye el WASM. Desde un checkout limpio del commit fijado:

```powershell
git clone https://github.com/alex-pinkus/tree-sitter-swift.git tree-sitter-swift
Set-Location tree-sitter-swift
git checkout f6f054343c4fcac573bf9a10af980ca62a9e393c

npx --yes tree-sitter-cli@0.26.9 generate --abi 14
npx --yes tree-sitter-cli@0.26.9 build --wasm --output tree-sitter-swift.wasm
```

La comprobación upstream utiliza `web-tree-sitter@0.26.9`. El workflow de publicación ejecuta `scripts/build-wasm.sh`, que instala ese runtime en un directorio temporal y llama a `scripts/check-wasm.js`:

```powershell
$runtimeDir = Join-Path $env:TEMP "tree-sitter-swift-runtime"
npm install --prefix $runtimeDir --no-save web-tree-sitter@0.26.9
node scripts/check-wasm.js $runtimeDir tree-sitter-swift.wasm
```

La aplicación de este repositorio consume el artefacto con `web-tree-sitter@0.27.3`; esa combinación se validó por separado con Node `v26.15.1`. No se debe confundir la versión de runtime usada por el workflow upstream con la versión del runtime consumidor de Understand-Anything.

## Verificación del artefacto distribuido

En PowerShell:

```powershell
(Get-FileHash .\tree-sitter-swift.wasm -Algorithm SHA256).Hash.ToLowerInvariant()
```

El resultado esperado es:

```text
1e80e378d38e24240e2c343b3b86d14b784c5942ecff7e1ce5c9ebea07845c01
```

Cualquier actualización de la gramática debe cambiar conjuntamente el artefacto, el pin de procedencia y esta documentación. No se debe modificar la versión del paquete contenedor únicamente por actualizar el binario, salvo que cambie su contrato de distribución.
