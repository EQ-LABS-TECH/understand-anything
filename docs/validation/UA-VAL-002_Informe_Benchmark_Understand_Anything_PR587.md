---
id: UA-VAL-002
title: Informe de benchmark de Understand Anything en PR 587
version: 1.0.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-07-17
updated: 2026-12-16
---

# Informe de benchmark de Understand Anything en PR 587

**Naturaleza:** evidencia histórica de las etapas deterministas del análisis estático. No incluye inferencia de modelos de lenguaje ni generación del dashboard. No representa una medición actual.

## 1. Ejecución

| Métrica | Valor |
| --- | --- |
| Estado | degraded |
| ID del par | d7a047c6-9c05-41b2-9923-43a1e71e9634 |
| Sujeto | understand-anything-pr587-full-sample |
| Commit del sujeto | 851ca14ebab22c81fde136986263d550daa38ee3 |
| Sujeto modificado | false |
| Commit de la herramienta | 851ca14ebab22c81fde136986263d550daa38ee3 |
| Herramienta modificada | false |
| Versión de la herramienta | 2.9.3 |
| Inicio (UTC) | 2026-07-17T11:45:14.919Z |
| Duración total | 11734.69 ms |
| Concurrencia | 5 |
| Se invocó LLM | No |

## 2. Escala

| Métrica | Valor |
| --- | --- |
| Archivos | 459 |
| Líneas | 127155 |
| Bytes de origen | 8918520 |
| Filtrados por exclusión del usuario | 0 |
| Ausentes durante la medición | 0 |

## 3. Etapas

| Etapa | Estado | Duración | RSS máximo / máximo de worker (bytes) | CPU usuario (micros) | CPU sistema (micros) | Salida (bytes) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| exploración | ok | 783.46 ms | 80,211,968 | 281,000 | 407,000 | 82,572 |
| imports | ok | 1172.55 ms | 190,054,400 | 906,000 | 562,000 | 71,809 |
| lotes | ok | 1169.17 ms | 191,143,936 | 875,000 | 578,000 | 354,328 |
| estructura | ok | 8070.21 ms | 193,888,256 | 18,300,000 | 21,344,000 | 1,636,826 |

## 4. Integridad y reproducibilidad

| Métrica | Valor |
| --- | --- |
| Todos los archivos explorados fueron asignados a lotes | true |
| Cobertura estructural | 1 |
| Archivos omitidos | 20 |
| Lotes fallidos | 0 |
| Rutas estructurales ausentes | 0 |
| Rutas estructurales duplicadas | 0 |
| Rutas estructurales inesperadas | 0 |
| Lotes estructurales mal formados | 0 |
| Digest de entrada (SHA-256) | ff0ab0d785f92f6324bc36c389a50abdbfa86ddb6a892a0439be1162a4da6a6f |
| Digest de salida (SHA-256) | 69f6cee48ef7e3febf0c5bb7dd04528010fc5764386b9982a44865813d9ec24a |
| Versión del esquema | 1.0.0 |

## 5. Entorno

| Métrica | Valor |
| --- | --- |
| Plataforma | win32 |
| Versión del sistema operativo | 10.0.26200 |
| Arquitectura | x64 |
| Node.js | v22.18.0 |
| CPU | 13th Gen Intel(R) Core(TM) i9-13900HX |
| Núcleos lógicos | 32 |
| Memoria (bytes) | 16907100160 |

## 6. Advertencias

- batching: 5