# Fragmento de contexto del lenguaje TypeScript

## Conceptos clave

- **Genéricos:** tipos parametrizados (<T>) que permiten abstracciones reutilizables y seguras.
- **Type guards:** comprobaciones en ejecución que refinan tipos dentro de bloques condicionales (is, in, typeof, instanceof).
- **Uniones discriminadas:** tipos union con un campo literal compartido para refinamiento exhaustivo.
- **Utility types:** tipos mapeados integrados como Partial<T>, Pick<T, K>, Omit<T, K> y Record<K, V>.
- **Interfaces y type aliases:** las interfaces admiten declaration merging; los alias de tipo admiten unions y mapped types.
- **Enums:** enumeraciones numéricas y de cadena para conjuntos de constantes; cuando sea adecuado, prefiere objetos as const.
- **Mapped types:** transforman tipos existentes propiedad por propiedad mediante [K in keyof T].
- **Conditional types:** T extends U ? X : Y para ramificación a nivel de tipos.
- **Template literal types:** manipulación de cadenas a nivel de tipos mediante sintaxis de backticks.
- **Declaration merging:** las interfaces con el mismo nombre combinan automáticamente sus miembros.
- **Module augmentation:** amplía tipos de módulos de terceros mediante bloques declare module.

## Patrones de importación

- import { X } from 'module': importación con nombre, la más habitual.
- import type { X } from 'module': importación exclusiva de tipos, eliminada en ejecución.
- import * as X from 'module': importación de namespace.
- import X from 'module': importación predeterminada.

## Patrones de archivos

- index.ts: archivo barrel que reexporta la API pública de un directorio.
- *.d.ts: archivos de declaración de tipos, sin código de ejecución.
- tsconfig.json: configuración del compilador TypeScript y referencias entre proyectos.
- *.tsx: archivos TypeScript que contienen JSX, por ejemplo componentes React.

## Frameworks habituales

- **React:** biblioteca de componentes de interfaz con hooks y JSX.
- **Angular:** framework completo con decoradores e inyección de dependencias.
- **Next.js:** metaframework React con SSR, SSG y rutas de API.
- **NestJS:** framework de servidor inspirado en Angular, con decoradores, módulos y DI.
- **Express con TypeScript:** framework HTTP mínimo con handlers tipados de petición/respuesta.

## Estilo de notas de lenguaje

> Utiliza el parámetro genérico T extends BaseEntity para garantizar seguridad de tipos en los métodos del repositorio. La restricción garantiza que todas las entidades compartan un campo id y permite que los tipos concretos atraviesen la capa de datos sin casts.
>
> Los archivos barrel index.ts reexportan símbolos para que los consumidores importen desde el directorio y no accedan a rutas internas de módulos, manteniendo la encapsulación.
