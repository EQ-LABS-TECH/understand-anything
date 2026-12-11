---
id: UA-IMP-001
title: Plan de implementación de la exploración global de símbolos
version: 0.1.0
status: proposed
owner: Mantenedores de Understand Anything
created: 2026-12-10
updated: 2026-12-10
review_due: 2027-03-10
---

# Plan de implementación de la exploración global de símbolos

**Estado:** Propuesto; pendiente de implementación y validación.  
**Alcance:** Dashboard de Understand Anything: vistas globales y por capa de Files, Classes y Functions.  
**Principio rector:** Files, Classes y Functions son vistas del mismo grafo; no son listados ni fuentes de datos independientes.

## 1. Contexto y problema

La pantalla inicial del dashboard permite explorar el proyecto mediante capas y controles de detalle. Sin embargo, la navegación actual no ofrece un comportamiento global y consistente para consultar desde la raíz todos los archivos, clases o funciones del proyecto.

La disponibilidad de algunos controles puede derivarse de la existencia global de nodos, mientras que la transición de estado continúa dependiendo de una capa activa o de una selección de capas. Esa diferencia puede habilitar un control que no produce ningún cambio visible.

La exploración debe permitir seleccionar un tipo de elemento desde la pantalla inicial y visualizar en el grafo todos los elementos correspondientes al alcance vigente, sin obligar al usuario a entrar capa por capa.

## 2. Objetivos

- Mostrar todos los archivos del proyecto desde la pantalla inicial en Overview, Learn y Deep Dive.
- Permitir en Learn y Deep Dive la visualización global de todas las clases o todas las funciones desde la pantalla inicial.
- Mantener en Overview únicamente la vista Files.
- Representar los resultados directamente en el grafo interactivo; no introducir una vista de listas.
- Mantener la exploración por capa y la navegación jerárquica existentes.
- Hacer coherentes la disponibilidad de los controles, las transiciones del store y los nodos realmente representados.
- Preservar las relaciones y la trazabilidad de cada símbolo hacia su archivo y capa.
- Reutilizar el grafo existente como única fuente de datos.

## 3. Fuera de alcance

- Crear una pantalla, tabla o listado independiente para Files, Classes o Functions.
- Generar un segundo grafo o duplicar los datos para cada vista.
- Cambiar el proceso de análisis, el esquema del grafo o la taxonomía de nodos.
- Reemplazar la navegación por capas.
- Cambiar las diferencias de explicación entre Overview, Learn y Deep Dive.
- Modificar los contratos de filtros existentes definidos en `UA-CON-001`, salvo los ajustes necesarios para integrarlos con el alcance de exploración.
- Ocultar arbitrariamente nodos para reducir el tamaño del grafo.

## 4. Modelo funcional

### 4.1. Modos y controles disponibles

Los controles seleccionan el tipo de nodo que se quiere explorar. La disponibilidad depende del modo de persona:

| Modo | Files | Classes | FN |
| --- | --- | --- | --- |
| Overview | Habilitado | Deshabilitado | Deshabilitado |
| Learn | Habilitado | Habilitado | Habilitado |
| Deep Dive | Habilitado | Habilitado | Habilitado |

La disponibilidad también depende de que existan nodos del tipo solicitado dentro del alcance efectivo. Un control sin elementos disponibles debe estar deshabilitado; nunca debe aparentar estar habilitado y ejecutar una operación sin efecto.

### 4.2. Alcance Project

El alcance Project corresponde a la pantalla inicial del proyecto: `navigationLevel === "overview"` y sin una capa activa.

En ese contexto:

- **Files:** representa todos los nodos de tipo archivo disponibles en el proyecto.
- **Classes:** representa todos los nodos de tipo clase disponibles en el proyecto.
- **FN:** representa todos los nodos de tipo función disponibles en el proyecto.
- El resultado abarca todas las capas del proyecto, sujeto a los demás filtros vigentes.
- La disponibilidad y la transición no deben depender de que exista una única capa seleccionada.
- La selección de un tipo debe producir una vista global real, no una transición implícita a una capa.

En Overview solo Files está disponible. En Learn y Deep Dive están disponibles los tres tipos.

### 4.3. Alcance Layer

Cuando el usuario entra en una capa y existe una capa activa, el alcance pasa a ser esa capa.

- Files representa todos los archivos compatibles de la capa activa.
- Classes representa todas las clases compatibles de la capa activa.
- FN representa todas las funciones compatibles de la capa activa.
- Los cambios de tipo no deben ampliar accidentalmente el alcance al proyecto completo.
- Al retroceder, debe recuperarse el contexto de navegación anterior de acuerdo con el contrato vigente.

Los filtros de categorías y demás filtros existentes continúan aplicándose según `UA-CON-001`. El alcance Project elimina la restricción implícita de una capa activa; no debe borrar ni reinterpretar los demás filtros.

### 4.4. Contexto de navegación profunda

Cuando el usuario ha entrado en un archivo, clase u otro nodo, los controles no deben perder ni sustituir el contexto jerárquico existente. La implementación debe conservar las reglas actuales de expansión, selección, breadcrumb y retroceso, y evitar que una vista global se active accidentalmente desde una navegación profunda.

Cualquier cambio de alcance debe ser explícito y reversible. No se debe inferir el alcance únicamente del número de capas seleccionadas en un filtro.

## 5. Representación visual del grafo

### 5.1. Reglas obligatorias

1. La superficie de exploración sigue siendo el grafo interactivo.
2. Al seleccionar Files, Classes o FN, todos los nodos compatibles de ese tipo dentro del alcance efectivo deben formar parte de la representación.
3. La vista no debe sustituir los nodos individuales por una lista, paginación o agregado opaco.
4. Deben conservarse las relaciones disponibles que permitan comprender la estructura y el contexto de los nodos.
5. Cada clase y función debe mantener su trazabilidad hacia el archivo y la capa de origen.
6. Los nodos de contexto que se necesiten para explicar una relación deben distinguirse visualmente del tipo principal seleccionado.
7. Agrupar o distribuir nodos por capa es válido como estrategia de composición visual, siempre que no implique omitir elementos compatibles.
8. El usuario debe poder seleccionar nodos, desplazarse y aplicar zoom sin perder la navegación ni la selección vigente.

### 5.2. Densidad y legibilidad

La vista global puede contener cientos o miles de nodos. El layout debe organizar el contenido para reducir cruces y solapamientos, y el viewport debe ajustarse al conjunto que la vista está representando.

La agrupación visual no debe convertirse en un mecanismo de ocultamiento silencioso. Todos los nodos compatibles deben permanecer representados y accesibles. La expansión progresiva puede utilizarse para revelar relaciones o detalles secundarios, pero no para excluir del resultado los nodos principales del tipo seleccionado.

No se exige que todos los nombres sean legibles simultáneamente en cualquier tamaño de pantalla; sí se exige que todos los nodos estén presentes, navegables y localizables mediante el grafo y sus controles existentes.

## 6. Reglas de estado y disponibilidad

- El tipo de vista seleccionado debe tener una representación de estado inequívoca.
- El alcance debe derivarse de la navegación vigente o modelarse explícitamente si los estados actuales no permiten distinguir Project, Layer y contexto profundo sin ambigüedad.
- No mantener dos estados independientes que puedan contradecirse para representar el mismo tipo de vista.
- La disponibilidad debe calcularse con el mismo alcance y filtros que utilizará la transición.
- La acción de cada botón debe establecer el tipo de vista solicitado de forma idempotente.
- Cambiar entre Files, Classes y FN debe invalidar o recalcular los layouts y contenedores que dependan del conjunto de nodos visible.
- Los resultados de cálculos anteriores no deben sobrescribir la vista más reciente.
- Si no existen nodos compatibles, el control debe permanecer deshabilitado y el estado de la vista debe ser consistente.

## 7. Puntos de implementación

Los siguientes archivos son puntos de inspección iniciales, no una autorización para modificar todos ellos ni una afirmación de que cada uno requiera cambios:

| Área | Archivo | Responsabilidad que debe revisarse |
| --- | --- | --- |
| Controles | `marketplace/plugins/understand-anything/packages/dashboard/src/App.tsx` | Disponibilidad, etiquetas y acciones de Files, Classes y FN por persona y alcance. |
| Estado | `marketplace/plugins/understand-anything/packages/dashboard/src/store.ts` | Estado del tipo de vista, alcance efectivo, transiciones e idempotencia. |
| Proyección visual | `marketplace/plugins/understand-anything/packages/dashboard/src/components/GraphView.tsx` | Selección de nodos, relaciones, contenedores, layout y viewport para cada tipo. |
| Disponibilidad | `marketplace/plugins/understand-anything/packages/dashboard/src/utils/graphFilters.ts` | Cálculo de disponibilidad con el mismo alcance y filtros que utiliza la vista. |
| Navegación | Componentes de breadcrumb y utilidades de navegación existentes | Conservación del contexto al entrar, cambiar de vista y retroceder. |

La implementación debe inspeccionar primero el estado real de la rama y reutilizar las abstracciones existentes. No se deben crear selectores, estados o utilidades paralelos cuando el modelo actual pueda ampliarse de forma coherente.

## 8. Secuencia de implementación

### Fase 1. Contrato de estado y alcance

- Identificar cómo se representan actualmente persona, nivel de navegación, capa activa, tipo de detalle y filtros.
- Definir una única resolución del alcance efectivo: Project, Layer o contexto profundo.
- Separar el alcance de navegación de los filtros de capas.
- Alinear el cálculo de disponibilidad con la misma resolución de alcance.
- Añadir pruebas unitarias para las transiciones y la disponibilidad.

**Salida:** el store puede seleccionar Files, Classes o FN y resolver el conjunto correcto de nodos para cada alcance.

### Fase 2. Vistas globales

- Implementar la selección global de Files, Classes y FN en la raíz del proyecto.
- Mantener Files como única opción en Overview.
- Habilitar los tres tipos en Learn y Deep Dive.
- Garantizar que la selección de Classes o FN no dependa de una única capa seleccionada.
- Verificar que cada acción produzca un cambio visible y que ningún botón habilitado sea una operación sin efecto.

**Salida:** las tres vistas globales funcionan desde la pantalla inicial en los modos permitidos.

### Fase 3. Integración con el grafo

- Proyectar todos los nodos compatibles del tipo seleccionado en el grafo.
- Preservar las relaciones y la trazabilidad hacia archivos y capas.
- Reutilizar los componentes de nodos, contenedores y layout existentes.
- Ajustar el viewport al conjunto representado y evitar layouts obsoletos.
- Mantener la selección y navegación de nodos.

**Salida:** Files, Classes y FN se visualizan en el grafo, sin una vista de listas ni omisiones de nodos compatibles.

### Fase 4. Paridad con la exploración por capas

- Verificar que al entrar en una capa las vistas se restrinjan a esa capa.
- Verificar que cambiar el tipo no amplíe ni reduzca el alcance accidentalmente.
- Verificar que breadcrumb y retroceso restauren el contexto esperado.
- Comprobar la interacción con filtros de categoría y demás filtros existentes.

**Salida:** la exploración global y la exploración por capas comparten el mismo modelo sin interferencias.

### Fase 5. Validación y cierre

- Ejecutar pruebas unitarias y de integración del dashboard.
- Ejecutar lint, build y validaciones aplicables del workspace.
- Realizar una comprobación visual con un grafo que contenga varias capas, archivos, clases y funciones.
- Registrar los resultados y evidencias en la documentación de validación correspondiente.
- No marcar este plan como completado hasta que las comprobaciones tengan resultados verificables.

**Salida:** evidencia reproducible de los criterios de aceptación de la sección 10.

## 9. Matriz mínima de pruebas

| ID | Modo y contexto | Acción | Resultado esperado |
| --- | --- | --- | --- |
| G1 | Overview, raíz Project | Abrir Files | Se representan todos los archivos compatibles de todas las capas. |
| G2 | Overview, raíz Project | Consultar Classes | El control está deshabilitado. |
| G3 | Overview, raíz Project | Consultar FN | El control está deshabilitado. |
| G4 | Learn, raíz Project | Abrir Files | Se representan todos los archivos compatibles del proyecto. |
| G5 | Learn, raíz Project | Abrir Classes | Se representan todas las clases compatibles del proyecto. |
| G6 | Learn, raíz Project | Abrir FN | Se representan todas las funciones compatibles del proyecto. |
| G7 | Deep Dive, raíz Project | Abrir Files, Classes y FN | Cada selección representa todos los nodos compatibles del tipo elegido. |
| G8 | Learn, raíz Project con varias capas | Abrir Classes y FN | Las acciones funcionan sin requerir una única capa seleccionada. |
| G9 | Learn, detalle de una capa | Abrir Files, Classes y FN | Cada vista contiene únicamente los nodos compatibles de la capa activa. |
| G10 | Deep Dive, detalle de una capa | Cambiar entre Files, Classes y FN | El alcance permanece en la capa activa. |
| G11 | Cualquier modo permitido | Seleccionar un nodo global | Se conserva la trazabilidad a su archivo y capa y funciona la navegación existente. |
| G12 | Cualquier modo permitido | Cambiar de vista repetidamente | No aparecen nodos, relaciones ni contenedores duplicados. |
| G13 | Cualquier modo permitido | Cambiar filtros durante una actualización del layout | Solo se representa el resultado correspondiente al estado vigente. |
| G14 | Cualquier modo permitido | Retroceder desde una navegación profunda | Se recupera el contexto esperado sin contaminación de la vista anterior. |
| G15 | Learn o Deep Dive, tipo sin nodos | Consultar el control correspondiente | El control está deshabilitado y no ejecuta una transición vacía. |

Las pruebas de G5, G6 y G8 deben utilizar un grafo con varias capas y colocar clases y funciones en más de una capa. Un fixture de una sola capa no demuestra el comportamiento global.

## 10. Criterios de aceptación

La implementación se considera conforme cuando:

1. Overview permite Files y mantiene Classes y FN deshabilitados.
2. Learn y Deep Dive permiten Files, Classes y FN desde la raíz del proyecto.
3. La vista global contiene todos los nodos compatibles del tipo seleccionado, en todas las capas permitidas por los filtros vigentes.
4. Las vistas globales se representan exclusivamente en el grafo interactivo.
5. La disponibilidad de cada control coincide con el resultado que su acción puede representar.
6. Ningún control habilitado ejecuta una operación sin efecto.
7. La exploración por capa sigue limitada a la capa activa.
8. La selección de nodos conserva su procedencia y las relaciones necesarias para navegar.
9. Cambiar de vista no duplica, elimina ni deja visibles nodos obsoletos.
10. La navegación y el viewport se mantienen estables durante cambios de vista, filtros y layouts.
11. Las pruebas de la matriz mínima pasan y existe evidencia verificable de las validaciones ejecutadas.

## 11. Dependencias y documentos relacionados

- `UA-CON-001_Filter_And_Navigation_Contract.md`: reglas vigentes para filtros, overview, detalle de capa, retroceso y consistencia temporal.
- Implementación del dashboard: store, controles, proyección del grafo, filtros y navegación.
- Documentación de validación: debe registrar los resultados reales de las pruebas; este plan no constituye evidencia de ejecución.

## 12. Estado de ejecución

Este documento define el trabajo previsto. No afirma que las fases, pruebas, builds o comprobaciones visuales estén implementados o aprobados.

| Fase | Estado |
| --- | --- |
| Fase 1. Contrato de estado y alcance | Pendiente |
| Fase 2. Vistas globales | Pendiente |
| Fase 3. Integración con el grafo | Pendiente |
| Fase 4. Paridad con la exploración por capas | Pendiente |
| Fase 5. Validación y cierre | Pendiente |
