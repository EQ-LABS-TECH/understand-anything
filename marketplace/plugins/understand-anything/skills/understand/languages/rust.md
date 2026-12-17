# Fragmento de contexto del lenguaje Rust

## Conceptos clave

- **Ownership y borrowing:** cada valor tiene un propietario; las referencias permiten tomar prestado un valor sin adquirir su propiedad.
- **Lifetimes:** anotaciones como 'a que garantizan que las referencias sigan siendo válidas durante el tiempo requerido.
- **Traits y trait objects:** definiciones de comportamiento compartido; dyn Trait habilita despacho dinámico.
- **Pattern matching:** expresiones match exhaustivas que desestructuran enums, structs y tuples.
- **Enums con datos:** tipos algebraicos cuyos variantes pueden transportar datos asociados diferentes.
- **Gestión de errores Result/Option:** Result<T, E> representa operaciones fallidas; Option<T> representa valores opcionales.
- **Macros:** generación declarativa (macro_rules!) y procedimental (derive, attribute y function-like).
- **Async/await con Tokio:** asincronía de coste reducido mediante el trait Future y ejecutores de runtime.
- **Bloques unsafe:** bloques explícitos para desreferenciar punteros raw, FFI y operaciones fuera de las garantías del borrow checker.
- **Genéricos con trait bounds:** restricciones como <T: Clone + Send> para parámetros genéricos.
- **Closures y traits Fn:** Fn, FnMut y FnOnce determinan cómo las closures capturan su entorno.

## Patrones de importación

- use crate::module::Item: importa desde el crate actual.
- use std::collections::HashMap: importa desde la biblioteca estándar.
- use super::*: importa todos los elementos del módulo padre.
- mod module_name: declara un submódulo que se carga desde un archivo.

## Patrones de archivos

- mod.rs: archivo barrel de módulo, convención anterior; en Rust 2018+ también se utiliza module_name.rs.
- lib.rs: raíz del crate de biblioteca y definición de su API pública.
- main.rs: punto de entrada de un crate binario.
- Cargo.toml: manifiesto del proyecto con dependencias y metadatos.
- build.rs: script ejecutado antes de la compilación.

## Frameworks habituales

- **Actix-web:** framework web de alto rendimiento basado en actores.
- **Axum:** framework web ergonómico construido sobre Tower y Hyper.
- **Rocket:** framework web con seguridad de tipos y rutas declarativas.
- **Diesel:** ORM y constructor de consultas componible y seguro.
- **Tokio:** runtime asíncrono con E/S, temporizadores y planificación de tareas.

## Estilo de notas de lenguaje

> Utiliza un préstamo &self para leer el estado sin transferir propiedad y devuelve Result<T, Error> para propagar errores de forma explícita. El operador ? propaga errores por la pila de llamadas de forma concisa y evita bloques match repetitivos.
>
> El sistema de módulos se refleja en el sistema de archivos: mod handlers; carga handlers.rs o handlers/mod.rs y establece el árbol de módulos en compilación.
