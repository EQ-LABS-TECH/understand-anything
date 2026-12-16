---
id: UA-RUN-001
title: Procedimiento de benchmark para monorepositorios grandes
version: 1.0.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Procedimiento de benchmark para monorepositorios grandes

## 1. Propósito y alcance

Este procedimiento permite recopilar evidencia reproducible de escala y rendimiento en repositorios grandes sin ejecutar un modelo de lenguaje. Está pensado para ejecuciones locales y de la comunidad en proyectos que superan el tamaño habitual de los fixtures de CI.

El ejecutor utiliza los helpers deterministas reales de `/understand`:

1. exploración, clasificación y conteo de líneas de archivos;
2. extracción estática del mapa de imports;
3. planificación de lotes semánticos;
4. extracción estructural con Tree-sitter para cada lote.

El informe registra tiempo de pared, tiempo de CPU cuando está disponible, memoria residente máxima, tamaño de salida, escala del repositorio, estadísticas de lotes, cobertura estructural y digests SHA-256 deterministas.

Para los helpers de exploración, imports y lotes, `peakRssBytes` representa el RSS máximo del proceso correspondiente. La etapa estructural concurrente informa `maxWorkerPeakRssBytes`, es decir, el RSS máximo de un worker individual y no la suma de todos los workers. Sus valores `userCpuTimeMicros` y `systemCpuTimeMicros` se suman entre todos los workers estructurales.

El benchmark **no** ejecuta un modelo de lenguaje, llama a una API, cuenta tokens, estima costes, genera un grafo de conocimiento ni renderiza el dashboard. Sus resultados no deben presentarse como benchmark integral de `/understand`. `estimatedAgentInputBytes` representa el tamaño del payload determinista de lotes, no una estimación de tokens.

## 2. Ejecutar el benchmark

Desde la raíz de un checkout de Understand Anything:

~~~bash
pnpm install --frozen-lockfile
pnpm --dir marketplace/plugins/understand-anything --filter @understand-anything/core build
pnpm benchmark:large-repo /ruta/absoluta/al/repositorio --label nombre-publico --output /ruta/absoluta/benchmark-results/nombre-publico.json
~~~

El comando escribe dos archivos:

- `nombre-publico.json`, conforme al [esquema de informe versionado](large-repo-report-1.1.0.schema.json);
- `nombre-publico.md`, un resumen legible junto al JSON.

Las pruebas del benchmark compilan el esquema y validan informes normales, vacíos, degradados y fallidos parcialmente. El ejecutor no realiza validación del esquema en tiempo de ejecución.

Los archivos JSON y Markdown comparten un `pairId` generado. Las escrituras del mismo par se serializan mediante un bloqueo exclusivo y un fallo síncrono detectado intenta restaurar ambos archivos anteriores. Esto no es una transacción de sistema de archivos atómica ante caídas: la terminación del proceso, pérdida de energía o fallo del equipo entre renombrados puede dejar un par incompleto o desparejado. Los consumidores deben comparar el `pairId` de ambos archivos y rechazar diferencias. Los fallos de recuperación se informan mediante contadores acotados; los errores del informe no exponen rutas del sistema de archivos.

La concurrencia predeterminada es 5. Se puede cambiar con `--concurrency 1` hasta `--concurrency 32`. Utiliza la misma concurrencia al comparar ejecuciones.

Los archivos intermedios se crean en el directorio temporal del sistema operativo y se eliminan al terminar. Los datos de análisis existentes en `.ua/` y `.understand-anything/` se excluyen de la entrada. Las únicas escrituras persistentes son el informe JSON solicitado y su resumen Markdown adyacente. `--output` es obligatorio y debe resolverse fuera del repositorio analizado; la CLI aplica este límite, incluso mediante alias del sistema de archivos.

Los resúmenes de advertencias publicados tienen tamaño limitado. Cada entrada registra la etapa, el total `count`, hasta cinco `messages` saneados y un indicador `truncated` que señala detalles omitidos o acortados.

Los diagnósticos estructurales se limitan para toda la ejecución, no una vez por lote. El informe conserva muestras deterministas y recuentos agregados de éxitos, fallos y omisiones, pero descarta stdout y stderr sin procesar de cada worker después de generar los resúmenes. La cobertura estructural es el número de análisis estructurales correctos dividido entre el inventario completo de archivos explorados; los archivos no soportados o ilegibles reducen la cobertura.

La advertencia estructural incluye el total de archivos omitidos e ilegibles, además de hasta 25 muestras deterministas de rutas en `stages.structure.skippedFileSamples`. Cada muestra registra ruta relativa, motivo (sin parser registrado o error de lectura) y código de error cuando está disponible. La advertencia legible por personas está limitada a 4 KiB.

Los archivos sin parser estructural registrado se contabilizan en `filesSkipped` y producen un informe degradado. La ausencia de una capacidad opcional de call graph también se omite. Cuando un parser anuncia una capacidad, una excepción o resultado inválido se considera fallo de integridad, no trabajo omitido.

`--keep-artifacts` conserva los archivos intermedios e imprime su ubicación. Esos archivos privados contienen rutas absolutas y datos estructurales detallados; no los publiques sin revisarlos y sanearlos.

## 3. Protocolo de reproducibilidad

Para que otra persona pueda reproducir los resultados:

1. Registra un commit inmutable de Understand Anything y otro del repositorio analizado. El informe captura ambos commits cuando los directorios son worktrees Git.
2. Utiliza worktrees limpios cuando sea posible. El informe registra `dirty: true` cuando existen cambios versionados o no versionados, y el Markdown muestra una advertencia cuando el worktree de la herramienta o del proyecto está modificado.
3. Mantén constantes el sistema operativo, versión de Node.js, equipo, concurrencia y reglas de `.understandignore` entre ejecuciones comparadas.
4. Ejecuta al menos tres veces y conserva todos los informes. Considera la primera ejecución como posible resultado de caché fría; no la descartes silenciosamente.
5. Compara tiempo y memoria solo en el mismo equipo. Los informes de distintos equipos sirven como evidencia de escala, pero no como comparación justa de regresiones de rendimiento.
6. Confirma que `inputDigest` y `outputDigest` coinciden antes de comparar rendimiento de entradas supuestamente idénticas.

Comparte los archivos JSON y Markdown. El informe omite intencionalmente la URL remota Git, hostname y rutas absolutas del proyecto, herramienta y artefactos. Sí incluye etiqueta pública, hashes de commits, versión del sistema operativo, modelo de CPU, memoria y estadísticas del proyecto; revisa ambos archivos antes de publicarlos.

## 4. Receta de reproducción con TensorFlow

TensorFlow es un proyecto manual útil por ser un monorepo grande y multilenguaje. El benchmark no es específico de TensorFlow y el repositorio no se clona ni se analiza en CI. Los comandos siguientes son una receta de reproducción, no una afirmación de que el benchmark de TensorFlow se haya ejecutado.

El ejemplo fija TensorFlow v2.19.0 en el commit `e36baa302922ea3c7131b302c2996bd2051ee5c4`.

### Bash

~~~bash
git clone --depth 1 --branch v2.19.0 https://github.com/tensorflow/tensorflow.git ../tensorflow-v2.19.0
if [ "$(git -C ../tensorflow-v2.19.0 rev-parse HEAD)" != "e36baa302922ea3c7131b302c2996bd2051ee5c4" ]; then echo "TensorFlow v2.19.0 no resolvió al commit fijado" >&2; exit 1; fi
pnpm benchmark:large-repo ../tensorflow-v2.19.0 --label tensorflow-v2.19.0 --output ../benchmark-results/tensorflow-v2.19.0.json
~~~

### PowerShell

~~~powershell
git clone --depth 1 --branch v2.19.0 https://github.com/tensorflow/tensorflow.git ..\tensorflow-v2.19.0
if ((git -C ..\tensorflow-v2.19.0 rev-parse HEAD).Trim() -ne 'e36baa302922ea3c7131b302c2996bd2051ee5c4') { throw 'TensorFlow v2.19.0 no resolvió al commit fijado' }
pnpm benchmark:large-repo ..\tensorflow-v2.19.0 --label tensorflow-v2.19.0 --output ..\benchmark-results\tensorflow-v2.19.0.json
~~~

Ambas recetas comprueban el commit inmutable antes del benchmark y mantienen los informes fuera del checkout de TensorFlow. Quienes participen pueden compartir ambos archivos; el bloque de entorno hace explícitas las diferencias de hardware y runtime.

## 5. Plan de escala comunitario

1. Mantener el harness determinista reproducible y su contrato de informe validado mediante pruebas.
2. Recopilar al menos tres informes con digests de entrada y salida coincidentes para TensorFlow y otros monorepos comunitarios.
3. Comparar tiempo y memoria únicamente entre ejecuciones en el mismo equipo.
4. Utilizar esa evidencia para seleccionar el siguiente cuello de botella que se optimizará.
5. Mantener los benchmarks de LLM, tokens y costes como una capa futura separada; no inferir rendimiento integral a partir de este harness determinista.

## 6. Estados y códigos de salida

| Código | Significado | Comportamiento del informe |
| ---: | --- | --- |
| `0` | Finalizó con estado `ok` o `degraded` | Se escriben JSON y Markdown. |
| `1` | Falló una etapa determinista, comprobación de integridad o limpieza de artefactos temporales | Se escriben informes parciales cuando la ubicación permite escritura; los fallos de limpieza aparecen en `secondaryErrors` sin reemplazar el error principal. |
| `2` | Uso inválido de la CLI | No se escribe ningún informe. |

`degraded` significa que el flujo determinista terminó, pero registró advertencias o archivos omitidos. Revisa `warnings`, `integrity` y el resumen Markdown antes de utilizar la ejecución en una comparación.