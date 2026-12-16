---
id: UA-CON-004
title: Contrato de resultados de análisis no soportados
version: 1.0.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Contrato de resultados de análisis no soportados

## 1. Propósito

Distinguir una capacidad que no existe para un archivo o etapa opcional de un fallo real de una capacidad que el sistema sí declaró soportar. El contrato aplica al análisis estructural, call graph y al benchmark determinista de repositorios grandes.

## 2. Resultados posibles

- **No soportado:** no existe parser registrado para la ruta o el parser no declara una capacidad opcional. Se contabiliza como omitido, no como fallo.
- **Correcto:** la capacidad declarada se ejecutó y produjo un resultado válido.
- **Fallido:** una capacidad declarada lanzó una excepción, no produjo el valor final requerido o devolvió datos mal formados.

La ausencia de soporte no debe ocultarse excluyendo el archivo del inventario del repositorio.

## 3. Análisis estructural

El escáner conserva en los totales todos los archivos descubiertos, incluidos aquellos para los que no existe parser estructural.

Si PluginRegistry.getPluginForFile(path) devuelve null:

- la ruta se incluye en filesSkipped;
- no se genera un resultado estructural para esa ruta;
- se registra una muestra con motivo no-registered-parser, cuando corresponda;
- la ejecución puede terminar en estado degraded si no hay otros fallos de integridad.

Si se selecciona un parser registrado y este falla, devuelve un valor final inválido o produce una salida dañada, el resultado es failed. No se debe degradar un fallo real a omisión.

## 4. Call graph opcional

Un parser puede admitir extracción estructural sin implementar la capacidad opcional de call graph.

En ese caso:

- la etapa estructural se considera correcta;
- la etapa de call graph se contabiliza como skipped;
- callGraphSkipped aumenta;
- no se incrementa callGraphFailed.

Si un parser anuncia la capacidad de call graph y falla al ejecutarla o devuelve una salida inválida, se contabiliza como fallo.

## 5. Estado de ejecución e informe

El benchmark utiliza el esquema de informe versionado 1.1.0. La semántica de omisión utiliza los campos existentes; no requiere introducir contadores alternativos que dupliquen la información.

El informe conserva, entre otros:

- filesSkipped y muestras acotadas skippedFileSamples;
- structureCoverage;
- structureFailed;
- callGraphFailed y callGraphSkipped;
- failedBatches;
- estado general ok, degraded o failed;
- integridad y digests de entrada y salida.

Un proceso con únicamente omisiones por falta de soporte puede finalizar como degraded con código de salida 0. Un fallo de parser registrado, de integridad o de una etapa determinista produce failed y código 1. Un uso inválido de la CLI produce código 2 y no genera informe.

La cobertura estructural utiliza como denominador todos los archivos explorados. Los archivos no soportados o ilegibles reducen la cobertura; no desaparecen del total.

## 6. Alternativas descartadas

No se excluyen del escaneo las extensiones sin parser. Esa opción oculta escala real del repositorio y requiere mantener una lista duplicada de extensiones.

Tampoco se añaden contadores de soporte que dupliquen filesSkipped y las métricas de capacidades opcionales, porque el esquema existente representa los estados necesarios.

## 7. Verificación

Las pruebas deben demostrar:

- un archivo sin parser registrado se contabiliza como omitido y puede producir estado degraded;
- un parser estructural sin call graph produce estructura correcta y call graph omitido;
- un parser registrado que lanza una excepción produce fallo;
- un parser que devuelve datos inválidos produce fallo;
- los totales de archivos explorados incluyen las rutas omitidas;
- el informe JSON y el resumen Markdown conservan el mismo pairId y cumplen el esquema 1.1.0;
- las omisiones no se confunden con errores de integridad.

## 8. Fuentes de implementación

- Benchmark: scripts/lib/large-repo-benchmark.mjs.
- Worker: scripts/lib/benchmark-stage-worker.mjs.
- Pruebas: benchmarks/tests/test_large_repo_benchmark.test.mjs y test_large_repo_report_schema.test.mjs.
- Esquema: docs/benchmarks/large-repo-report-1.1.0.schema.json.
- Registro de parsers: packages/core y sus adaptadores de análisis.

Este contrato describe la semántica de resultados; no afirma que se haya ejecutado el benchmark completo en todos los sistemas operativos.
