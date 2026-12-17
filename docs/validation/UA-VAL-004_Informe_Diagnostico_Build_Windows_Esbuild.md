---
id: UA-VAL-004
title: Informe de diagnóstico de build en Windows con esbuild
version: 1.0.0
status: validated
owner: Mantenedores de Understand Anything
created: 2026-12-17
updated: 2026-12-17
---

# Informe de diagnóstico de build en Windows con esbuild

**Naturaleza:** registro de una incidencia observada en un entorno Windows y de una validación ejecutada con un binario alternativo de esbuild. El workaround documentado no constituye una corrección permanente del entorno ni del repositorio.

## 1. Incidencia

Durante la validación del plugin, el build del Dashboard falló en la fase de limpieza de un directorio temporal de esbuild. El mensaje observado indicaba acceso denegado al intentar retirar un directorio bajo el directorio temporal de Windows.

La compilación de TypeScript y la transformación inicial de Vite podían completarse; el fallo se producía durante la limpieza del temporal. En una ejecución se transformaron 634 módulos antes del error.

## 2. Diagnóstico observado

Se inspeccionaron las etiquetas de integridad y permisos NTFS con `icacls`. En el checkout y en la ruta del ejecutable nativo de esbuild utilizado originalmente se observó la etiqueta obligatoria de nivel bajo:

```text
Etiqueta obligatoria\Nivel obligatorio bajo:(OI)(CI)(NW)
```

La inspección de `%LOCALAPPDATA%` y `%TEMP%` no mostró una etiqueta obligatoria de nivel bajo explícita en sus salidas. Los permisos ACL examinados concedían acceso, pero esto no descartaba una restricción derivada de los niveles de integridad.

### Hipótesis técnica

La hipótesis investigada es que un proceso esbuild ejecutado con nivel de integridad bajo no puede eliminar determinados temporales situados en un contexto de integridad superior, debido a la regla de no escritura hacia niveles superiores (*no-write-up*).

La evidencia es compatible con esa explicación, pero no demuestra por sí sola la causa raíz definitiva. No se utilizó Process Monitor ni se realizó una modificación recursiva de etiquetas NTFS. Tampoco se alteraron las etiquetas de archivos compartidos o hardlinks.

## 3. Prueba controlada con un binario independiente

Se copió el ejecutable de esbuild a una ubicación independiente bajo `%LOCALAPPDATA%`:

```text
%LOCALAPPDATA%\esbuild-medium-test\esbuild.exe
```

La copia tenía un tamaño de 10.617.344 bytes. La inspección con `icacls` no mostró una etiqueta obligatoria de nivel bajo explícita para la carpeta ni para el ejecutable copiado. Al ejecutar el binario directamente, devolvió la versión `0.25.12`.

Se configuró la variable de entorno `ESBUILD_BINARY_PATH` para que los procesos de build utilizaran esa copia. Con la variable establecida, el build directo del Dashboard completó TypeScript y Vite, transformó 634 módulos y terminó correctamente.

La validación completa posterior del plugin también pasó cuando la variable permaneció establecida en la misma sesión de PowerShell.

### Configuración temporal del workaround

El siguiente ejemplo configura la variable únicamente para la sesión actual de PowerShell:

```powershell
$env:ESBUILD_BINARY_PATH = Join-Path $env:LOCALAPPDATA "esbuild-medium-test\esbuild.exe"
& $env:ESBUILD_BINARY_PATH --version
pnpm --dir marketplace/plugins/understand-anything validate
```

La ruta debe existir y contener una copia compatible del ejecutable de esbuild. El resultado observado en este entorno fue `0.25.12`.

La variable no queda configurada de forma permanente. Una nueva sesión de PowerShell debe establecerla de nuevo antes de ejecutar la validación.

## 4. Resultado de la validación completa

Comando ejecutado:

```powershell
pnpm --dir marketplace/plugins/understand-anything validate
```

Resultado final observado: `VALIDATION_EXIT_CODE=0`.

### Builds

- Core: compilación TypeScript completada.
- Dashboard: compilación TypeScript y build Vite completados; Vite informó 634 módulos transformados y terminó en 14,70 segundos.
- Viewer: build completado.

### Pruebas por paquete

| Paquete | Archivos de prueba | Resultado |
| --- | ---: | --- |
| Core | 51 | 1.097 pasaron; 1 omitida |
| Dashboard | 35 | 311 pasaron |
| Viewer | 1 | 12 pasaron |
| MCP | 3 | 18 pasaron |

La suite Vitest de raíz informó por separado 25 archivos de prueba, 632 pruebas pasadas y 11 omitidas, con una duración de 337,66 segundos. Esta suite es un resultado independiente y no debe sumarse a los recuentos por paquete.

### Advertencias no bloqueantes

- Vite informó que el chunk `elk` superaba el umbral orientativo de 500 kB.
- Algunas pruebas generaron advertencias de finales de línea CRLF en archivos fixture.
- Ninguna de estas advertencias impidió que el comando terminara con código cero.

## 5. Alcance y limitaciones

La prueba permite afirmar que:

1. El binario independiente de esbuild versión `0.25.12` pudo ejecutarse.
2. Con `ESBUILD_BINARY_PATH` apuntando a esa copia, el build directo del Dashboard terminó correctamente.
3. Con la variable establecida en la sesión de PowerShell, la validación completa del plugin terminó con código cero.
4. El resultado incluye builds y suites de pruebas de Core, Dashboard, Viewer, MCP y la suite de raíz.

La prueba no permite afirmar que:

- la causa raíz de la denegación de acceso haya quedado demostrada de forma concluyente;
- todas las rutas de esbuild o sus hardlinks compartidos tengan el mismo nivel de integridad;
- la copia independiente sea una solución portable o permanente;
- se haya corregido la configuración de seguridad de Windows;
- el problema no vuelva a aparecer en otra sesión, checkout o equipo.

## 6. Estado y siguientes pasos

**Estado:** workaround validado en el entorno observado; causa raíz definitiva y corrección duradera pendientes.

Antes de proponer una corrección permanente:

1. Identificar cómo el entorno de ejecución aplica o conserva las etiquetas de integridad en el checkout, los temporales y los binarios nativos.
2. Determinar si los ejecutables de esbuild inspeccionados son hardlinks compartidos entre el plugin, el repositorio raíz y el store de pnpm.
3. Reproducir el comportamiento con una prueba controlada que permita atribuir la denegación a la etiqueta de integridad y no solo a su correlación.
4. Evaluar una solución que no requiera modificar recursivamente etiquetas NTFS ni alterar archivos compartidos.
5. Repetir la validación completa después de cualquier cambio permanente.

Hasta completar esas comprobaciones, el workaround debe aplicarse explícitamente por sesión y no debe convertirse en una configuración versionada del proyecto.
