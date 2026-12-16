---
id: UA-CON-005
title: Contrato del esquema del grafo de conocimiento
version: 0.2.0
status: in-progress
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Contrato del esquema del grafo de conocimiento

## 1. Propósito

Definir la estructura observable del archivo `knowledge-graph.json` producido y consumido por Understand Anything. Este contrato consolida y actualiza el modelo de grafo descrito en los planes fundacionales heredados.

## 2. Fuente de verdad

La implementación vigente determina el contrato:

- `marketplace/plugins/understand-anything/packages/core/src/types.ts`: tipos TypeScript públicos del grafo y sus metadatos.
- `marketplace/plugins/understand-anything/packages/core/src/schema.ts`: esquemas Zod, enumeraciones y reglas de validación.
- Las pruebas de Core verifican los tipos, la normalización y la validación del grafo.

Si este documento y la implementación divergen, debe investigarse la diferencia y actualizarse el contrato junto con el cambio de código. Este documento no sustituye los esquemas ejecutables.

## 3. Archivo y ubicación

El grafo estructural se guarda como `knowledge-graph.json` en el directorio de datos del proyecto:

- Ubicación predeterminada: `.ua/knowledge-graph.json`.
- Compatibilidad heredada: `.understand-anything/knowledge-graph.json`, cuando el proyecto ya utiliza ese directorio.

La instalación del plugin no es propietaria del grafo. Los datos pertenecen al proyecto analizado.

## 4. Estructura raíz

El objeto `KnowledgeGraph` contiene:

| Campo | Requerido | Tipo | Descripción |
| --- | --- | --- | --- |
| `version` | Sí | `string` | Versión declarada del formato del grafo. |
| `kind` | No | `codebase | knowledge | design` | Familia de grafo. |
| `project` | Sí | `ProjectMeta` | Identidad y contexto del proyecto analizado. |
| `nodes` | Sí | `GraphNode[]` | Nodos del grafo. |
| `edges` | Sí | `GraphEdge[]` | Relaciones entre nodos. |
| `layers` | Sí | `Layer[]` | Agrupaciones lógicas para navegación y presentación. |
| `tour` | Sí | `TourStep[]` | Recorrido guiado del proyecto. |

### 4.1 Metadatos del proyecto

`project` contiene todos estos campos obligatorios:

- `name`: nombre del proyecto.
- `languages`: lenguajes y formatos detectados.
- `frameworks`: frameworks detectados.
- `description`: descripción del proyecto.
- `analyzedAt`: fecha y hora del análisis.
- `gitCommitHash`: revisión Git asociada al análisis.

## 5. Nodos

Cada nodo requiere `id`, `type`, `name`, `summary`, `tags` y `complexity`. Los campos `filePath`, `lineRange`, `qualifiedName`, `parentQualifiedName` y `languageNotes` son opcionales.

La enumeración canónica de tipos contiene 27 valores:

| Familia | Tipos |
| --- | --- |
| Código | `file`, `function`, `class`, `module`, `concept` |
| Elementos no-code | `config`, `document`, `service`, `table`, `endpoint`, `pipeline`, `schema`, `resource` |
| Dominio | `domain`, `flow`, `step` |
| Conocimiento | `article`, `entity`, `topic`, `claim`, `source` |
| Diseño | `page`, `screen`, `component`, `componentSet`, `instance`, `token` |

### 5.1 Campos comunes

- `id`: identificador único dentro del grafo.
- `type`: uno de los tipos canónicos anteriores.
- `name`: nombre de presentación.
- `filePath`: ruta relativa al proyecto, cuando el nodo representa un recurso local.
- `lineRange`: par de números que delimita el rango de líneas, cuando corresponde.
- `qualifiedName` y `parentQualifiedName`: identidad cualificada y contexto contenedor de símbolos.
- `summary`: explicación breve del nodo.
- `tags`: etiquetas descriptivas.
- `complexity`: `simple`, `moderate` o `complex`.
- `languageNotes`: observaciones específicas del lenguaje.

### 5.2 Metadatos especializados

Los nodos pueden incluir los siguientes objetos opcionales:

- `domainMeta`: `entities`, `businessRules`, `crossDomainInteractions`, `entryPoint` y `entryType`. Los valores admitidos para `entryType` son `http`, `cli`, `event`, `cron` y `manual`.
- `knowledgeMeta`: `wikilinks`, `backlinks`, `category` y `content`.
- `figmaMeta`: `fileKey`, `nodeId`, `figmaType`, `thumbnailUrl`, `dimensions`, `tokenKind`, `tokenValue`, `prototypeTargets` y `componentKey`. `dimensions` contiene `width` y `height`; `tokenKind` admite `color`, `type`, `spacing`, `effect` y `grid`.

### 5.3 Clasificación arquitectónica y contexto de pruebas

Los nodos pueden incorporar metadatos de clasificación:

- `architectureCategory`: `code`, `config`, `docs`, `infra`, `data`, `domain`, `knowledge` o `unknown`.
- `classificationSource`: `explicit`, `inherited`, `semantic`, `repository_rule` o `unknown`.
- `classificationConfidence`: número entre 0 y 1.
- `classificationReason`, `classificationRuleId` e `inheritedFromNodeId`: procedencia y explicación de la clasificación.
- `classificationOverride`: indica una anulación explícita.
- `testContext`: `unit`, `integration`, `e2e`, `other` o `unknown`.

La categoría arquitectónica y el contexto de pruebas son dimensiones independientes. La semántica, precedencia y herencia de estos campos se especifica en [UA-CON-006 — Contrato de clasificación arquitectónica portable](UA-CON-006_Contrato_Clasificacion_Arquitectonica_Portable.md).

## 6. Relaciones

Cada arista requiere `source`, `target`, `type`, `direction` y `weight`. `description` es opcional.

`direction` admite `forward`, `backward` y `bidirectional`. `weight` es un número entre 0 y 1, incluidos ambos extremos.

La enumeración contiene 38 tipos:

| Familia | Tipos |
| --- | --- |
| Estructurales | `imports`, `exports`, `contains`, `inherits`, `implements` |
| Comportamiento | `calls`, `subscribes`, `publishes`, `middleware` |
| Flujo de datos | `reads_from`, `writes_to`, `transforms`, `validates` |
| Dependencias | `depends_on`, `tested_by`, `configures` |
| Semánticas | `related`, `similar_to` |
| Infraestructura | `deploys`, `serves`, `provisions`, `triggers` |
| Esquemas y datos | `migrates`, `documents`, `routes`, `defines_schema` |
| Dominio | `contains_flow`, `flow_step`, `cross_domain` |
| Conocimiento | `cites`, `contradicts`, `builds_on`, `exemplifies`, `categorized_under`, `authored_by` |
| Diseño | `instance_of`, `variant_of`, `uses_token` |

Los extremos de una relación deben identificar nodos del grafo. La validación de integridad y la normalización se realizan mediante Core; no se debe deducir que una arista es válida únicamente porque sus campos tengan el tipo correcto.

## 7. Capas y recorridos

### 7.1 Capas

Cada `Layer` contiene:

- `id`, `name` y `description`;
- `nodeIds`, lista de nodos incluidos;
- `containerLabels`, campo opcional con etiquetas para agrupaciones internas.

Cada etiqueta de contenedor contiene un `name` no vacío y una lista `nodeIds`.

### 7.2 Pasos del recorrido

Cada `TourStep` contiene `order`, `title`, `description` y `nodeIds`. El campo `languageLesson` es opcional y aporta contexto didáctico.

Los identificadores incluidos en capas y recorridos deben corresponder a nodos existentes.

## 8. Artefactos relacionados que no forman parte del grafo

El directorio de datos puede contener otros artefactos. No deben confundirse con el objeto `KnowledgeGraph`:

- `meta.json`: utiliza el modelo `AnalysisMeta`, con `lastAnalyzedAt`, `gitCommitHash`, `version`, `analyzedFiles` y `theme` opcional. `theme` contiene `presetId` y `accentId`.
- `code-lessons.json`: utiliza el modelo `CodeLessons`, con `version`, `generatedAt` y un mapa de archivos. Cada archivo contiene `overview` y `sections`; cada sección contiene `title`, `lineRange`, `explanation` y `tourOrder` opcional.

Estos artefactos tienen estructuras y ciclos de actualización propios.

## 9. Validación y evolución

Core define esquemas Zod para el grafo, sus nodos, relaciones, capas, recorridos y metadatos del proyecto. Entre las restricciones explícitas están:

- enumeraciones cerradas para tipos de nodo, relación, complejidad, dirección y clasificación;
- rangos de 0 a 1 para `weight` y `classificationConfidence`;
- pares numéricos para `lineRange`;
- listas de cadenas para identificadores y etiquetas;
- `name` no vacío en las etiquetas de contenedor.

El esquema de nodo admite propiedades adicionales mediante `passthrough`; esto no convierte los campos adicionales en parte de la API estable. Los consumidores deben depender de los campos documentados y tipados.

Cualquier cambio en tipos, campos, enumeraciones, validación o semántica requiere actualizar este contrato y las pruebas correspondientes. Los consumidores deben tolerar campos opcionales y utilizar `kind` cuando necesiten distinguir las familias de grafo.

## 10. Migración desde el diseño fundacional

El plan heredado de fase 1 describía un grafo inicial con cinco tipos de nodo y un conjunto reducido de relaciones. Ese modelo fue ampliado para cubrir recursos no-code, dominio, conocimiento y diseño, así como clasificación arquitectónica y contexto de pruebas.

También describía un workspace con `packages/core`, `packages/skill` y `packages/dashboard` en la raíz del repositorio. Esa estructura ya no representa la distribución actual: los paquetes viven dentro de `marketplace/plugins/understand-anything/`. Las instrucciones de scaffolding y los comandos de aquella fase no deben ejecutarse sobre el repositorio actual.

El conocimiento vigente del diseño fundacional queda distribuido entre este contrato, `UA-ARC-001`, `UA-ARC-006`, `UA-ARC-009` y la documentación portable del plugin. El plan original se conserva en el historial Git como referencia histórica, no como guía de implementación vigente.
