---
id: UA-ARC-010
title: Arquitectura de procesamiento semántico por lotes
version: 1.1.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Arquitectura de procesamiento semántico por lotes

## 1. Propósito

Describir cómo /understand divide repositorios grandes en unidades de análisis, reduce el coste de orquestación y reconstruye un grafo coherente a partir de resultados parciales.

## 2. Fases y artefactos

El procesamiento por lotes forma parte del pipeline de /understand:

1. El escáner produce scan-result.json.
2. compute-batches.mjs construye batches.json y neighborMap.
3. Los agentes analizan los archivos de cada lote y escriben resultados parciales batch-*.json.
4. merge-batch-graphs.py combina y normaliza los resultados en assembled-graph.json.
5. La fase de revisión semántica examina inconsistencias que el código determinista no puede detectar.
6. El ensamblado final valida y publica el grafo.

Los artefactos intermedios se escriben en .ua/intermediate/ o en el directorio heredado .understand-anything/intermediate/.

## 3. Agrupación de archivos de código

compute-batches construye un grafo de imports y aplica detección de comunidades Louvain para agrupar archivos relacionados. El objetivo es que los archivos que colaboran en una funcionalidad se analicen en conjunto y que las dependencias entre lotes puedan comunicarse mediante neighborMap.

Si Louvain falla, el algoritmo utiliza una asignación determinista por orden alfabético y tamaño de lote. El fallback debe mantener la reproducibilidad y permitir continuar el análisis sin ocultar la advertencia.

Los lotes pequeños que pueden combinarse se agrupan en lotes misc para reducir el coste de despachar agentes. Los lotes que requieren aislamiento semántico conservan su condición no combinable.

## 4. Archivos no-code y agrupación complementaria

Los archivos no-code se agrupan mediante reglas específicas por tipo y directorio. Las reglas separan los grupos que necesitan tratamiento semántico propio y agrupan el resto por directorio padre con un máximo de archivos por lote.

La lista de grupos, tamaños máximos y condiciones de combinación son parámetros internos de implementación. Deben modificarse junto con sus pruebas y no se convierten en contratos públicos por aparecer en este documento.

## 5. Vecindad entre lotes

neighborMap permite que un agente conozca referencias relevantes que quedan fuera de su lote. Incluye el índice del lote vecino y, cuando se puede extraer sin ambigüedad, detalles de símbolos exportados.

La extracción de detalles de símbolos exige una correspondencia única entre exportación y declaración. Exportaciones por defecto, alias, reexportaciones o declaraciones ambiguas no se presentan como identidades exactas.

Si falla la inicialización de Tree-sitter o la extracción de exports, el proceso registra una advertencia y limita las referencias cruzadas al nivel de archivo; un error aislado no debe cancelar silenciosamente el resto del análisis.

## 6. Fusión y normalización

merge-batch-graphs.py combina los archivos de resultados parciales y normaliza:

- IDs de nodos y prefijos canónicos;
- valores de complejidad;
- formas y direcciones de aristas;
- referencias a nodos existentes;
- relaciones imports recuperables desde importMap;
- relaciones tested_by, conservando la evidencia semántica y corrigiendo su dirección cuando el archivo analizado es el test.

La fusión admite archivos de lotes divididos en partes y el grafo baseline batch-existing.json utilizado por el análisis incremental. Los archivos mal formados se notifican y no deben convertirse en nodos o aristas válidos por corrección silenciosa.

## 7. Límites de memoria y concurrencia

compute-batches limita la lectura paralela de archivos para evitar agotar descriptores en repositorios grandes. La concurrencia de lectura, el tamaño de los lotes y los umbrales de combinación son parámetros de rendimiento, no garantías de capacidad universales.

El benchmark determinista puede ejecutar el cálculo de lotes fuera del directorio del proyecto mediante --scan-result y --output. En ese modo los artefactos intermedios se mantienen fuera del repositorio analizado.

## 8. Determinismo y fallos

- El fallback de agrupación debe ser determinista.
- Los índices de lote deben ser estables para una misma entrada y configuración.
- Una advertencia por archivo no debe abortar el proceso completo si puede aislarse.
- Los errores de integridad del grafo deben quedar visibles y bloquear la publicación cuando corresponda.
- Los resultados parciales no deben reemplazar el grafo publicado hasta completar la validación final.

### 8.1. Revisión opcional del grafo

La Skill `understand` ejecuta siempre la validación determinista integrada. La opción `--review` añade el despacho del agente `graph-reviewer`; sin esa opción, no se ejecuta ese agente. La revisión semántica de ensamblado mediante `assemble-reviewer` es una fase distinta y no debe confundirse con el revisor opcional.

### 8.2. Control del contexto

`batchImportData` es la fuente autoritativa para las aristas `imports`; el agente no debe volver a resolver esas rutas leyendo el código. `neighborMap` aporta contexto de símbolos y relaciones que cruzan límites de lote, sin convertir candidatos ambiguos en identidades confirmadas.

Los tamaños de lote, umbrales de división, concurrencia y estimaciones de ahorro de tokens son parámetros internos dependientes de la versión y del repositorio. Las estimaciones históricas medidas sobre una muestra concreta no constituyen garantías de rendimiento para otros proyectos.

## 9. Fuentes de implementación y pruebas

- Cálculo de lotes: skills/understand/compute-batches.mjs.
- Fusión de resultados: skills/understand/merge-batch-graphs.py.
- Orquestación: skills/understand/SKILL.md.
- Contratos de nodos y aristas: packages/core/src/types.ts y schema.ts.
- Pruebas: suites de compute-batches y merge-batch-graphs bajo tests/skill/understand/.

Los valores internos de concurrencia, tamaño y combinación deben verificarse directamente en el código de la versión que se esté documentando.
