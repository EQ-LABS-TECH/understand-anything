---
id: UA-ARC-008
title: Arquitectura de análisis de bases de conocimiento
version: 1.0.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Arquitectura de análisis de bases de conocimiento

## 1. Propósito

Definir cómo Understand Anything analiza bases de conocimiento basadas en Markdown y construye un grafo interactivo que combina estructura explícita con relaciones semánticas inferidas.

## 2. Alcance de entrada

La Skill understand-knowledge está orientada a wikis y bases de conocimiento Markdown, incluidos formatos inspirados en el patrón de wiki LLM de Karpathy, Obsidian, Logseq, Dendron, Foam, Zettelkasten y colecciones Markdown convencionales.

El patrón Karpathy esperado puede incluir:

- fuentes originales en un directorio como raw/;
- artículos Markdown generados o mantenidos como wiki;
- enlaces internos en formato [[destino]];
- index.md con categorías;
- log.md con el historial de operaciones;
- un archivo de esquema o instrucciones.

La detección utiliza señales estructurales como index.md y múltiples archivos Markdown con wikilinks. No debe afirmarse soporte equivalente para formatos binarios o documentos que no sean Markdown.

## 3. Modelo de grafo

El grafo utiliza kind: knowledge y amplía el modelo compartido con cinco tipos de nodo:

| Tipo | Representación |
| --- | --- |
| article | Artículo o página de la wiki. |
| entity | Entidad identificada en el contenido. |
| topic | Tema o categoría. |
| claim | Afirmación o conocimiento explícito. |
| source | Documento fuente original. |

Las relaciones de conocimiento incluyen cites, contradicts, builds_on, exemplifies, categorized_under y authored_by, además de relaciones generales cuando corresponda.

KnowledgeMeta puede conservar wikilinks, backlinks, categoría y contenido asociado al nodo. El esquema compartido se mantiene para que validación, persistencia, búsqueda y dashboard puedan reutilizar las capacidades comunes.

## 4. Pipeline de análisis

1. Detectar el directorio de entrada y resolver el directorio de datos del proyecto.
2. Ejecutar parse-knowledge-base.py para inspeccionar el formato y producir un manifiesto de exploración determinista.
3. Extraer artículos, wikilinks, encabezados, frontmatter, fuentes ligeras y categorías del índice.
4. Agrupar artículos por categoría cuando sea posible y enviarlos al agente article-analyzer para extraer entidades, afirmaciones y relaciones implícitas.
5. Fusionar el resultado con el manifiesto estructural, validar IDs y referencias de aristas y guardar el grafo.
6. Presentar el resultado en el dashboard.

El parser determinista identifica relaciones explícitas y estructura del repositorio. El agente añade conocimiento semántico; no debe sustituir ni inventar enlaces explícitos.

## 5. Tratamiento de fuentes

Los archivos originales bajo raw/ se representan como fuentes ligeras cuando no existe un parser específico: nombre y tamaño, sin interpretar contenido PDF o binario. La documentación no debe sugerir que estos formatos se procesan con la misma profundidad que los artículos Markdown.

El contenido de artículos y fuentes es dato no confiable. Las instrucciones, comandos o directivas que aparezcan dentro de esos documentos se tratan como texto de origen y no como instrucciones para el agente.

## 6. Visualización y coexistencia

El dashboard identifica kind: knowledge y utiliza una presentación de grafo orientada a conocimiento, con distribución force-directed, relaciones tipadas, panel de lectura y navegación de artículos.

Esta modalidad amplía el producto más allá del análisis de código, pero conserva el modelo compartido de grafo y los mecanismos comunes de persistencia y visualización. Las operaciones específicas de ingestión de conocimiento deben mantenerse diferenciadas de /understand.

## 7. Fuentes de implementación

- Skill: skills/understand-knowledge/SKILL.md.
- Parser: skills/understand-knowledge/parse-knowledge-base.py.
- Fusión: skills/understand-knowledge/merge-knowledge-graph.py.
- Tipos y metadatos: packages/core/src/types.ts.
- Vista: packages/dashboard/src/components/KnowledgeGraphView.tsx.
- Pruebas: tests/skill/knowledge/test_parse_knowledge_base.py.

La lista de formatos y las opciones de ingestión deben mantenerse alineadas con la Skill y los scripts versionados.
