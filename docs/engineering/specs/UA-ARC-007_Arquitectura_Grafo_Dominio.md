---
id: UA-ARC-007
title: Arquitectura del grafo de conocimiento de dominio
version: 1.0.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Arquitectura del grafo de conocimiento de dominio

## 1. Propósito

Describir cómo Understand Anything extrae dominios de negocio, flujos y pasos de proceso desde un repositorio y los presenta como un grafo independiente de la vista estructural del código.

## 2. Artefacto y modelo

El análisis de dominio produce domain-graph.json dentro del directorio de datos del proyecto:

- .ua/ por defecto;
- .understand-anything/ cuando el proyecto ya utiliza ese directorio heredado.

El grafo utiliza el modelo compartido de nodos y aristas de Core, extendido con tres tipos de nodo:

| Tipo | Significado |
| --- | --- |
| domain | Área de negocio de nivel superior. |
| flow | Proceso o flujo de negocio perteneciente a un dominio. |
| step | Acción individual que forma parte de un flujo. |

Las relaciones de dominio son:

- contains_flow: conecta un dominio con sus flujos.
- flow_step: conecta un flujo con sus pasos; el peso de la arista expresa el orden.
- cross_domain: representa una interacción entre dominios.

Los nodos pueden incluir DomainMeta con entidades, reglas de negocio, interacciones entre dominios, punto de entrada y tipo de entrada (http, cli, event, cron o manual).

## 3. Fuentes de contexto

El flujo admite dos rutas:

1. **Derivar desde un grafo estructural existente:** utiliza los nodos, resúmenes, tags, capas y relaciones del grafo de /understand. Evita volver a explorar los archivos.
2. **Análisis independiente:** cuando no existe un grafo estructural, ejecuta una exploración ligera para obtener árbol de archivos, puntos de entrada, exports/imports y fragmentos relevantes.

El script extract-domain-context.py prepara material de contexto; no genera por sí mismo el grafo de dominio. El agente domain-analyzer interpreta ese contexto y produce el análisis intermedio.

## 4. Pipeline

1. Resolver el proyecto y su directorio de datos, conservando la ubicación heredada cuando ya exista.
2. Detectar si hay un grafo estructural utilizable o si se necesita la exploración ligera.
3. Preparar el contexto mediante extract-domain-context.py cuando corresponda.
4. Invocar domain-analyzer con el contexto seleccionado.
5. Validar nodos, aristas, identificadores y referencias.
6. Guardar domain-graph.json y limpiar los artefactos intermedios temporales.
7. Abrir el dashboard para presentar la vista de dominio.

El análisis no debe inventar dominios, flujos ni pasos. Cada elemento debe estar respaldado por el código y el contexto analizado. Las rutas de archivos de los pasos son relativas a la raíz del proyecto; si no se conoce una ubicación exacta, se omite en lugar de adivinarla.

## 5. Visualización

Dashboard detecta domain-graph.json y ofrece una vista de dominio diferenciada de la vista estructural. La vista presenta una jerarquía horizontal dominio → flujo → paso y permite navegar desde el conocimiento de negocio hacia los componentes estructurales relacionados cuando existen referencias compatibles.

El grafo de dominio puede carecer de layers y tour; la vista de dominio no debe asumir que esos elementos están disponibles.

## 6. Tolerancia y coexistencia

- Si no existe grafo estructural, la Skill puede realizar el análisis ligero independiente.
- Si existe un grafo estructural, puede derivar el contexto de él sin volver a escanear archivos.
- Un domain-graph.json inválido no debe provocar que el dashboard interprete datos corruptos como válidos; debe mantenerse disponible la vista estructural cuando sea posible.
- Los grafos estructural y de dominio son artefactos distintos y no deben mezclarse de forma que se contamine el modelo estructural.

## 7. Fuentes de implementación

- Skill: skills/understand-domain/SKILL.md.
- Preparación de contexto: skills/understand-domain/extract-domain-context.py.
- Agente: agents/domain-analyzer.md.
- Tipos compartidos: packages/core/src/types.ts.
- Vista: packages/dashboard/src/components/DomainGraphView.tsx.
- Pruebas: packages/core/src/__tests__/domain-types.test.ts, domain-normalize.test.ts y domain-persistence.test.ts.

La presencia de estas rutas identifica la implementación y sus pruebas; no afirma que se hayan ejecutado durante esta migración.
