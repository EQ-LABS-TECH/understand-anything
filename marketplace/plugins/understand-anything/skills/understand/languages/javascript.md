# Fragmento de contexto del lenguaje JavaScript

## Conceptos clave

- **Closures:** funciones que capturan variables de su ámbito léxico contenedor.
- **Prototipos:** cadena de prototipos que implementa la herencia subyacente de los objetos JavaScript.
- **Promises:** contenedores de valores asíncronos que permiten encadenar then() y utilizar async/await.
- **Event loop:** modelo de concurrencia de un solo hilo con colas de microtareas y macrotareas.
- **Desestructuración:** extracción de valores de objetos y arrays en variables independientes.
- **Spread y rest:** operador ... para expandir iterables o recopilar argumentos restantes.
- **Proxies:** mecanismo de metaprogramación para interceptar y personalizar operaciones de objetos.
- **Generators:** funciones function* y yield que permiten iteración diferida.
- **Symbol:** primitivo único e inmutable utilizado como clave de propiedad no textual.
- **WeakMap y WeakSet:** colecciones con claves débiles que permiten la recolección de basura.
- **Módulos ESM y CJS:** ES Modules utilizan import/export; CommonJS utiliza require/module.exports.

## Patrones de importación

- import { X } from 'module': importación con nombre de ESM.
- const X = require('module'): importación CommonJS.
- import('module'): importación dinámica que devuelve una Promise y permite dividir código.
- export default X y export { X }: formas de exportación ESM.

## Patrones de archivos

- index.js: archivo barrel o punto de entrada de un directorio.
- .mjs: archivo declarado explícitamente como ES Module.
- .cjs: archivo declarado explícitamente como CommonJS.
- Campo type de package.json: define el sistema de módulos predeterminado (module o commonjs).

## Frameworks habituales

- **React:** interfaz declarativa con DOM virtual y modelo de componentes.
- **Vue:** framework progresivo con sistema reactivo y componentes de archivo único.
- **Express:** framework web mínimo y flexible para Node.js.
- **Next.js:** framework de React para producción con renderizado híbrido.
- **Svelte:** framework de compilación que traslada trabajo del runtime a la etapa de build.

## Estilo de notas de lenguaje

> Un closure captura la variable config del ámbito externo y proporciona estado encapsulado sin el coste de una clase. Los métodos del objeto devuelto comparten la misma referencia a config, formando un patrón de módulo habitual antes de ES Modules.
>
> Cuando se encuentran extensiones .mjs y .cjs, la extensión determina el sistema de módulos independientemente del campo type de package.json. Esto es útil en repositorios que mezclan ambos sistemas.
