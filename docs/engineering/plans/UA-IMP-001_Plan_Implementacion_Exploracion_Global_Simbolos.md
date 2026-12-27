---
id: UA-IMP-001
title: Plan de implementación de la exploración global de símbolos
version: 0.1.2
status: in-progress
owner: Mantenedores de Understand Anything
created: 2026-12-10
updated: 2026-12-27
review_due: 2027-03-10
---

# Plan de implementación de la exploración global de símbolos

**Estado:** Implementación presente en las fases 1–4; validación técnica y cierre pendientes.  
**Alcance:** Dashboard de Understand Anything: vistas globales de Files, Classes, Functions y All, y vistas acumulativas por capa de Files, Classes y Functions.  
**Principio rector:** Files, Classes y Functions son vistas del mismo grafo; no son listados ni fuentes de datos independientes.

## 1. Contexto y problema

La pantalla inicial del dashboard permite explorar el proyecto mediante capas y controles de detalle. Sin embargo, la navegación actual no ofrece un comportamiento global y consistente para consultar desde la raíz todos los archivos, clases o funciones del proyecto.

La disponibilidad de algunos controles puede derivarse de la existencia global de nodos, mientras que la transición de estado continúa dependiendo de una capa activa o de una selección de capas. Esa diferencia puede habilitar un control que no produce ningún cambio visible.

La exploración debe permitir seleccionar un tipo de elemento desde la pantalla inicial y visualizar en el grafo todos los elementos correspondientes al alcance vigente, sin obligar al usuario a entrar capa por capa.

## 2. Objetivos

- Mostrar todos los archivos del proyecto desde la pantalla inicial en Overview, Learn y Deep Dive.
- Permitir en Learn y Deep Dive la visualización global de todas las clases o todas las funciones desde la pantalla inicial.
- Incorporar All para representar conjuntamente Files, Classes y Functions en la raíz global de navegación.
- Mostrar All únicamente en la raíz global; ocultarlo al entrar en una capa o en navegación profunda.
- Mantener en el modo de persona Overview únicamente Files; All estará disponible en Learn y Deep Dive.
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
- Añadir All a las vistas por capa o alterar su comportamiento acumulativo.
- Incorporar nodos de contexto de otros tipos a las vistas globales individuales Files, Classes o FN.

## 4. Modelo funcional

### 4.1. Modos y controles disponibles

Los controles seleccionan el tipo de nodo que se quiere explorar. La disponibilidad depende del modo de persona:

| Modo de persona | Files | Classes | FN | All |
| --- | --- | --- | --- | --- |
| Overview | Habilitado | Deshabilitado | Deshabilitado | Deshabilitado |
| Learn | Habilitado | Habilitado | Habilitado | Habilitado |
| Deep Dive | Habilitado | Habilitado | Habilitado | Habilitado |

All se habilita solo cuando la navegación está en la raíz global del proyecto (navigationLevel igual a overview y sin capa activa). No debe confundirse el modo de persona Overview con el nivel de navegación global.

La disponibilidad también depende de que existan nodos del tipo solicitado dentro del alcance efectivo. Un control sin elementos disponibles debe estar deshabilitado; nunca debe aparentar estar habilitado y ejecutar una operación sin efecto.

### 4.2. Alcance Project

El alcance Project corresponde a la pantalla inicial del proyecto: `navigationLevel === "overview"` y sin una capa activa.

En ese contexto:

- **Files:** representa todos los nodos de tipo archivo disponibles en el proyecto.
- **Classes:** representa todos los nodos de tipo clase disponibles en el proyecto.
- **FN:** representa todos los nodos de tipo función disponibles en el proyecto.
- **All:** representa conjuntamente todos los nodos Files, Classes y FN del proyecto y las relaciones originales entre ellos.
- Files, Classes y FN son proyecciones globales individuales: cada una muestra exclusivamente nodos de su tipo. Classes no incorpora archivos como contexto y FN no incorpora clases ni archivos como contexto.
- All es una cuarta proyección global, no una combinación acumulativa de las tres vistas ni una modificación de ellas.
- El resultado abarca todas las capas del proyecto, sujeto a los demás filtros vigentes.
- La disponibilidad y la transición no deben depender de que exista una única capa seleccionada.
- La selección de un tipo debe producir una vista global real, no una transición implícita a una capa.

En el modo de persona Overview solo Files está disponible. En Learn y Deep Dive están disponibles Files, Classes, FN y All, siempre que el usuario permanezca en la raíz global de navegación.

### 4.3. Alcance Layer

Cuando el usuario entra en una capa y existe una capa activa, el alcance pasa a ser esa capa.

- Files representa todos los archivos compatibles de la capa activa.
- Classes representa todas las clases compatibles de la capa activa.
- FN representa todas las funciones compatibles de la capa activa.
- Las vistas por capa mantienen el comportamiento acumulativo existente: al cambiar entre Files, Classes y FN se conserva la composición jerárquica y el contexto que corresponda a la capa.
- All no está disponible dentro de una capa ni en navegación profunda.
- Los cambios de tipo no deben ampliar accidentalmente el alcance al proyecto completo.
- Al retroceder, debe recuperarse el contexto de navegación anterior de acuerdo con el contrato vigente.

Los filtros de categorías y demás filtros existentes continúan aplicándose según `UA-CON-001`. El alcance Project elimina la restricción implícita de una capa activa; no debe borrar ni reinterpretar los demás filtros.

### 4.4. Contexto de navegación profunda

Cuando el usuario ha entrado en un archivo, clase u otro nodo, los controles no deben perder ni sustituir el contexto jerárquico existente. La implementación debe conservar las reglas actuales de expansión, selección, breadcrumb y retroceso. All debe estar oculto en cualquier contexto distinto de la raíz global.

Cualquier cambio de alcance debe ser explícito y reversible. No se debe inferir el alcance únicamente del número de capas seleccionadas en un filtro.

## 5. Representación visual del grafo

### 5.1. Reglas obligatorias

1. La superficie de exploración sigue siendo el grafo interactivo.
2. Al seleccionar Files, Classes o FN, todos los nodos compatibles de ese tipo dentro del alcance efectivo deben formar parte de la representación.
3. La vista no debe sustituir los nodos individuales por una lista, paginación o agregado opaco.
4. En las vistas globales individuales Files, Classes y FN, los nodos visibles son exclusivamente los del tipo seleccionado. No se añaden nodos de otros tipos como contexto visual; la trazabilidad se conserva mediante los metadatos del símbolo y la navegación existente.
5. Cada clase y función debe mantener su trazabilidad hacia el archivo y la capa de origen, sin representar esos elementos como nodos adicionales en la proyección global individual.
6. All representa simultáneamente Files, Classes y FN y conserva las relaciones originales entre los nodos incluidos, siempre que ambos extremos satisfagan los filtros vigentes.
7. All no debe duplicar nodos ni relaciones, ni crear un grafo paralelo.
8. Agrupar o distribuir nodos por capa es válido como estrategia de composición visual, siempre que no implique omitir elementos compatibles.
9. El usuario debe poder seleccionar nodos, desplazarse y aplicar zoom sin perder la navegación ni la selección vigente.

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
- Incorporar All como cuarta proyección global, visible únicamente en la raíz de navegación.
- Mantener Files como única opción en el modo de persona Overview.
- Habilitar Files, Classes, FN y All en Learn y Deep Dive, únicamente en la raíz global.
- Garantizar que la selección de Classes o FN no dependa de una única capa seleccionada.
- Verificar que cada acción produzca un cambio visible y que ningún botón habilitado sea una operación sin efecto.

**Salida:** las tres vistas globales funcionan desde la pantalla inicial en los modos permitidos.

### Fase 3. Integración con el grafo

- Proyectar exclusivamente los nodos del tipo seleccionado en las vistas globales individuales Files, Classes y FN.
- Proyectar conjuntamente Files, Classes y FN y sus relaciones originales en All.
- Preservar la trazabilidad hacia archivos y capas mediante metadatos y navegación, sin añadir nodos de contexto a las vistas globales individuales.
- Reutilizar los componentes de nodos, contenedores y layout existentes.
- Ajustar el viewport al conjunto representado y evitar layouts obsoletos.
- Mantener la selección y navegación de nodos.

**Salida:** Files, Classes y FN se visualizan en el grafo, sin una vista de listas ni omisiones de nodos compatibles.

### Fase 4. Paridad con la exploración por capas

- Verificar que al entrar en una capa las vistas se restrinjan a esa capa.
- Verificar que cambiar el tipo no amplíe ni reduzca el alcance accidentalmente.
- Verificar que All esté oculto dentro de cualquier capa y en navegación profunda.
- Verificar que Files, Classes y FN conserven el comportamiento acumulativo por capa.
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
| G16 | Learn, raíz Project | Abrir All | Se representan conjuntamente todos los nodos Files, Classes y FN de todas las capas y sus relaciones originales compatibles. |
| G17 | Deep Dive, raíz Project | Cambiar entre Files, Classes, FN y All | All muestra los tres tipos; cada vista individual muestra exclusivamente el tipo seleccionado. |
| G18 | Learn o Deep Dive, detalle de una capa | Consultar controles | All no está visible; Files, Classes y FN conservan el comportamiento acumulativo de la capa. |
| G19 | Learn o Deep Dive, navegación profunda | Consultar controles | All no está visible y no puede activarse desde ese contexto. |
| G20 | Learn o Deep Dive, raíz Project con filtros activos | Abrir All | Se representan los nodos y relaciones de los tres tipos que satisfacen todos los filtros vigentes, sin duplicados ni relaciones colgantes. |

Las pruebas de G5, G6 y G8 deben utilizar un grafo con varias capas y colocar clases y funciones en más de una capa. Un fixture de una sola capa no demuestra el comportamiento global.

## 10. Criterios de aceptación

La implementación se considera conforme cuando:

1. Overview permite Files y mantiene Classes y FN deshabilitados.
2. Learn y Deep Dive permiten Files, Classes, FN y All desde la raíz del proyecto.
3. Las vistas globales individuales contienen exclusivamente todos los nodos compatibles del tipo seleccionado, en todas las capas permitidas por los filtros vigentes.
4. All representa conjuntamente Files, Classes y FN y las relaciones originales compatibles entre ellos.
5. All solo está visible en la raíz global de navegación y no aparece en detalle de capa ni en navegación profunda.
6. Las vistas globales se representan exclusivamente en el grafo interactivo.
7. La disponibilidad de cada control coincide con el resultado que su acción puede representar.
8. Ningún control habilitado ejecuta una operación sin efecto.
9. La exploración por capa sigue limitada a la capa activa y mantiene su comportamiento acumulativo.
10. La selección de nodos conserva su procedencia y las relaciones necesarias para navegar.
11. Cambiar de vista no duplica, elimina ni deja visibles nodos obsoletos.
12. La navegación y el viewport se mantienen estables durante cambios de vista, filtros y layouts.
13. Las pruebas de la matriz mínima pasan y existe evidencia verificable de las validaciones ejecutadas.

## 11. Dependencias y documentos relacionados

- `UA-CON-001_Filter_And_Navigation_Contract.md`: reglas vigentes para filtros, overview, detalle de capa, retroceso y consistencia temporal.
- Implementación del dashboard: store, controles, proyección del grafo, filtros y navegación.
- Documentación de validación: debe registrar los resultados reales de las pruebas; este plan no constituye evidencia de ejecución.

## 12. Estado de ejecución

La inspección estática del 2026-12-27 confirma implementación presente en las fases 1–4: App expone los controles y restricciones por persona; el store mantiene las transiciones globales; GraphView construye las proyecciones del proyecto; y la suite contiene pruebas de activación, desactivación, alternancia y navegación. Esta inspección no acredita la ejecución ni aprobación de las pruebas. La Fase 5 y la validación de aceptación siguen pendientes.

| Fase | Estado |
| --- | --- |
| Fase 1. Contrato de estado y alcance | Implementación presente; validación pendiente |
| Fase 2. Vistas globales | Implementación presente; validación pendiente |
| Fase 3. Integración con el grafo | Implementación presente; validación pendiente |
| Fase 4. Paridad con la exploración por capas | Implementación presente; pruebas de paridad pendientes de ejecución |
| Fase 5. Validación y cierre | Pendiente |
