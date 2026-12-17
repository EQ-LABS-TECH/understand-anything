---
id: UA-ARC-011
title: Arquitectura de integración con Figma
version: 1.0.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Arquitectura de integración con Figma

## 1. Propósito

Describir la integración que importa un archivo de Figma mediante su API REST, construye un grafo de conocimiento de diseño y lo presenta en el dashboard existente.

## 2. Identidad del grafo

El resultado utiliza el modelo compartido de grafo con kind: design y se guarda en el directorio de datos del proyecto:

- knowledge-graph.json;
- meta.json;
- intermediate/scan-manifest.json durante el proceso.

El valor kind: design es necesario para que el normalizador aplique los alias específicos de diseño. Por ejemplo, page representa una página de Figma, mientras que en grafos de conocimiento page se normaliza como article. Los alias de diseño no deben aplicarse a grafos codebase o knowledge.

## 3. Modelo de nodos y relaciones

Los tipos de nodo de diseño son:

| Tipo | Significado |
| --- | --- |
| page | Página del archivo de Figma. |
| screen | Frame o pantalla. |
| component | Componente reutilizable. |
| componentSet | Conjunto de variantes de componente. |
| instance | Instancia de componente. |
| token | Token de diseño. |

Las relaciones de diseño incluyen instance_of, variant_of y uses_token.

FigmaMeta puede conservar fileKey, nodeId, figmaType, thumbnailUrl, dimensiones, tokenKind, tokenValue, prototypeTargets y componentKey. Los campos opcionales deben reflejar datos obtenidos o derivados de la API; no se inventan identificadores ni valores de tokens.

## 4. Autenticación y seguridad

La integración requiere FIGMA_TOKEN en el entorno del proceso. El token se envía únicamente en la cabecera X-Figma-Token de las solicitudes a api.figma.com.

El token nunca se escribe en knowledge-graph.json, meta.json, registros ni archivos intermedios. La Skill debe detenerse si falta el token y explicar cómo configurarlo.

A diferencia del análisis local de código, la integración con Figma realiza llamadas salientes a la API de Figma y no es completamente offline.

## 5. Pipeline de importación

1. Recibir una URL de Figma o una clave de archivo y el idioma opcional.
2. Resolver PROJECT_ROOT y UA_DIR, conservando .understand-anything cuando ya exista.
3. Asegurar que Core esté compilado y crear el directorio intermedio.
4. Ejecutar figma-scan.mjs para recuperar y normalizar el árbol de diseño. El script genera scan-manifest.json y estadísticas por tipo de nodo.
5. Si el archivo no ha cambiado, la salida UP_TO_DATE termina el proceso. UNDERSTAND_FIGMA_FORCE=1 solicita una reconstrucción completa.
6. Agrupar nodos por página y enriquecerlos con design-analyzer. Los lotes se procesan de forma concurrente y un lote fallido genera una advertencia; el manifiesto determinista permanece como base.
7. Ejecutar figma-merge.mjs, que combina el manifiesto y los lotes, valida el grafo y restablece kind: design.
8. Guardar knowledge-graph.json y meta.json, limpiar los intermedios salvo scan-manifest.json y abrir el dashboard.

## 6. Integración con el dashboard

El dashboard utiliza kind: design para seleccionar la vista y el conjunto de alias de diseño. La representación puede incluir páginas, pantallas, componentes, variantes, instancias y tokens, además de miniaturas y dimensiones cuando existan.

La vista de diseño comparte el modelo de grafo, validación y dashboard, pero no debe reinterpretar los nodos como archivos, funciones o entidades de conocimiento.

## 7. Fuentes de implementación

- Skill: skills/understand-figma/SKILL.md.
- Exploración determinista: skills/understand-figma/figma-scan.mjs.
- Fusión y validación: skills/understand-figma/figma-merge.mjs.
- Agente: agents/design-analyzer.md.
- Tipos y metadatos: packages/core/src/types.ts.
- Normalización por tipo de grafo: packages/core/src/schema.ts.

Las credenciales de Figma son datos sensibles y no forman parte del contrato de persistencia del grafo.
