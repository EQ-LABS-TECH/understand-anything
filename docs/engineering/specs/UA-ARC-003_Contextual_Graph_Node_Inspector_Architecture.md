---
id: UA-ARC-003
title: Arquitectura del inspector contextual de nodos del grafo
version: 0.2.0
status: in-progress
owner: Mantenedores de Understand Anything
created: 2026-12-14
updated: 2026-12-14
review_due: 2027-03-14
---

# Arquitectura del inspector contextual de nodos del grafo

**Estado:** Diseño aprobado para implementación incremental.  
**Alcance:** Panel INFO del dashboard en Learn y Deep Dive, reutilizable en los demás modos que exponen selección de nodos.  
**Principio rector:** INFO es el inspector contextual del nodo seleccionado y obtiene toda su información del grafo activo; no crea ni infiere datos que el análisis no haya producido.

## 1. Contexto y problema

El dashboard ya actualiza el nodo seleccionado y presenta información general, nodos contenidos y conexiones. También existen detalles especializados para nodos de conocimiento y dominio. Sin embargo, la experiencia no está organizada como un inspector consistente para todos los tipos de nodo y parte de la navegación se implementa con contenedores clicables en lugar de controles semánticos accesibles.

La exploración de un grafo requiere que el panel responda al nodo seleccionado, exponga sus atributos disponibles y permita recorrer sus relaciones sin perder el contexto de navegación.

## 2. Objetivos

- Convertir INFO en un inspector contextual que se actualiza al seleccionar cualquier nodo.
- Mantener una identidad común para todos los tipos: tipo, nombre, complejidad, resumen, etiquetas y ubicación cuando existan.
- Presentar detalles específicos por tipo únicamente cuando estén presentes en el modelo.
- Hacer navegables los nodos contenidos y cada relación entrante o saliente.
- Mostrar tipo y dirección de cada relación, así como su descripción cuando exista.
- Conservar navegación histórica, Focus y apertura de código existentes.
- Mantener el grafo activo como única fuente de verdad.
- Evitar secciones vacías, campos inventados y supuestos sobre datos ausentes.
- Reutilizar el inspector en Learn y Deep Dive sin cambiar el layout, posiciones, aristas ni geometría del grafo.

## 3. Fuera de alcance

- Cambiar el esquema de generación del grafo para inventar firmas, parámetros, tipos de retorno, métodos o propiedades que actualmente no estén almacenados en GraphNode.
- Alterar el layout ELK, las posiciones, el zoom o las relaciones del grafo.
- Crear un segundo store o una selección independiente para INFO.
- Añadir una vista alternativa de lista que sustituya al grafo.
- Ejecutar análisis de código desde el panel.
- Cambiar la navegación global, filtros o contratos de selección fuera de lo necesario para mantener coherente el inspector.

## 4. Contrato funcional

### 4.1. Selección y sincronización

1. La selección del grafo es la fuente de estado autoritativa.
2. Al seleccionar un nodo, INFO resuelve ese ID dentro del grafo activo y actualiza todo su contenido.
3. Al hacer clic en una capa desde la pantalla inicial, la navegación entra en esa capa y INFO muestra inmediatamente su nombre, descripción, cantidad de nodos y distribución por tipo. La capa se resuelve desde `KnowledgeGraph.layers`; no se trata como un `GraphNode`.
4. Si no hay nodo seleccionado o el ID no existe en el grafo activo, INFO muestra el estado vacío existente.
5. Cambiar de modo o de grafo debe resolver la selección contra el grafo correspondiente; no se deben mostrar datos residuales de otro grafo.
6. Navegar desde INFO a otro nodo utiliza las acciones existentes del store y mantiene la historia de navegación.

### 4.2. Estructura del inspector

El panel se compone de estas secciones, que solo se muestran cuando existe información para ellas:

| Sección | Contenido |
| --- | --- |
| Identidad | Tipo, nombre y complejidad. |
| Resumen | Descripción del nodo. |
| Ubicación | Ruta y rango de líneas, con acceso al visor de código cuando corresponda. |
| Clasificación | Categoría arquitectónica, origen, confianza, regla y justificación, si existen en el modelo. |
| Detalles específicos | Metadatos propios del tipo de nodo, sin inferir propiedades ausentes. |
| Etiquetas | Tags asociados al nodo. |
| Contenido | Nodos hijos relacionados mediante la arista estructural correspondiente. |
| Relaciones | Conexiones entrantes y salientes con tipo, dirección, destino y descripción opcional. |
| Navegación | Historial, retroceso y Focus existentes. |

### 4.3. Detalles por tipo

La presentación se adapta a los tipos definidos en el contrato GraphNode:

- **file:** ubicación, símbolos contenidos y relaciones.
- **function:** ubicación, identidad cualificada y relaciones disponibles. No mostrar parámetros o retorno mientras el esquema GraphNode no los exponga.
- **class:** ubicación, identidad cualificada, miembros representados en el grafo y relaciones disponibles.
- **module y demás nodos de código/infraestructura:** atributos comunes y metadatos específicos que estén presentes.
- **domain, flow y step:** reutilizar DomainMeta y las relaciones de flujo existentes.
- **article, entity, topic, claim y source:** reutilizar KnowledgeMeta, wikilinks y backlinks existentes.
- **page, screen, component, componentSet, instance y token:** reutilizar FigmaMeta, incluyendo thumbnail, tipo, dimensiones y valor de token cuando existan.

La implementación debe mantener un registro explícito de los tipos cubiertos y probar que ningún tipo válido provoca errores de renderizado.

### 4.4. Interacción de contenido y relaciones

- Cada nodo hijo se representa mediante un control interactivo semántico y accesible por teclado.
- Cada conexión se representa mediante un control interactivo semántico y accesible por teclado.
- Activar un nodo hijo o destino de una conexión navega al nodo correspondiente mediante el store existente.
- Las relaciones indican si el nodo seleccionado es origen o destino; la etiqueta refleja la dirección desde la perspectiva del nodo seleccionado.
- La descripción de la arista se expone como información complementaria cuando existe.
- Los elementos interactivos deben tener foco visible y nombre accesible.
- Las secciones de contenido y relaciones no deben incluir referencias a nodos inexistentes.

### 4.5. Acciones del inspector

- **Focus:** activa o desactiva el enfoque del nodo seleccionado mediante setFocusNode.
- **Open Code:** abre el visor para el nodo seleccionado cuando existe una ubicación compatible.
- **Back / breadcrumb:** usa el historial del store; no mantiene una historia paralela dentro del componente.
- **Selección de relaciones:** navega mediante navigateToNode o la acción especializada ya existente para el contexto de dominio.

## 5. Arquitectura y responsabilidades

| Componente | Responsabilidad |
| --- | --- |
| NodeInfo | Resolver selección, coordinar secciones y mantener el contenedor del inspector. |
| NodeIdentity | Presentar tipo, nombre, complejidad y resumen común. |
| NodeTechnicalDetails | Presentar metadatos técnicos existentes y detalles específicos del tipo. |
| NodeSource | Presentar ubicación y abrir código cuando sea posible. |
| NodeContents | Presentar nodos contenidos y navegar a ellos. |
| NodeRelationships | Presentar aristas entrantes/salientes y navegar a sus extremos. |
| KnowledgeNodeDetails | Mantener detalles específicos de nodos de conocimiento. |
| DomainNodeDetails | Mantener detalles específicos de nodos de dominio y flujos. |

Los nombres de los componentes especializados son una descomposición objetivo. Se pueden mantener funciones internas en NodeInfo mientras su extracción no aporte separación real o reutilización.

El inspector consume GraphNode, GraphEdge y el grafo activo desde el store. No mantiene copias de nodos ni relaciones en estado local. El estado local solo puede controlar detalles de presentación, por ejemplo, secciones expandidas.

## 6. Reglas de datos

- GraphNode y GraphEdge son el contrato de datos autoritativo.
- Las propiedades opcionales solo se presentan cuando existen y tienen contenido válido.
- No derivar una firma, parámetros, retorno, miembros o tipos a partir del nombre o del resumen.
- No asumir que todo nodo con filePath es código ejecutable; el tipo determina el tratamiento y la acción disponible.
- Resolver extremos de aristas contra el grafo activo y omitir referencias huérfanas de la interfaz.
- No duplicar una misma arista en las secciones de contenido y relaciones cuando se trate de la relación estructural que representa el contenido directo del nodo.
- Preservar la dirección original de GraphEdge y calcular el sentido visual desde el nodo seleccionado.

## 7. Accesibilidad y experiencia

- Acciones de navegación implementadas con button o un control semántico equivalente.
- Controles con type="button", nombre accesible y foco visible.
- No depender exclusivamente de cursor:pointer o eventos de ratón sobre div.
- Listas largas de contenido y relaciones deben poder desplazarse dentro del panel sin bloquear el resto del dashboard.
- El cambio de selección debe actualizar el panel sin requerir cerrar/abrir INFO.
- No mostrar placeholders de datos inexistentes ni secciones sin contenido.

## 8. Secuencia de implementación

### Fase 1 — Interacción fiable

- Auditar selección, resolución del grafo activo e historial.
- Convertir nodos contenidos y conexiones clicables en controles semánticos accesibles.
- Exponer tipo, dirección y descripción disponible en las conexiones.
- Añadir pruebas para navegación desde contenido y relaciones.
- Verificar selección desde Learn y Deep Dive.

### Fase 2 — Identidad y detalles técnicos

- Consolidar identidad, resumen y ubicación.
- Presentar metadatos de clasificación arquitectónica cuando existan.
- Presentar qualifiedName y parentQualifiedName cuando existan.
- Añadir detalles específicos de FigmaMeta y otros metadatos soportados.
- Mantener fuera los campos no soportados por el esquema vigente.

### Fase 3 — Relaciones completas

- Clasificar las relaciones entrantes y salientes sin perder tipos ni direcciones.
- Añadir filtros o agrupaciones solo si mejoran la exploración sin ocultar relaciones.
- Resolver y probar aristas con extremos ausentes.
- Evitar duplicados entre contenido y relaciones.

### Fase 4 — Descomposición y paridad

- Extraer subcomponentes cuando reduzca complejidad y permita pruebas aisladas.
- Verificar los 27 tipos de nodo.
- Verificar grafos codebase, knowledge y design.
- Comprobar Learn y Deep Dive, y los demás modos que reutilicen NodeInfo.

### Fase 5 — Validación

- Ejecutar pruebas unitarias y de integración del dashboard.
- Ejecutar build y validaciones aplicables del workspace.
- Verificar visualmente selección, navegación, foco, historial y listas largas.
- Registrar evidencia antes de marcar el documento como completado.

## 9. Matriz mínima de pruebas

| ID | Caso | Resultado esperado |
| --- | --- | --- |
| I1 | Sin nodo seleccionado | Se muestra el estado vacío y no quedan datos del nodo anterior. |
| I2 | Seleccionar un FILE | INFO muestra identidad, ubicación, contenido y relaciones disponibles. |
| I3 | Seleccionar FUNCTION o CLASS | INFO muestra identidad, ubicación, metadatos presentes y relaciones. |
| I4 | Activar un nodo contenido | La selección navega al nodo hijo y actualiza INFO. |
| I5 | Activar una relación saliente | Navega al destino y actualiza INFO. |
| I6 | Activar una relación entrante | Navega al origen y actualiza INFO. |
| I7 | Relación con descripción | La descripción se expone como información complementaria. |
| I8 | Navegación por teclado | Todos los nodos y relaciones interactivos son alcanzables y activables por teclado. |
| I9 | Metadatos opcionales ausentes | No aparecen secciones vacías ni datos inferidos. |
| I10 | Nodo de conocimiento | Se mantienen categoría, wikilinks, backlinks y contenido disponibles. |
| I11 | Nodo de dominio/flujo | Se mantienen entidades, reglas, flujos y pasos disponibles. |
| I12 | Nodo Figma | Se muestran thumbnail y metadatos disponibles sin errores. |
| I13 | Cambio de grafo activo | INFO resuelve el ID en el grafo activo y no conserva datos residuales. |
| I14 | Focus y Open Code | Las acciones existentes operan sobre el nodo seleccionado. |
| I15 | Relaciones huérfanas | No se muestran destinos inexistentes ni se producen errores. |
| I16 | Clic en una capa desde el overview (por ejemplo, `scripts`) | En un solo clic se abre la capa y INFO muestra su descripción, cantidad de nodos y tipos presentes. |
| I17 | Capa con varios tipos de nodo | INFO muestra el total de nodos y la distribución por tipo con cantidades y proporciones correctas. |
| I18 | Capa con referencias a nodos inexistentes | Los contadores se calculan solo con nodos resueltos y no se producen errores. |
| I19 | Capa sin nodos resueltos | INFO muestra identidad y descripción; omite métricas y secciones sin datos. |
| I20 | Seleccionar un elemento de Contents de una capa | Navega al nodo seleccionado y presenta su inspector contextual. |
| I21 | Relaciones entre capas | Solo se muestran relaciones respaldadas por aristas reales cuyos extremos se resuelven en el grafo activo. |

## 10. Criterios de aceptación

1. INFO se actualiza con cada selección válida del grafo.
2. Los nodos contenidos y las relaciones se pueden activar con ratón y teclado.
3. Cada relación muestra su tipo y dirección desde la perspectiva del nodo seleccionado.
4. Los detalles específicos dependen del tipo y de los metadatos realmente presentes.
5. Los 27 tipos de nodo pueden inspeccionarse sin errores.
6. No se inventan firmas, parámetros, retornos ni propiedades ausentes del esquema.
7. Focus, Open Code e historial mantienen su comportamiento.
8. El inspector no altera el grafo, el layout, las posiciones ni las relaciones.
9. La implementación pasa las pruebas y validaciones pertinentes y cuenta con comprobación visual documentada.
10. El inspector de capa presenta una jerarquía visual diferenciada, métricas legibles y distribución por tipo; los porcentajes usan como denominador el total de nodos resueltos.
11. Contents y Relationships permiten navegar sin introducir una selección paralela ni duplicar relaciones estructurales.
12. Los datos incompletos, nodos huérfanos y capas vacías no producen errores ni métricas engañosas.

## 11. Estado de implementación

| Fase | Estado | Evidencia |
| --- | --- | --- |
| Diseño y contrato | En curso | Este documento. |
| Fase 1 — Interacción fiable | En curso | Selección contextual de capas y navegación del inspector de capas implementadas; agregación y casos unitarios añadidos; ejecución de pruebas pendiente. |
| Fase 2 — Identidad y detalles técnicos | Pendiente | — |
| Fase 3 — Relaciones completas | Pendiente | — |
| Fase 4 — Descomposición y paridad | Pendiente | — |
| Fase 5 — Validación | Pendiente | — |

## 12. Contrato visual del inspector de capas

El inspector de una capa tiene una composición propia porque una capa es un elemento de `KnowledgeGraph.layers`, no un `GraphNode`. Debe conservar la identidad y descripción de la capa y convertir sus datos agregados en información visual legible y navegable.

### 12.1. Jerarquía visual

1. **Contexto:** etiqueta `LAYER` y nivel de navegación actual.
2. **Identidad:** nombre de la capa como encabezado principal y descripción debajo.
3. **Métricas:** total de nodos resueltos y cantidad de tipos distintos presentes.
4. **Composición:** distribución por tipo de nodo, mostrando etiqueta, cantidad y proporción.
5. **Contents:** lista de nodos que pertenecen a la capa, con tipo y nombre; cada elemento permite navegar al nodo.
6. **Relationships:** relaciones entre nodos de esta capa y nodos externos, agrupadas por dirección o tipo cuando aporte claridad.

### 12.2. Reglas de cálculo

- Resolver `selectedLayer.nodeIds` contra `activeGraph.nodes`; no contar referencias que no resuelven.
- El total mostrado es la cantidad de nodos resueltos, no el tamaño de `nodeIds` sin validar.
- La cantidad de tipos distintos es el número de tipos con al menos un nodo resuelto.
- La proporción de cada tipo es `count / resolvedNodeCount * 100`. Si el total es cero, no calcular porcentajes.
- La suma de cantidades por tipo debe coincidir con el total de nodos resueltos.
- No etiquetar el total como `Source files`: las capas pueden contener funciones, clases y otros tipos. Usar `Nodes` o su traducción.
- La complejidad agregada solo puede mostrarse si se calcula a partir de `GraphNode.complexity` de los nodos resueltos y se documenta su regla de agregación. No usar una métrica no definida por el contrato.
- Las relaciones de capa se obtienen de `activeGraph.edges`; incluir únicamente aristas con al menos un extremo perteneciente a la capa y ambos extremos resueltos. Distinguir relaciones internas de externas para evitar presentarlas como dependencias externas.
- No crear relaciones entre capas por proximidad visual ni por pertenencia inferida.

### 12.3. Comportamiento visual e interacción

- La distribución por tipo se presenta como barras proporcionales o una visualización equivalente, acompañada siempre por cantidades y etiquetas; el color no es el único canal de distinción.
- Contents y Relationships son listas navegables con controles semánticos, foco visible y activación por teclado.
- Las listas extensas se desplazan dentro del panel.
- Las secciones sin resultados se omiten; no se muestran barras de cero, porcentajes indefinidos ni placeholders.
- Seleccionar un elemento de Contents o Relationships actualiza la selección usando el store existente.
- El diseño debe respetar los tokens visuales y el comportamiento responsive del dashboard, sin alterar el grafo ni su layout.

### 12.4. Estado de capa vacía o incompleta

- Si la capa existe pero ninguno de sus IDs resuelve, mostrar nombre y descripción, y omitir métricas, composición, Contents y Relationships.
- Si algunos IDs no resuelven, calcular todos los agregados solo con los nodos válidos y no mostrar referencias huérfanas.
- Si la capa no existe en el grafo activo, mostrar el estado vacío existente; nunca conservar la ficha de una capa de otro grafo.
