---
id: UA-VAL-001
title: Informe de auditoría de evidencia de código fuente
version: 1.0.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Informe de auditoría de evidencia de código fuente

**Naturaleza:** registro histórico de auditoría e implementación correctiva. Los defectos reproducidos en este informe describen la incidencia investigada, no deben interpretarse como defectos vigentes sin una nueva reproducción.

## 1. Incidencia

La tarea original exigía satisfacer simultáneamente dos propiedades:

- **Seguridad:** un símbolo antiguo que sigue existiendo en el código fuente, pero que el analizador omite, no debe publicarse como eliminado.
- **Progreso:** una eliminación verificada no debe quedar bloqueada por un símbolo no relacionado.

La implementación trató los ejemplos de revisión como casos aislados, en lugar de definir invariantes para un único modelo de evidencia de código fuente. Una regla amplia de incertidumbre mejoró la seguridad, pero bloqueó eliminaciones reales. Reducir esa regla sin modelar los ámbitos abrió otra brecha. Superar una lista creciente de fixtures no demostraba que ambas propiedades se mantuvieran al combinar escenarios.

La primera auditoría sustituyó el texto completo del archivo por evidencia de propietario y nombre, pero mantuvo tres algoritmos de ascendencia separados: `lexicalOwner`, `classReferences` y `expressionOwner`. Sus resultados divergían respecto de nombres de expresiones, bindings léxicos y límites de ámbito. Una cadena, un valor `null` y un sentinel textual inventado no podían representar esas distinciones de forma fiable.

## 2. Defectos estructurales reproducidos

Las pruebas conservaban el símbolo antiguo `A.run` en el grafo y retiraban su declaración del código actual. Una función o clase independiente mantenía la extracción no vacía.

| Forma del código actual | Resultado observado | Resultado estructural requerido |
| --- | --- | --- |
| `class B { run() {} }` | eliminado | eliminado |
| `const B = class { static Nested = class { run() {} } }` | desconocido | eliminado |
| `class B { static Nested = class { run() {} } }` | eliminado | eliminado |
| `class B` local dentro de una función, seguida de `Object.defineProperty(B.prototype, 'run', ...)` | desconocido | eliminado |
| `const C = class B {}` no relacionada antes de instalar un método en la clase externa B | desconocido | eliminado |
| El caso anterior cambia a `const C = class {}` anónima | eliminado | eliminado |

Los dos últimos casos mostraron que el nombre interno de una expresión de clase creaba incorrectamente un binding en el ámbito contenedor. El caso de clase local mostró que la resolución de referencias dependía del inventario parcial del extractor del grafo. Los casos de expresiones anidadas mostraron que la exposición de valores se infería atravesando límites de ámbito léxico.

No eran tres condiciones aisladas: constituían un único defecto arquitectónico.

## 3. Evidencia y completitud

Que el análisis sintáctico termine correctamente, que `structure` no esté vacío y que un objeto suplementario tenga una forma válida no demuestra que el inventario de declaraciones esté completo. La variable `completeEvidence` solo comprobaba la forma y versión del objeto suplementario. Su nombre y el mensaje final de eliminación afirmaban más de lo que se había demostrado.

Un extractor de mejor esfuerzo puede enriquecer el grafo, pero sus omisiones no pueden autorizar por sí solas la eliminación de un símbolo existente. La cobertura de declaraciones y las posibles escrituras en tiempo de ejecución son hechos distintos. La sintaxis no soportada debe conservar una incertidumbre explícita dentro de su ámbito posible, en lugar de desaparecer porque ningún reconocedor produjo un registro.

La ejecución arbitraria del programa queda fuera de esta funcionalidad. Un argumento de llamada no es una declaración a nivel de archivo solo porque una función arbitraria pudiera conservarlo. Los destinos de asignación o instalación no resueltos deben permanecer como incertidumbre explícita. Este límite debe aplicarse de manera uniforme.

## 4. Elementos que se conservaron

La instantánea inmutable del inventario previo a la poda, el binding entre base y head, la validación compartida en merge/finalize, el estado de reintento de un intento, la sustitución de fragmentos obsoletos, la reconciliación de aristas recientes y las comprobaciones que impiden publicar ante fallos tenían cobertura de regresión independiente. Sus contratos no dependían de cómo se representara la propiedad en el código fuente y debían conservarse al reemplazar el productor y consumidor de evidencia.

Esto no constituye una garantía general de seguridad transaccional del sistema de archivos. La garantía requerida es que un informe de símbolo no resuelto detenga el proceso antes de publicar el grafo, fingerprints o metadatos.

## 5. Límite de reemplazo definido

1. Construir un único árbol de ámbitos léxicos a partir del mismo AST. Cada nodo se asigna a un ámbito durante el recorrido. La propiedad de declaraciones, las referencias a clases y la exposición de valores utilizan ese árbol; los consumidores no recorren ancestros por separado.
2. Representar los destinos de forma explícita: ámbito de archivo, binding de clase con nombre, ámbito local independiente o destino externo no resuelto. Los tipos `local` y `unknown` son distintos. No se permiten nombres sentinel.
3. Crear bindings según la gramática. El nombre interno de una expresión de clase existe dentro del ámbito de esa clase. Un binding de variable existe en su ámbito léxico declarado. Los campos y cuerpos anidados de clases o funciones abren regiones de valores nuevas.
4. Resolver los bindings directos dentro de la región de valores actual. Los wrappers pueden volver no resuelto un binding externo, pero no permiten atravesar una clase o función contenedora. La resolución usa la tabla de ámbitos y no depende del inventario parcial del extractor estructural.
5. Mantener separadas la identidad de declaración, la cobertura de declaraciones y los posibles efectos de instalación. Validar el esquema de evidencia no equivale a demostrar completitud. La cobertura desconocida bloquea la eliminación de las identidades o ámbitos afectados.
6. Mantener sin cambios el esquema público del grafo y los IDs de nodos. Convertir sugerencias de nombre/ID del grafo en el límite entre grafo y código fuente. Los nombres literales y la identidad de ámbito no deben normalizarse como delimitadores de IDs del grafo.
7. Hacer que el comparador consuma evidencia de código fuente y devuelva una decisión con su motivo. No debe conocer nodos gramaticales del AST ni nombres de APIs de instalación. Prepare, retry y finalize no deben conocer reglas de correspondencia de código fuente.

## 6. Verificación requerida

La colección de regresión es útil, pero no sustituye la especificación del diseño. Se requieren pruebas de composición derivadas de las reglas de ámbitos:

- Mover una expresión no relacionada entre una declaración, expresión asignada, inicializador de campo, función local, argumento de llamada y asignación mediante wrapper.
- Renombrar solo el nombre interno de una expresión de clase; el binding externo y los demás bindings deben permanecer sin cambios.
- Añadir o retirar una declaración local o instalador no relacionado; no puede cambiar la decisión de un símbolo externo antiguo.
- Sustituir un destino resuelto por uno sombreado o no resuelto; la certeza puede disminuir, pero no transformarse silenciosamente en otro propietario conocido.
- Mover líneas y cambiar la escritura del ID del grafo; la identidad de código fuente debe permanecer estable.
- Retirar o deformar evidencia de cobertura, o utilizar sintaxis de declaración no soportada; la ausencia no puede convertirse en eliminación confirmada.
- Volver a comprobar los casos de omisión 20-a-1, recuentos iguales, eliminación real, salida reparada y publicación de bytes persistidos frente al nuevo modelo de código fuente.

La solicitud de revisión global debía realizarse solo después de que estas invariantes y las suites de publicación existentes pasaran.

## 7. Implementación registrada tras la auditoría

Se retiraron los tres algoritmos de ascendencia y el sentinel textual. `symbol-scopes.ts` asigna el árbol de ámbitos y las regiones de valores compartidas; sus consultas de bindings funcionan independientemente de la extracción del grafo. La evidencia versión 2 utiliza ámbitos etiquetados, separa brechas de cobertura y efectos, y falla de forma cerrada cuando falta cobertura o no está soportada.

El matcher excluye ámbitos locales conocidos y comprueba brechas y efectos compatibles antes de autorizar una eliminación. El esquema público del grafo, los IDs y los límites de publicación y reintento permanecen sin cambios.

Las pruebas de composición cubren campos anidados en clases declaradas, asignadas y envueltas; renombrado alfa de nombres internos; instaladores locales; shadowing y cambios en el orden de declaraciones. Las pruebas de integración conservan la distinción original entre eliminación y omisión, y añaden fallos de perfil de cobertura.

Los defectos históricos de este informe explican el motivo del reemplazo; no describen por sí solos el estado actual del modelo.