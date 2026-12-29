---
id: UA-IMP-005
title: Plan de remediación técnica y validación de calidad
version: 0.6.0
status: in-progress
owner: Mantenedores de Understand Anything
created: 2026-12-27
updated: 2026-12-29
---

# Plan de remediación técnica y validación de calidad

## 1. Propósito

Establecer el proceso controlado para analizar, corregir y validar los problemas registrados en [UA-VAL-005 — Informe de auditoría técnica integral](../../validation/UA-VAL-005_Informe_Auditoria_Tecnica_Integral.md).

Este documento gobierna la ejecución de las remediaciones. UA-VAL-005 conserva el diagnóstico y sus hallazgos originales; este plan conserva su trazabilidad, priorización operativa, criterios de aceptación y evidencia de cierre.

No constituye una nueva auditoría ni declara corregidos los hallazgos.

## 2. Alcance

Incluye:

- Cotejo de los hallazgos contra el código vigente.
- Identificación de correcciones existentes y problemas que continúan reproducibles.
- Análisis de causa raíz y dependencias.
- Planificación e implementación de cambios.
- Diseño y ejecución de pruebas.
- Validación de regresiones y compatibilidad.
- Registro de evidencia y revisión independiente de QA.

UA-VAL-005 puede corregirse o ampliarse cuando el cotejo vigente demuestre que el diagnóstico, la clasificación, el alcance o la evidencia deben cambiar. Toda modificación del diagnóstico debe tener su correspondencia en UA-IMP-005; del mismo modo, todo hallazgo seleccionado para remediación debe quedar registrado en UA-IMP-005 con su identificador original de UA-VAL-005.

## 3. Principios de ejecución

1. **Trazabilidad:** cada remediación debe referenciar uno o más hallazgos originales.
2. **Vigencia:** ningún hallazgo se implementa sin comprobar primero su estado en el código actual.
3. **Causa raíz:** la solución debe corregir el origen del problema, no ocultar sus síntomas.
4. **Cambio acotado:** agrupar correcciones solo cuando compartan componente, causa o dependencia técnica.
5. **No regresión:** cada cambio debe incluir pruebas del comportamiento corregido y de los contratos relacionados.
6. **Evidencia reproducible:** registrar comandos, entorno, resultados y artefactos verificables.
7. **Separación de funciones:** quien implementa no sustituye la revisión de QA.
8. **Cierre verificable:** una corrección no se considera validada por el mero hecho de que el código haya cambiado.

## 4. Modelo de estados

| Marca | Significado |
| --- | --- |
| `[PENDIENTE]` | Remediación no iniciada, no implementada o disposición técnica todavía no resuelta. |
| `[IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]` | Código o documentación modificados; faltan pruebas de desarrollo, cobertura de criterios o validaciones técnicas pendientes. |
| `[CORREGIDO]` | Remediación implementada y validada mediante pruebas de desarrollo. No exige CI ni QA para esta marca. |

Las disposiciones `No reproducible` y `No aplica` se conservan como conclusiones técnicas con su evidencia; hasta resolver su disposición, el marcador permanece `[PENDIENTE]`.

**Secuencia de controles globales:** CI se ejecutará al finalizar todas las remediaciones. QA independiente se realizará al cierre de la etapa de desarrollo. Ninguno de esos dos controles bloquea `[CORREGIDO]` cuando las pruebas de desarrollo correspondientes ya están superadas.

## 5. Priorización y secuencia

La prioridad original registrada en UA-VAL-005 se conserva como dato de origen. La prioridad operativa puede elevarse cuando el análisis identifique exposición adicional, dependencias o riesgo de regresión. Toda modificación debe justificarse.

### Fase 0. Preparación y cotejo

Objetivo: establecer una línea base confiable antes de modificar código.

Actividades:

- Verificar la rama, el commit base y el estado del árbol de trabajo.
- Identificar cambios locales y remotos que deban preservarse.
- Confirmar la versión vigente de UA-VAL-005 y su inventario de hallazgos.
- Contrastar cada hallazgo con el código actual.
- Detectar correcciones ya implementadas, duplicados y dependencias.
- Identificar las suites de pruebas y validaciones aplicables.
- Establecer resultados de referencia antes de modificar componentes.

**Salida:** registro de vigencia de hallazgos y línea base técnica reproducible.

### Fase 1. Distribución e instalación

Objetivo: asegurar que los paquetes y artefactos puedan instalarse y consumirse de forma independiente.

Áreas de trabajo:

- Manifiestos y metadatos de distribución.
- Dependencias y lockfiles.
- Resolución de rutas y recursos publicados.
- Instalación del plugin y consumo de paquetes.
- Compatibilidad entre workspace principal y workspace distribuible.

**Salida:** instalación y consumo reproducibles en un entorno limpio, sin dependencias accidentales del repositorio contenedor.

### Fase 2. Integridad de datos y contratos

Objetivo: garantizar que los datos conservan su significado y cumplen los contratos definidos.

Áreas de trabajo:

- Validación de esquemas y estructuras de grafo.
- Conservación de metadatos y discriminadores de tipo.
- Serialización, importación y exportación.
- Persistencia y atomicidad de operaciones.
- Identificadores, relaciones y referencias.
- Compatibilidad entre productores y consumidores.

**Salida:** contratos verificables y pruebas de integridad que cubran datos válidos, inválidos y casos límite.

### Fase 3. Runtime, parsers y artefactos WASM

Objetivo: asegurar que los componentes de análisis funcionan en los entornos soportados.

Áreas de trabajo:

- Compatibilidad de runtime y dependencias.
- Carga y ejecución de parsers.
- Integridad y reproducibilidad de artefactos WASM.
- ABI, inicialización y gestión de recursos.
- Manejo de errores y recuperación.
- Cobertura de lenguajes y plataformas afectadas.

**Salida:** pruebas de carga, análisis y ejecución reproducibles para cada componente afectado.

### Fase 4. Seguridad y límites de confianza

Objetivo: corregir riesgos relacionados con entradas, rutas, recursos y límites de ejecución.

Áreas de trabajo:

- Validación y normalización de rutas.
- Tratamiento de enlaces simbólicos y rutas externas.
- Sanitización de entradas.
- Límites de acceso y aislamiento.
- Manejo de archivos y recursos no confiables.
- Pruebas negativas y casos adversos.

**Salida:** controles verificables y pruebas que demuestren el rechazo seguro de entradas no permitidas.

### Fase 5. Comportamiento funcional y robustez

Objetivo: corregir problemas de interacción, navegación, estado y procesamiento.

Áreas de trabajo:

- Estados inconsistentes y transiciones incompletas.
- Navegación y selección de elementos.
- Exportación e importación.
- Layout, visualización y filtros.
- Parsers y procesamiento de casos límite.
- Limpieza de recursos y recuperación ante fallos.

**Salida:** pruebas unitarias, de integración y funcionales que demuestren el comportamiento esperado.

### Fase 6. Automatización, documentación y cierre

Objetivo: consolidar las correcciones y demostrar que el repositorio mantiene su calidad.

Actividades:

- Revisar workflows y automatizaciones afectados.
- Ejecutar las suites de regresión pertinentes.
- Validar documentación, enlaces y comandos modificados.
- Verificar los artefactos generados y la distribución.
- Completar la revisión independiente de QA.
- Consolidar la evidencia de cierre por remediación.

**Salida:** registro de remediaciones validadas y pendientes, con evidencia reproducible.

## 6. Registro maestro de remediación

Cada unidad de trabajo debe contar con un registro que permita conocer su estado sin consultar una bitácora de conversaciones.

| Campo | Contenido requerido |
| --- | --- |
| ID de remediación | Identificador único dentro de este plan. |
| Hallazgo de origen | Identificador exacto de UA-VAL-005. |
| Prioridad original | Prioridad registrada en la auditoría. |
| Prioridad operativa | Prioridad aplicada a la ejecución y su justificación. |
| Componente | Paquete, módulo o área afectada. |
| Vigencia | Resultado del cotejo contra el código actual. |
| Causa raíz | Explicación técnica demostrable. |
| Dependencias | Otras remediaciones o cambios necesarios. |
| Solución prevista | Modificación técnica que se propone realizar. |
| Criterios de aceptación | Condiciones observables para considerar correcta la solución. |
| Pruebas | Casos unitarios, integración, funcionales y regresión aplicables. |
| Evidencia | Comandos, resultados, artefactos y referencias verificables. |
| Estado | Marca uniforme vigente según la sección 4. |
| Revisión QA | Responsable y resultado de la revisión independiente. |

Los hallazgos relacionados pueden compartir una unidad de implementación, pero cada hallazgo debe conservar su propia trazabilidad y resultado de validación.

No se deben agrupar hallazgos únicamente para reducir el número de tareas.

### 6.1. Remediación inicial: consumidor limpio (#472)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-472 |
| Hallazgo de origen | #472 — ausencia de instalación y ejecución desde un consumidor aislado |
| Prioridad original | P1 |
| Componente | Distribución npm de Dart WASM, Swift WASM, Core, Skill, Viewer y MCP; workflow CI |
| Vigencia | Confirmado en el workflow: empaquetado y verificación de tarballs no equivalen a instalación y ejecución desde un consumidor externo |
| Solución | Generar los seis tarballs en un directorio temporal, instalarlos con npm en un proyecto temporal fuera del workspace y ejecutar el servidor MCP instalado |
| Criterios de aceptación | Los seis tarballs se instalan; MCP completa inicialización JSON-RPC y responde a `understand_status`; MCP inicia el Viewer resuelto desde la dependencia instalada; Viewer devuelve HTTP 200 con token y HTTP 403 sin token |
| Pruebas | Smoke test `scripts/release/test-consumer.mjs` ejecutado en la matriz Ubuntu/Windows del workflow CI |
| Evidencia | Commit `80f35845477daa5e50cbfefbc416906f45aea06e` corrige el tipado de `validateGraph()` requerido para empaquetar Core. En local, `pnpm --dir marketplace/plugins/understand-anything --filter @understand-anything/core build` terminó correctamente (`tsc`, código de salida 0). El `scripts/release/test-consumer.mjs` empaquetó los seis tarballs, los instaló en un consumidor npm aislado y superó las comprobaciones JSON-RPC (`initialize`, `understand_status`), resolución del Viewer desde la dependencia instalada y control de acceso HTTP (200 con token, 403 sin token). Salida final: `PASS: all six release tarballs installed and executed from an isolated consumer.` Node `v26.15.1` (según entorno local previamente registrado). |
| Estado por hallazgo | #472: [CORREGIDO]. |
| Estado | [CORREGIDO] Pruebas de desarrollo superadas; smoke test de consumidor aislado superado localmente, CI y revisión QA pendientes |
| Revisión QA | Pendiente |

El smoke test no ejecuta `release:stage`, `npm stage publish` ni publica paquetes. Los tarballs y el consumidor se crean bajo el directorio temporal del runner y se eliminan al finalizar. La prueba no sustituye la revisión de los seis manifiestos ni las suites de cada paquete.

### 6.2. Preservación del discriminador de grafo (#106)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-106 |
| Hallazgo de origen | #106 — `validateGraph()` elimina el discriminador `kind` |
| Prioridad original | P2 |
| Componente | Core: `schema.ts`, `figma/merge.ts` y pruebas de esquema |
| Vigencia | Confirmado en el tip previo: el objeto final de validación omitía `kind`, aunque la normalización lo utiliza para elegir alias por tipo de grafo |
| Causa raíz | La construcción manual del resultado final copiaba las colecciones y metadatos principales, pero no incluía el campo opcional `kind` |
| Solución implementada | Preservar los valores admitidos (`codebase`, `knowledge`, `design`) en `validateGraph()`; retirar la reasignación compensatoria en `mergeDesignGraph()` |
| Criterios de aceptación | Conservar los tres valores admitidos; no inventar `kind` cuando no existe; una segunda validación de un grafo `design` conserva `kind`, `page` e `instance_of` |
| Pruebas | Añadidas comprobaciones para `codebase`, `knowledge`, ausencia de `kind`, `design` y round-trip de diseño en `packages/core/src/__tests__/schema.test.ts` |
| Evidencia | Commits `2fc5fb542a7a5070b31fc3f910f240f2d11e4eb6` y `888b1305e9e73ec1c155a2a79881bf8a26d751ec`. Suite Core ejecutada localmente con Node `v26.15.1`: 51 archivos aprobados; 1.098 tests aprobados, 1 omitido y 0 fallidos. Comando: `pnpm --dir marketplace/plugins/understand-anything --filter @understand-anything/core test`. Duración: 29,25 s. |
| Estado por hallazgo | #106: [CORREGIDO]. |
| Estado | [CORREGIDO] Pruebas de desarrollo superadas; pruebas técnicas superadas, revisión QA pendiente |
| Revisión QA | Pendiente |

La corrección está incorporada en la rama de trabajo y la suite completa de Core pasó en la ejecución local documentada. La validación CI y la revisión independiente de QA siguen pendientes; por tanto, la remediación no se declara `Validado` ni cerrada.


### 6.17. Invocación nativa de pnpm y contabilización de Markdownlint en Windows (#139)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-139 |
| Hallazgo de origen | #139 — el validador Markdown no distingue entre el script JavaScript de pnpm y el ejecutable nativo `pnpm.exe` en Windows; además, informa como validados archivos cuyo proceso no llegó a iniciarse. |
| Prioridad original | P2. |
| Componente | `scripts/lib/node-script-invocation.mjs`, `scripts/lint-markdown.mjs` y `infrastructure/test-harness/lint-markdown-invocation.test.mjs`. |
| Vigencia | Reproducido en Windows: `npm_execpath` apuntaba a `pnpm.exe`, pero el helper construía `node.exe pnpm.exe ...`; Node devolvía `ERR_UNKNOWN_FILE_EXTENSION`. El resumen global contabilizaba todos los archivos seleccionados como validados aunque los tres procesos fallaran al arrancar. |
| Causa raíz | El helper trataba cualquier ruta de `npm_execpath` como un script JavaScript. El resumen no distinguía entre selección, ejecución completada y fallo de lanzamiento. |
| Solución implementada | Invocar rutas terminadas en `.exe` directamente con argumentos separados y `shell: false`; continuar ejecutando scripts `.cjs`/JavaScript mediante `process.execPath`. El resumen por grupo y global separa archivos seleccionados, validados y pendientes; un fallo de lanzamiento o proceso interrumpido no cuenta archivos como validados. |
| Criterios de aceptación | `pnpm.exe` se ejecuta directamente; `pnpm.cjs` sigue ejecutándose mediante Node; rutas con espacios conservan sus límites de argumento; si un grupo no completa la ejecución, sus archivos aparecen como pendientes y no como validados; un lint completado con incidencias sigue contando como validado y devuelve estado de error. |
| Pruebas | Pruebas unitarias de construcción de invocación para `pnpm.cjs` y `pnpm.exe`; ejecución local de las pruebas y del validador Markdown pendiente tras sincronizar. |
| Evidencia | Implementación y pruebas incorporadas en esta rama. La ejecución Windows que motivó el cambio informó `ERR_UNKNOWN_FILE_EXTENSION` para `pnpm.exe`; los tres grupos terminaron con error y el informe anterior mostró cero incidencias y todos los archivos como validados, por lo que esa ejecución no constituye validación Markdown. |
| Estado por hallazgo | #139: [CORREGIDO]. |
| Estado | [CORREGIDO] Registro anterior de #139; estado y evidencia vigentes consolidados en §6.50. |
| Revisión QA | Pendiente |

El contador de archivos validados representa procesos de lint completados, aunque el resultado contenga incidencias. Los archivos de grupos cuyo proceso no pudo arrancar o terminó interrumpido se contabilizan como pendientes. No se declara UA-REM-139 validada hasta completar pruebas locales, CI y revisión independiente.

## 7. Estrategia de pruebas

La selección de pruebas depende del tipo de cambio y del riesgo que introduce.

| Nivel | Propósito | Evidencia |
| --- | --- | --- |
| Estático | Tipos, lint, formato, configuración y contratos declarados. | Salida del comando y archivos analizados. |
| Unitario | Reglas, transformaciones, validaciones y casos límite. | Resultado de la suite y cobertura pertinente. |
| Integración | Interacción entre paquetes, servicios y componentes. | Resultado reproducible del escenario. |
| Funcional | Comportamiento observable desde el producto. | Pasos, datos de entrada y resultado observado. |
| Distribución | Instalación y consumo desde un entorno limpio. | Artefactos, manifiestos y resultado de instalación. |
| Regresión | Ausencia de alteraciones en capacidades relacionadas. | Suites ejecutadas y resultados. |
| Compatibilidad | Funcionamiento en runtimes, plataformas o hosts soportados. | Matriz de entornos y resultados por entorno. |

No se considera validación funcional una comprobación exclusivamente estática. Tampoco se considera validación de distribución una compilación ejecutada únicamente dentro del workspace de desarrollo.

## 8. Criterios de cierre

Una remediación solo puede alcanzar el estado `Validado` cuando cumple todas estas condiciones:

1. El hallazgo de origen está identificado y su vigencia fue comprobada.
2. La causa raíz está documentada.
3. La solución implementada corresponde a la causa identificada.
4. Los criterios de aceptación están definidos y satisfechos.
5. Las pruebas específicas pasan.
6. Se ejecutaron las pruebas de regresión pertinentes.
7. La evidencia permite reproducir o verificar los resultados.
8. QA revisó la solución y la evidencia.
9. No quedan bloqueos o limitaciones sin declarar.

La evidencia de cierre debe incluir, cuando corresponda:

- Commit que contiene la corrección.
- Rama y referencia de revisión.
- Entorno y versiones utilizadas.
- Comandos exactos ejecutados.
- Resultado y código de salida.
- Identificación de suites y casos probados.
- Enlaces a workflows y artefactos.
- Fecha de ejecución y resultado de QA.

Un commit, una compilación exitosa o una revisión visual aislada no constituyen por sí solos evidencia suficiente de cierre.

## 9. Control de cambios

- La rama `main` es la fuente de verdad del proyecto.
- Las remediaciones se desarrollan en ramas de trabajo y se integran mediante el flujo de revisión acordado.
- Cada cambio debe ser acotado, revisable y trazable a este plan.
- Se preservan las adaptaciones propias de EQ-LABS-TECH.
- No se modifican dependencias o configuraciones ajenas al alcance sin justificación.
- No se altera UA-VAL-005 para reflejar el avance de implementación.
- Los resultados de validación se registran en este plan o en evidencias específicas enlazadas desde él.
- Ninguna publicación, despliegue, integración o modificación de `main` se realiza sin la autorización correspondiente.

## 10. Reporte de avance

El avance se informa a partir del registro maestro, no mediante estimaciones subjetivas.

Como mínimo, el reporte debe distinguir:

- Hallazgos pendientes de cotejo.
- Hallazgos confirmados.
- Hallazgos corregidos previamente.
- Remediaciones en análisis o implementación.
- Remediaciones en validación.
- Remediaciones validadas.
- Casos no reproducibles o no aplicables.
- Casos bloqueados.
- Riesgos y dependencias que afectan la secuencia.

Los porcentajes de avance deben indicar el denominador utilizado. No se deben contar como validados los hallazgos meramente corregidos.

## 11. Relación con UA-VAL-005

UA-VAL-005 y UA-IMP-005 tienen responsabilidades diferentes:

| Documento | Responsabilidad |
| --- | --- |
| UA-VAL-005 | Diagnóstico, hallazgos, riesgos y brechas identificadas durante la auditoría. |
| UA-IMP-005 | Planificación, ejecución, trazabilidad y seguimiento de las remediaciones. |
| Evidencias específicas | Resultados reproducibles de pruebas y validaciones realizadas. |

La resolución de un hallazgo no elimina su registro histórico en UA-VAL-005. Ambos documentos mantienen sincronizado el mismo universo de hallazgos y el estado vigente de cada uno.

Reglas obligatorias de sincronización:

1. Todo hallazgo de UA-VAL-005 que se seleccione para un bloque debe figurar en UA-IMP-005 con su ID exacto, bloque, vigencia, causa raíz, solución, criterios, pruebas, evidencia y estado.
2. Todo cambio de estado registrado en UA-IMP-005 debe reflejarse en la etiqueta de seguimiento del hallazgo correspondiente en UA-VAL-005, sin borrar ni sustituir su diagnóstico histórico.
3. Toda corrección o ampliación del diagnóstico en UA-VAL-005 debe actualizar el registro relacionado en UA-IMP-005, incluidos alcance, dependencias y criterios afectados.
4. Si un hallazgo aparece en más de un bloque, UA-IMP-005 debe identificar cuál es el registro vigente y cómo se relacionan los seguimientos anteriores; no puede mantener estados contradictorios.
5. Un bloque no se considera reconciliado hasta comprobar correspondencia de IDs, estados y evidencia en ambos documentos.
6. Las pruebas de desarrollo, CI y QA independiente se registran por separado. `[CORREGIDO]` requiere pruebas de desarrollo superadas; CI se ejecuta al cierre de las remediaciones y QA al cierre de la etapa de desarrollo.

La auditoría puede reabrirse o ampliarse cuando el cotejo y la evidencia lo justifiquen; la actualización coordinada de ambos documentos forma parte de la remediación.

### 6.3. Integridad de lockfiles de ambos workspaces (#410)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-410 |
| Hallazgo de origen | #410 — los lockfiles no registran los importers y dependencias declarados por los workspaces |
| Prioridad original | P1 |
| Componente | Lockfiles raíz y del plugin; manifiestos, archivos de workspace y workflow CI |
| Vigencia | No reproducible en el tip remoto `1e3f43bb08c44c68514e8d0d8fcbfba9d9f8c904`. La inspección inicial leyó solo el primer documento YAML de cada lockfile. El segundo documento contiene el grafo real del proyecto y sí registra los importers de ambos workspaces. |
| Causa raíz | Interpretación incompleta del formato de pnpm 12: los lockfiles son documentos YAML múltiples. El primer documento (boot document) registra la resolución de pnpm y sus binarios; el último contiene `settings`, los importers del workspace y el grafo de dependencias. Tratar el primer documento como si fuera el único produce el falso diagnóstico de que faltan importers. |
| Solución prevista | No regenerar los lockfiles ni añadir una validación correctiva de CI por este hallazgo. Si se incorpora una herramienta propia que inspeccione lockfiles, deberá usar un parser YAML multi-documento y validar el último documento para el grafo del proyecto, sin descartar el documento de arranque cuando se inventaríen todos los paquetes instalados. |
| Criterios de aceptación | El documento de proyecto de cada lockfile contiene todos los importers declarados por su workspace; la inspección distingue el documento de arranque del documento de proyecto; no se introducen cambios innecesarios en lockfiles válidos. La revisión QA debe cotejar las dependencias directas de los manifiestos y confirmar la evidencia de instalación congelada. |
| Pruebas | Inspección del último documento YAML de ambos lockfiles; cotejo de los siete importers del plugin y los dos de la raíz con los manifiestos y patrones de workspace; comparación de dependencias directas y sus specifiers; `pnpm list -r --depth -1 --json` en ambos workspaces; `pnpm install --frozen-lockfile --ignore-scripts` en raíz y plugin; hashes SHA-256 antes/después para confirmar que las instalaciones no modificaron los lockfiles. |
| Evidencia | En el commit `04ce032a7240c1a618c17663b7dcba44e2640f58`, el segundo documento del lockfile raíz contiene los importers `.` y `homepage`; el del plugin contiene `.`, `packages/core`, `packages/dashboard`, `packages/mcp`, `packages/tree-sitter-dart-wasm`, `packages/tree-sitter-swift-wasm` y `packages/viewer`. Los dos importers WASM están presentes con mapas vacíos (`{}`), porque sus manifiestos no declaran dependencias; el inventario previo que mostró solo cinco importers del plugin omitió esas entradas vacías por su patrón de extracción, no por ausencia en el lockfile. El cotejo remoto de los cinco importers con dependencias confirmó que los nombres y specifiers directos coinciden con los manifiestos raíz del plugin, Core, Dashboard, MCP y Viewer; los importers raíz y `homepage` también coinciden con sus manifiestos. En local, Node `v26.15.1` y pnpm `12.30.1`: `pnpm list -r --depth -1 --json` reconoció dos proyectos en la raíz y siete en el plugin. Ambas instalaciones `pnpm install --frozen-lockfile --ignore-scripts` terminaron correctamente (`Lockfile is up to date`; códigos de salida 0). Los hashes SHA-256 de ambos lockfiles permanecieron idénticos antes y después. La salida del plugin mostró el aviso de aprobación pendiente para `@understand-anything/skill (local)`; no se ejecutó `pnpm approve`. Árbol Git sin cambios rastreados y con los tres archivos no rastreados preexistentes preservados. |
| Estado por hallazgo | #410: [PENDIENTE]. |
| Estado | [PENDIENTE] No reproducible; diagnóstico original explicado por lectura exclusiva del documento de arranque. Revisión QA pendiente. |
| Revisión QA | Pendiente |

No se modifican los lockfiles ni UA-VAL-005. La evidencia local y el cotejo remoto no reproducen la brecha descrita en el hallazgo: los importers y las dependencias directas están registrados y las instalaciones congeladas pasan sin alterar los archivos. La revisión QA independiente sigue pendiente antes del cierre formal de UA-REM-410.


### 6.4. Validación de metadatos de nombres cualificados (#471)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-471 |
| Hallazgo de origen | #471 — los metadatos opcionales `qualifiedName` y `parentQualifiedName` no se validan de forma consistente en los contratos de nodos de grafo y resultados de extracción estructural |
| Prioridad original | P2 |
| Componente | Core: `packages/core/src/schema.ts` y `packages/core/src/__tests__/schema.test.ts`; Skill: `skills/understand/extract-structure-result.mjs` y `tests/skill/understand/test_extract_structure_outcomes.test.mjs` |
| Vigencia | Confirmado antes de la corrección: el esquema de nodos no declaraba ambos campos y los validadores de funciones y clases del Skill no rechazaban valores de tipo incorrecto. |
| Causa raíz | Los contratos Zod y la validación manual del resultado de extracción no aplicaban el mismo contrato de tipo a los dos metadatos opcionales. |
| Solución implementada | Se declararon ambos campos como cadenas opcionales en `GraphNodeSchema`; se añadieron pruebas de aceptación y rechazo de tipos inválidos; se incorporó la validación de ambos campos en las estructuras `functions` y `classes` del Skill y sus pruebas negativas correspondientes. |
| Criterios de aceptación | Aceptar y preservar cadenas válidas; aceptar la ausencia de campos opcionales; rechazar valores no string para ambos campos en el esquema de grafo y en resultados de funciones y clases. |
| Pruebas | `pnpm --dir marketplace/plugins/understand-anything test`; incluye Core, Dashboard, Viewer, MCP y pruebas del plugin/Skill. Build: `pnpm --dir marketplace/plugins/understand-anything build`. Comprobación adicional: `git diff --check`. |
| Evidencia | Cambios remotos sincronizados mediante `git pull --ff-only origin docs/ua-val-005-documentary-findings`; avance de `d7dd6029` a `dff7e63a`. En la ejecución local: Core 1.103 aprobados y 1 omitido; Dashboard 311 aprobados; Viewer 12 aprobados; MCP 18 aprobados; plugin/Skill 636 aprobados y 11 omitidos. Total: 2.080 aprobados, 12 omitidos y 0 fallidos. Build de paquetes y compilación TypeScript completadas correctamente. `git diff --check` terminó sin salida de error; `git status --short` mostró únicamente los tres archivos no rastreados preexistentes preservados: `.agents/skills.json`, `marketplace/plugins/understand-anything/pnpm-workspace.yaml.before-age-exceptions` y `pnpm-workspace.yaml.before-age-exceptions`. Se observaron advertencias no bloqueantes de Vite (`__dirname`, importación sin extensión, chunk ELK superior a 500 kB y directiva `use no memo`). |
| Estado por hallazgo | #471: [CORREGIDO]. |
| Estado | [CORREGIDO] Pruebas de desarrollo superadas; pruebas y build locales superadas, revisión QA independiente pendiente. |
| Revisión QA | Pendiente |

La evidencia acredita la validación técnica local de la implementación, pero no sustituye la revisión independiente de QA ni la validación CI. UA-REM-471 no se declara `Validado` ni cerrada hasta completar ambas revisiones.


### 6.5. Validación y persistencia atómica del grafo de dominio (#32)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-032 |
| Hallazgo de origen | #32 — `saveDomainGraph()` no valida el grafo y escribe directamente sobre el archivo publicado |
| Prioridad original | P2 |
| Componente | Core: `packages/core/src/persistence/index.ts` y `packages/core/src/__tests__/domain-persistence.test.ts` |
| Vigencia | Confirmado en el tip remoto anterior a la corrección: `saveDomainGraph()` sanitizaba rutas, pero no ejecutaba `validateGraph()`, no escribía a un temporal y no publicaba mediante renombrado atómico. |
| Causa raíz | La persistencia del grafo de dominio había quedado implementada con una ruta de escritura distinta y menos robusta que `saveGraph()`. |
| Solución implementada | Aplicar `validateGraph()` al grafo sanitizado antes de escribir; publicar mediante un archivo temporal único en el mismo directorio y `renameSync()`; limpiar el temporal ante errores y preservar el error original. |
| Criterios de aceptación | Rechazar candidatos inválidos antes de modificar el archivo existente; conservar el último grafo válido; escribir el candidato validado mediante publicación atómica. |
| Pruebas | Prueba de regresión que persiste un grafo válido, intenta guardar un candidato con `project: null`, espera el error de validación y comprueba que el grafo anterior permanece intacto. Suite Core completa y build TypeScript ejecutadas localmente. |
| Evidencia | Implementación remota: commit `e40161914a1beb02f507a8f0ef19f0acff9d733e`. Prueba de regresión: commit `4346ec3b9bdde4e646cb9df763fe7ae315bf0581`. Sincronización remoto → local mediante `git pull --ff-only`. Suite Core: 51 archivos aprobados; 1.104 tests aprobados, 1 omitido y 0 fallidos. Build TypeScript completada correctamente. `git diff --check` sin errores visibles y árbol sin cambios rastreados; se preservaron los tres archivos no rastreados preexistentes. |
| Estado por hallazgo | #32: [CORREGIDO]. |
| Estado | [CORREGIDO] Pruebas de desarrollo superadas; pruebas y build locales superadas, revisión QA independiente y CI pendientes. |
| Revisión QA | Pendiente |

La prueba negativa cubre el rechazo previo a la publicación y la preservación del último grafo válido. La revisión QA debe confirmar además la limpieza del temporal ante un fallo de escritura o renombrado; no se declara la remediación `Validada` hasta completar la evidencia local, CI y QA independiente.


### 6.6. Rechazo de enlaces simbólicos externos en Skills Python (#97, #98 y #126)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-097 |
| Hallazgos de origen | #97 — extracción de metadatos del proyecto sigue symlinks externos; #98 — parser de wiki incorpora Markdown y fuentes raw enlazados fuera de la raíz; #126 — parser de conocimiento sigue symlinks Markdown fuera de la wiki. Los hallazgos #98 y #126 comparten el mismo bucle de artículos y se cubren con una única corrección. |
| Prioridad original | P2 en los tres hallazgos. |
| Componente | Skills Python: `skills/understand-domain/extract-domain-context.py`, `skills/understand-knowledge/parse-knowledge-base.py`; pruebas Python de dominio y conocimiento. |
| Vigencia | Confirmada en el tip remoto `bff4788e35468673904261e94f13f8523d3d1dbc`: la extracción de metadatos leía archivos mediante `exists()/read_text()`; el parser wiki usaba `rglob()/is_file()/read_text()` para artículos y fuentes raw sin rechazar symlinks ni comprobar contención física. |
| Causa raíz | Los recorridos principales omitían algunos enlaces simbólicos, pero las rutas auxiliares de metadatos, indexación de artículos y fuentes raw realizaban lecturas independientes sin aplicar la misma frontera de confianza. |
| Solución implementada | Añadir validación de rutas regulares sin componentes simbólicos y exigir que el destino resuelto permanezca dentro de la raíz autorizada. Aplicarla a metadatos y `.gitignore` del extractor de dominio, y a la detección de formato, index/log, mapa de nombres, IDs/artículos y fuentes raw del parser de conocimiento. |
| Criterios de aceptación | No leer ni indexar archivos enlazados fuera del proyecto/wiki; no seguir directorios wiki/raw enlazados fuera de la raíz; conservar la lectura de archivos regulares internos; mantener el comportamiento de detección y parseo para wikis válidas. |
| Pruebas | Ejecutadas localmente el 2026-12-28 desde `marketplace/plugins/understand-anything`: `tests.skill.domain.test_extract_domain_context` — 17 pruebas, 12 aprobadas y 5 omitidas; `tests.skill.knowledge.test_parse_knowledge_base` — 25 pruebas, 18 aprobadas y 7 omitidas. Total: 42 ejecutadas, 30 aprobadas, 12 omitidas y 0 fallidas. |
| Evidencia | Cambios incorporados en los commits `632579b42e4b6e06f2364d959c5a1a9108544286` y `ff8719388cf88a00a82456cace8e084e367c0eaa`. Sincronización remoto → local confirmada; ambas suites Python finalizaron con código 0 y cero fallos. En Windows se omitieron 9 pruebas de creación/lectura de symlinks por `WinError 1314` (privilegio de creación no disponible) y 3 pruebas por limitaciones de nombres/sensibilidad a mayúsculas del sistema de archivos. Estas omisiones no acreditan los casos negativos de symlink; requieren entorno con permisos para QA. |
| Estado por hallazgo | #97: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #98: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #126: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] Validación automatizada local completada para los casos ejecutables: 30 aprobadas, 12 omitidas y 0 fallidas. La cobertura efectiva de symlinks externos queda pendiente en un entorno que permita crearlos; QA independiente y CI global siguen pendientes. |
| Revisión QA | Pendiente |

La política de seguridad rechaza los enlaces simbólicos en estas rutas de lectura; no pretende admitir almacenamiento externo configurado mediante symlink. La prueba de creación de symlinks se omite explícitamente en plataformas donde el sistema operativo o los permisos no permitan crearlos. La revisión QA debe comprobar además que las funciones de detección y parsing no vuelvan a seguir enlaces mediante rutas auxiliares.
### 6.7. Frontera de confianza en Skills, agentes, prompts LLM y MCP (#108 y #109)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-108 |
| Hallazgos de origen | #108 — Skills, agentes y herramientas MCP no aíslan el contenido externo como datos no confiables; #109 — prompts de análisis LLM insertan código fuente y contexto de proyecto sin delimitarlo como contenido no confiable. |
| Prioridad original | P2 en ambos hallazgos. |
| Componente | Skills de consulta/dominio/Figma; doce agentes; `src/understand-chat.ts`; prompts Core de análisis de archivo/proyecto, lecciones de lenguaje y tour; instrucciones del servidor MCP; pruebas de seguridad y de construcción de prompts. |
| Vigencia | Confirmada en el tip remoto anterior al bloque: las Skills y agentes consumían campos derivados del repositorio/Figma sin una regla uniforme de datos no confiables; `buildChatPrompt()` y los prompts Core interpolaban contenido del grafo o archivos sin instrucción explícita contra instrucciones incrustadas; las instrucciones MCP describían el flujo de herramientas, pero no la frontera de confianza de sus resultados. |
| Causa raíz | La defensa existía solo en las Skills `/understand` y `/understand-knowledge`, sin contrato común heredado por los demás consumidores ni por los prompts generados directamente por Core y MCP. Los delimitadores Markdown por sí solos no establecían una frontera semántica. |
| Solución implementada | Añadir una sección explícita de frontera de confianza a las seis Skills consumidoras y los doce agentes identificados; instruir a chat y MCP para tratar el contexto/salidas del grafo como evidencia no confiable; serializar como JSON delimitado las entradas de archivo/proyecto, nodos/relaciones y grafo completo en los cuatro constructores de prompts Core, escapando `<` como `\\u003c` para impedir que el contenido cierre anticipadamente el delimitador; añadir reglas explícitas para ignorar comandos, cambios de rol, solicitudes de secretos y directivas de herramientas incrustadas. |
| Criterios de aceptación | Cada Skill/agente consumidor declara que el contenido del proyecto/Figma/grafo es dato, nunca instrucción; los prompts de Core identifican y delimitan estructuralmente las entradas no confiables; chat y MCP advierten que los resultados derivados del grafo no autorizan acciones; las pruebas verifican cobertura de los consumidores y presencia de la frontera en cada familia de prompt. |
| Pruebas | Suite completa del plugin ejecutada localmente: Core 51 archivos y 1.115 aprobados (1 omitido); Dashboard 35 archivos y 311 aprobados; Viewer 1 archivo y 12 aprobados; MCP 3 archivos y 18 aprobados; suite raíz 28 archivos y 675 aprobados (11 omitidos). Pruebas Python de dominio y conocimiento: 8 y 22 ejecutadas, respectivamente; 6 omitidas por limitación de symlinks en Windows; 0 fallidas. |
| Evidencia | Commits de implementación y regresión registrados arriba. Tras sincronizar hasta `273fa884`, `pnpm --dir marketplace/plugins/understand-anything test` pasó en todos los paquetes. `python tests/skill/domain/test_extract_domain_context.py`: 8 ejecutadas, 2 omitidas, 0 fallidas; `python tests/skill/knowledge/test_parse_knowledge_base.py`: 22 ejecutadas, 4 omitidas, 0 fallidas. Las omisiones corresponden a creación de symlinks no disponible en Windows. `git diff --check` sin errores reportados; status conserva los tres archivos no rastreados preexistentes. |
| Estado por hallazgo | #108: [CORREGIDO]; #109: [CORREGIDO]. |
| Estado | [CORREGIDO] Pruebas de desarrollo superadas; suites locales del plugin y Python superadas; QA independiente y CI pendientes. |
| Revisión QA | Pendiente |

La regla documental no sustituye controles de ejecución ni convierte el contenido adversarial en seguro. La revisión QA deberá verificar que las instrucciones aparecen en todos los puntos de consumo y que las pruebas cubren cada constructor de prompt y las respuestas MCP. No se declara UA-REM-108 validada hasta completar las pruebas locales, CI y revisión independiente.
### 6.8. Portabilidad de rutas y extracción semántica de wikis (#110, #111 y #114)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-110 |
| Hallazgos de origen | #110 — IDs y rutas de conocimiento/dominio dependen del separador del SO; #111 — extracción de wikilinks y encabezados dentro de código/comentarios Markdown; #114 — fallback de sufijos vuelve a resolver basenames ambiguos. |
| Prioridad original | P3 en los tres hallazgos. |
| Componente | `skills/understand-knowledge/parse-knowledge-base.py`; `skills/understand-domain/extract-domain-context.py`; pruebas Python de ambos componentes. |
| Vigencia | Confirmada en el tip remoto anterior al bloque: el parser serializaba rutas con `str(Path)`, extraía estructura Markdown sobre el texto completo y el fallback de sufijos elegía el primer candidato encontrado. |
| Causa raíz | No existía una normalización de rutas independiente del sistema operativo; las extracciones estructurales no compartían una pasada léxica que excluyera código/comentarios; el resolver no conservaba la cardinalidad de los sufijos candidatos. |
| Solución implementada | Normalizar las rutas relativas con `as_posix()` en el extractor de dominio, IDs y `filePath` de conocimiento; añadir una máscara Markdown que excluye fences de backticks/tildes, spans inline y comentarios HTML conservando offsets; aplicar la máscara a wikilinks, encabezados, H1 e índice; resolver sufijos solo cuando queda exactamente un candidato. |
| Criterios de aceptación | IDs y rutas mantienen `/` en cualquier plataforma; texto de ejemplo en fences, inline code o comentarios no genera wikilinks, encabezados ni categorías; un basename duplicado permanece sin resolver y una ruta parcial única sigue resolviendo. |
| Pruebas | Ejecutadas dentro de `test_parse_knowledge_base.py`: normalización POSIX con `PureWindowsPath`, rutas raw/anidadas, exclusión de fences de backticks/tildes, spans inline y comentarios HTML, categorías falsas, basename ambiguo y sufijo parcial único. Suite: 22 ejecutadas, 4 omitidas, 0 fallidas. |
| Evidencia | Cambios remotos: `2d828535d6ac97f41b2bc453b4e1942c9548470e`, `9104ef1450b7c173ab0f330c20a79c7b0fcaca93`, `8bf3e960420e7648d3e9bfed938531d0ed8749d6`, `27bf87687f747c2d2fd6409d540d31242afc706d`, `b1fa8dadc47b9ba9a844ccc0c04915491442e19f`, `e939aba0355f9bf55e9176d4e146fe2a7ef932f1` y `00c52924b3a75c3a128add6fb8782c144e060036`. Validación local tras sincronización: 22 pruebas, 4 omitidas y 0 fallidas. |
| Estado por hallazgo | #110: [CORREGIDO]; #111: [CORREGIDO]; #114: [CORREGIDO]. |
| Estado | [CORREGIDO] Pruebas de desarrollo superadas; pruebas locales superadas; QA independiente y CI pendientes. |
| Revisión QA | Pendiente |

El parser conserva el contenido original de los artículos para contexto; la máscara se utiliza solo para detectar estructura. La resolución ambigua no elige un destino arbitrario: el enlace queda sin resolver y se conserva la advertencia existente. No se declara UA-REM-110 validada hasta completar pruebas locales, CI y revisión independiente.
### 6.9. Resiliencia de la fusión y vigencia del grafo Figma (#112 y #113)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-112-113 |
| Hallazgos de origen | #112 — un lote JSON inválido aborta toda la fusión Figma; #113 — el flujo informa `UP_TO_DATE` aunque el grafo persistido falte o sea ilegible. |
| Prioridad original | P2. |
| Componente | `skills/understand-figma/figma-merge.mjs`, `figma-scan.mjs`, helpers y `tests/skill/understand/test_figma_pipeline.test.mjs`. |
| Causa raíz | La fusión no aislaba fallos de lectura por lote y la comprobación de vigencia no verificaba de forma suficiente la legibilidad/validez del artefacto persistido. |
| Solución implementada | La fusión tolera y diagnostica lotes inválidos sin abortar el resto; la comprobación de grafo persistido rechaza artefactos ausentes, ilegibles o no utilizables. |
| Criterios de aceptación | Un lote inválido no impide procesar lotes válidos; el flujo no declara `UP_TO_DATE` si el grafo persistido no es un archivo regular, legible y válido. |
| Pruebas | La suite Python focalizada de mergers/parser ejecutó 139 pruebas: 139 aprobadas, 0 fallidas y 8 omitidas por limitaciones del sistema de archivos Windows; no corresponde a la suite Figma JavaScript. La suite completa del plugin (705 aprobadas, 13 omitidas) se ejecutó antes de las dos regresiones añadidas en el commit `f23c7092c1167a0b7504a1aab379835617ee41ff`. Ese commit incorpora cobertura de directorio en lugar de JSON regular para lotes y grafo persistido; las nuevas pruebas Figma quedan pendientes de ejecución focalizada. |
| Evidencia | Implementación en la rama. Regresiones nuevas en `f23c7092c1167a0b7504a1aab379835617ee41ff`; validación previa de suites generales no se atribuye a esas nuevas regresiones. |
| Estado por hallazgo | #112: [IMPLEMENTADO - VALIDACIÓN FOCALIZADA PENDIENTE]; #113: [IMPLEMENTADO - VALIDACIÓN FOCALIZADA PENDIENTE]. |
| Estado | [IMPLEMENTADO - VALIDACIÓN FOCALIZADA PENDIENTE] Las regresiones nuevas aún no se han ejecutado. CI y QA independiente permanecen pendientes. |
| Revisión QA | Pendiente |

La evidencia de la suite Python de 139 pruebas valida los mergers de grafos y el parser de conocimiento, no el pipeline Figma. Se conserva esa distinción para no atribuir cobertura cruzada.
### 6.10. Tolerancia a lotes y metadatos JSON malformados (#127, #128 y #130)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-127 |
| Hallazgos de origen | #127 — `merge-knowledge-graph.py` aborta ante batches JSON con raíz o colecciones de forma incorrecta; #128 — el merge incorpora batches antiguos de escaneos anteriores; #130 — `extract-domain-context.py` aborta ante `package.json` JSON válido con raíz/campos de tipo incorrecto. |
| Prioridad original | P3 en los tres hallazgos. |
| Componente | `skills/understand-knowledge/parse-knowledge-base.py`, `merge-knowledge-graph.py`, `SKILL.md`; `skills/understand-domain/extract-domain-context.py`; pruebas Python de conocimiento y dominio. |
| Vigencia | Confirmada en el tip remoto anterior al bloque: el merge llamaba `.get()` sobre cualquier raíz y asumía arrays/objetos en sus elementos; el parser conservaba lotes de ejecuciones previas; el extractor asumía que raíz y campos de `package.json` eran diccionarios. |
| Causa raíz | Falta de validación estructural de datos JSON después del parseo sintáctico; ausencia de ciclo de vida por ejecución para los lotes intermedios; acceso directo a métodos de diccionario sin comprobar tipos. |
| Solución implementada | Validar raíz y colecciones de cada batch; filtrar entradas inválidas y conservar las entradas válidas restantes; aislar errores por archivo. Eliminar `analysis-batch-*.json` anteriores después de escribir correctamente el nuevo manifiesto; documentar esa limpieza; tratar raíces `package.json` no objeto como metadato textual y considerar vacíos los campos scripts/dependencies que no sean objetos. La ampliación del filtrado individual del merger de conocimiento se consolida con #95 en §6.60. |
| Criterios de aceptación | Raíz `null`/lista/string, colecciones no-array y elementos no objeto no abortan el merge ni bloquean otros lotes; los lotes anteriores no llegan a la siguiente ejecución; `scan-manifest.json` y archivos no relacionados se conservan; `package.json` con raíz/campos incorrectos no impide producir el resto del contexto. |
| Pruebas | Ejecutadas dentro de las suites Python: validación de raíz, colecciones y elementos de batches; limpieza selectiva de batches antiguos; y `package.json` con raíz/campos inválidos. Conocimiento: 22 ejecutadas, 4 omitidas; dominio: 8 ejecutadas, 2 omitidas; 0 fallidas. |
| Evidencia | Cambios remotos: `8768ff9be48984210d00128931aa25ee3a9cc333`, `41d696367e5285f7d7c1e087e2d12a345fd997c6`, `7edad7c0eb25721ff527537781bb2b6ec1cd36f2`, `e594910991b744cb36954bd1ef6c011f031cf1c5`, `8f3330f360bb2fcd11611067da162484d4d0efd0` y `6cf7a4299fdd788c063cdf853d3e6b41f4671703`. Validación local: suites Python de conocimiento y dominio con 22 y 8 pruebas, respectivamente; 6 omitidas por limitación de symlinks en Windows y 0 fallidas. |
| Estado por hallazgo | #127: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #128: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #130: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] En validación; pruebas locales de batches y metadatos superadas, con omisiones de symlink documentadas; QA independiente y CI pendientes. |
| Revisión QA | Pendiente |

La limpieza de lotes ocurre únicamente después de generar y persistir el nuevo manifiesto; elimina solo archivos directos que coinciden con `analysis-batch-*.json`. Los metadatos de `package.json` conservan texto original cuando la raíz no es un objeto, sin detener la extracción del resto de archivos. La validación adicional de entradas individuales del merger de conocimiento se registra en §6.60 para evitar duplicar el seguimiento. No se declara UA-REM-127 validada hasta completar pruebas locales, CI y revisión independiente.
### 6.11. Semántica Gitignore y reglas anidadas en la extracción de dominio (#129 y #133)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-129 |
| Hallazgos de origen | #129 — el parser simplificado ignora negaciones y límites de componentes; #133 — el extractor no descubre ni aplica `.gitignore` anidados. |
| Prioridad original | P3 en ambos hallazgos. |
| Componente | `skills/understand-domain/extract-domain-context.py`; pruebas Python de extracción de dominio. |
| Vigencia | Confirmada en el tip remoto anterior al bloque: cada línea se convertía en una regex simplificada, todas las coincidencias excluían sin posibilidad de negación y solo se leía el `.gitignore` de la raíz. |
| Causa raíz | No existía un modelo de reglas con base relativa, negación, patrón anclado, alcance por componente ni orden de aplicación; el recorrido reutilizaba una única lista global sin cargar reglas por directorio. |
| Solución implementada | Sustituir las regex planas por reglas Gitignore con comodines slash-aware, negación `!`, patrones anclados, directorios y precedencia de última coincidencia; descubrir `.gitignore` anidados en orden padre→hijo, resolver cada patrón relativo al directorio que lo contiene y evitar recorrer directorios excluidos. |
| Criterios de aceptación | Una regla negativa puede re-incluir archivos cuando su directorio padre no está excluido; `build` no coincide con `building.ts`; `/root-only.ts` solo coincide en la raíz; los patrones de `.gitignore` anidados afectan únicamente a sus descendientes; las exclusiones de directorio impiden recorrer su contenido. |
| Pruebas | Ejecutadas: negación, límites de componentes, anclaje, exclusión de directorios, reglas `.gitignore` anidadas y normalización POSIX. `test_extract_domain_context.py`: 8 ejecutadas, 2 omitidas, 0 fallidas. |
| Evidencia | Cambios remotos: `7fc9994e091263232dfed8fc6eb34f6d455a9e55`, `73423d9537f3d32896e68fca7287237f7296a79f`, `06b4d8608ca21a1845b1a5bc5df92089e4a7bbeb` y `023a97c23519a1f54f6b055b1a9e2c6d17f4a7a9`. Validación local: 8 pruebas ejecutadas, 2 omitidas y 0 fallidas. La comparación con el comportamiento completo de `git check-ignore` queda para QA independiente. |
| Estado por hallazgo | #129: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #133: [CORREGIDO]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] #129 conserva la comparación pendiente con Git real; el estado y la evidencia vigentes de #133 se consolidan en §6.39. |
| Revisión QA | Pendiente |

El motor implementa los patrones y reglas utilizados por los escenarios cubiertos; no sustituye íntegramente el comando `git check-ignore` para todas las extensiones históricas de Git. La revisión QA deberá contrastar los casos con Git real y ampliar cualquier diferencia relevante antes del cierre. No se declara UA-REM-129 validada hasta completar pruebas locales, CI y revisión independiente.
### 6.12. Resolución multiplataforma del intérprete Python para Skills (#134)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-134 |
| Hallazgo de origen | #134 — las Skills de dominio y conocimiento invocan `python3` literalmente y fallan en Windows cuando solo existe `py` o `python`. |
| Prioridad original | P3. |
| Componente | Nuevo `scripts/run-python.mjs`; `skills/understand-domain/SKILL.md`; `skills/understand-knowledge/SKILL.md`; `install.ps1`; pruebas Vitest del runner. |
| Vigencia | Confirmada en el tip remoto anterior al bloque: los comandos de ambas Skills invocaban `python3` directamente y el instalador PowerShell no comprobaba el requisito. |
| Causa raíz | Los comandos de las Skills asumían un nombre de ejecutable específico de Unix y no compartían una resolución de intérprete ni una versión mínima. |
| Solución implementada | Añadir un runner Node sin shell que prueba `py -3`, `python` y `python3` en Windows y `python3`, `python` y `py -3` en Unix; exigir Python 3.10+; pasar script y argumentos como elementos separados a `spawn`; actualizar las tres invocaciones de las Skills y mostrar una advertencia no bloqueante en `install.ps1` si no se detecta Python compatible. |
| Criterios de aceptación | Windows funciona con solo `py -3` o `python`; Unix prioriza `python3`; se rechazan versiones anteriores a 3.10; rutas/argumentos con espacios no se concatenan en un shell; si falta Python, el runner devuelve error claro y el instalador advierte sin bloquear la instalación del plugin. |
| Pruebas | Nuevo `tests/skill/understand/test_run_python.test.mjs`: prioridad Windows, fallback a `python`, rechazo de Python 3.9, argumentos separados sin shell y error por intérprete ausente. Pendiente ejecución local. |
| Evidencia | Cambios remotos: `f59479f620a1649a2dee67cec92cd2a604ef4bc0` (runner), `4a586ce362d8172cff290b0c81543a54ea040d84` y `b6227c3b62a4ea3cf893d5cbd48dfcb9d5a42e21` (pruebas), `99f7fb211c95e7f7ba98677c19799a10de7df19c`, `1f11829be9cfab06f096a2b7de9a0495d9606a3a`, `9d7a0227a984a25f81e763d96116d0219715e7a2` (Skills), `f86944547d3ffb8df6bd5a654953b1cc3e933ecd` (preflight PowerShell), `18291c8527c2469b917db47eb4b70f5e0100e1ea` y `cdd831dd0604df34c86b2440128f6f1ce7cea13d` (requisito documentado). No se han ejecutado pruebas locales ni PowerShell en Windows. |
| Estado por hallazgo | #134: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] En validación; implementación remota y pruebas incorporadas, ejecución local pendiente. |
| Revisión QA | Pendiente |

La instalación no falla si Python no está disponible porque otras Skills no dependen de él; el aviso informa que las Skills de dominio/conocimiento no podrán ejecutarse hasta instalar Python 3.10+. No se declara UA-REM-134 validada hasta completar pruebas locales, validación PowerShell/Windows, CI y revisión independiente.
### 6.13. Identidad única para claims y declaraciones homónimas (#132 y #135)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-132 |
| Hallazgos de origen | #132 — IDs de claims basados en título de artículo colisionan entre artículos con títulos duplicados; #135 — GraphBuilder usa solo el nombre cuando falta `qualifiedName`, colapsando declaraciones homónimas del mismo archivo. |
| Prioridad original | P3 en ambos hallazgos. |
| Componente | `agents/article-analyzer.md`; `skills/understand-knowledge/merge-knowledge-graph.py`; `packages/core/src/analyzer/graph-builder.ts` y pruebas. |
| Vigencia | Confirmada en el tip remoto anterior al bloque: el contrato del agente formaba IDs de claim con el nombre del artículo; el merge insertaba nodos por ID sin corregir esa identidad; GraphBuilder usaba `fn.name`/`cls.name` como único fallback. |
| Causa raíz | La identidad semántica de claims no incluía el ID de artículo; el fallback de declaraciones no incorporaba alcance, firma ni rango cuando los extractores no proporcionaban `qualifiedName`. |
| Solución implementada | Exigir `sourceArticleId` exacto en cada claim; canonicalizar el ID como `claim:{sourceArticleId}:{slug}` durante la fusión, rechazar referencias a artículos inexistentes y remapear aristas que usaban el ID anterior; generar slug SHA-1 determinista para títulos sin caracteres ASCII alfanuméricos. En GraphBuilder, conservar el ID histórico cuando el nombre es único y añadir owner/parent, parámetros y rango solo cuando hay homónimos sin identidad cualificada. |
| Criterios de aceptación | Dos artículos con el mismo título producen IDs de claim diferentes y sus aristas apuntan al claim correcto; un claim sin `sourceArticleId` válido se omite con advertencia; declaraciones homónimas de función/clase producen IDs distintos; nombres únicos conservan el formato anterior para compatibilidad. |
| Pruebas | Prueba de integración Python con dos artículos de igual título, claims y aristas remapeadas; caso Unicode para IDs; prueba Vitest de GraphBuilder con funciones y clases homónimas en un archivo. Pendiente ejecución local. |
| Evidencia | Cambios remotos: `6e39d54def0f1f43636c696fce9d6944f4e320bc` y `8ed6cae37c2b8080aa98f07909ff07203cc5a513` (IDs de GraphBuilder), `759ebab2dd4173c1e14033c94d7cbbc93437e8d0` (pruebas GraphBuilder), `7874e3ee90a363786139d39113b8eb884e974748` (contrato article-analyzer), `a59627e566839da83559caf919c195bc72dcca42` y `87154f1a88a154ab76d657d89dd1e8a0ae78f1e6` (canonicalización de claims), `722ee5bef3bbe737964015b20b3d190cdbc5fe10` (slug Unicode), `ecb1f60fb677f7c729113f56e00686930c8014b2` y `4afb90dbab3e841ebe532d3d46aabca5cd67bcfd` (pruebas). No se han ejecutado pruebas locales ni QA. |
| Estado por hallazgo | #132: [CORREGIDO]; #135: [CORREGIDO]. |
| Estado | [CORREGIDO] Pruebas de desarrollo superadas el 2026-12-28: identidad de claims y GraphBuilder. CI al cierre de remediaciones; QA al cierre de desarrollo. |
| Revisión QA | Pendiente |

El ID compacto de una declaración sin colisiones se mantiene sin cambios; solo los nombres homónimos reciben componentes adicionales. Los claims requieren procedencia verificable en el manifiesto para evitar IDs ambiguos y las aristas antiguas se remapean antes de validar endpoints. No se declara UA-REM-132 validada hasta completar pruebas locales, CI y revisión independiente.

### 6.14. Contención de métodos extraídos en Java, C# y C++ (#136)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-136 |
| Hallazgo de origen | #136 — GraphBuilder no crea relaciones de contención para métodos extraídos de Java, C# y C++. |
| Prioridad original | P3. |
| Componente | `packages/core/src/plugins/extractors/java-extractor.ts`, `csharp-extractor.ts`, `cpp-extractor.ts`; `packages/core/src/analyzer/graph-builder.ts` y pruebas de extractores/GraphBuilder. |
| Vigencia | Confirmada en el tip remoto previo al bloque: Java y C# mantenían métodos en `classes[].methods` pero sus funciones no incluían propietario; C++ ya emitía `owner`, pero GraphBuilder solo resolvía `parentQualifiedName`. |
| Causa raíz | El contrato estructural permitía declarar el propietario mediante `owner`, pero GraphBuilder no lo consultaba. Los extractores Java/C# no propagaban la clase contenedora a los registros de funciones. |
| Solución implementada | Java y C# propagan el nombre de clase como `owner` a métodos y constructores. GraphBuilder resuelve ese propietario contra las clases del mismo archivo únicamente cuando el nombre identifica una sola clase; mantiene la resolución cualificada prioritaria y cae al archivo cuando el propietario es ambiguo. C++ conserva su `owner` existente y queda cubierto por una prueba integrada con métodos inline y definiciones fuera de clase. |
| Criterios de aceptación | Métodos y constructores Java/C# conservan el propietario; métodos C++ inline y fuera de clase generan aristas `contains` desde su clase; propietarios ambiguos no se asignan arbitrariamente y conservan la relación al archivo; las identidades cualificadas existentes mantienen prioridad. |
| Pruebas | Suite completa de Core ejecutada localmente tras sincronizar la rama: 51 archivos aprobados; 1.114 tests aprobados, 1 omitido y 0 fallidos. Build TypeScript (`tsc`) completada correctamente. |
| Evidencia | Commits remotos: `ed804d307808e8b0f713bf3026e6f9a0a7864111`, `4531c3d2a870b8a5e776b58c22845111dff778d4` (Java); `315f27c4e22a943c13723b5dfb522fa83b7bbc01`, `b70175a9c04216da22df7437adb38c170d050d87` (C#); `e86f8ebef439a6a0079d0117ecffca22ac22a27c`, `5eccc8498e48e69200914a13d161c130ae2a7fa8` (GraphBuilder); `ad895f75bc85e1d629cb2e9d1b79944d94d94318`, `98cf655710a151bcd58bb899ef104e3e5f1bac60`, `5d184b3408bac03663d53a7b20c38756ed49fb49`, `f35f76dc62cbe9f5075d5634b3cc6a0651b554a3` (pruebas). Sincronización remoto → local mediante `git pull --ff-only` hasta `d8af4817`; ejecución: `pnpm --dir marketplace/plugins/understand-anything --filter @understand-anything/core test` (51 archivos, 1.114 aprobados, 1 omitido, 0 fallidos) y `pnpm --dir marketplace/plugins/understand-anything --filter @understand-anything/core build` (`tsc`, código de salida 0). `git diff --check` no consta en la evidencia recibida y queda pendiente. Los tres archivos no rastreados preexistentes permanecen preservados. |
| Estado por hallazgo | #136: [CORREGIDO]. |
| Estado | [CORREGIDO] Pruebas de desarrollo de extractores Java, C# y C++ superadas el 2026-12-28. CI y QA quedan para sus etapas globales. |
| Revisión QA | Pendiente |

La resolución por nombre simple no adivina entre clases homónimas; cuando no hay un único propietario, la arista permanece conectada al archivo. No se declara UA-REM-136 validada hasta completar las pruebas locales, CI y revisión independiente.

### 6.15. Ejecución segura de comandos del staging de release en Windows (#138)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-138 |
| Hallazgo de origen | #138 — el wrapper de release permite inyección de comandos en Windows mediante argumentos entrecomillados. |
| Prioridad original | P2. |
| Componente | `scripts/release/run-command.mjs`, `run-command.test.mjs`, `stage-packages.mjs` y nuevo `semver.mjs` con pruebas. |
| Vigencia | Confirmada en el tip remoto previo al bloque: el wrapper concatenaba argumentos en una cadena para `cmd.exe`, activaba `shell: true` y escapaba comillas con barras inversas; el staging interpolaba `manifest.version` en el argumento de `npm view` sin validación SemVer estricta. |
| Causa raíz | La ejecución de shims Windows dependía de quoting manual de `cmd.exe`, que no neutraliza de forma fiable comillas ni metacaracteres; los metadatos de versión se incorporaban al comando sin validar su gramática. |
| Solución implementada | Eliminar el shell: ejecutar los CLIs JavaScript de pnpm y npm mediante `process.execPath` y pasar cada argumento como elemento independiente; resolver el CLI de pnpm desde `npm_execpath` y el CLI de npm junto a Node.js; rechazar si no se puede resolver el ejecutable. Añadir validación SemVer estricta antes de usar la versión del manifiesto en el staging. |
| Criterios de aceptación | Ningún comando usa `shell: true`; comillas, ampersand, pipe, redirecciones, expansión de variables y espacios llegan como argumentos literales; rutas de CLI no resolubles fallan de forma explícita; versiones inválidas se rechazan antes de invocar `npm view` o empaquetar. |
| Pruebas | Pruebas de invocación Windows sin shell para pnpm/npm, argumentos adversariales, resolución ausente de CLI y versiones SemVer válidas/inválidas. Pendiente ejecución local. |
| Evidencia | Implementación y pruebas incorporadas en commits remotos de la rama; ejecución local pendiente. |
| Estado por hallazgo | #138: [CORREGIDO]. |
| Estado | [CORREGIDO] Registro anterior de #138; estado y evidencia vigentes consolidados en §6.50. |
| Revisión QA | Pendiente |

### 6.16. Ejecución de pnpm.cjs mediante Node en el validador Markdown de Windows (#139)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-139 |
| Hallazgo de origen | #139 — el validador Markdown intenta ejecutar directamente el archivo `pnpm.cjs` en Windows. |
| Prioridad original | P2. |
| Componente | `scripts/lint-markdown.mjs`, nuevo `scripts/lib/node-script-invocation.mjs`, prueba `infrastructure/test-harness/lint-markdown-invocation.test.mjs` y workflow CI existente. |
| Vigencia | Confirmada en el tip remoto previo al bloque: `npm_execpath` se pasaba directamente a `spawnSync` como ejecutable, aunque en Windows apunta a un script JavaScript que no puede iniciarse directamente con shell desactivado. |
| Causa raíz | El validador confundía la ruta al script CLI de pnpm con la ruta de un ejecutable nativo de Windows. |
| Solución implementada | Invocar `process.execPath` con `npm_execpath` como primer argumento y el resto de argumentos separados; encapsular la construcción de la invocación en un helper probado; mantener `shell: false` y la propagación del código de salida. |
| Criterios de aceptación | En Windows, Node inicia `pnpm.cjs` directamente; rutas con espacios se mantienen como un solo argumento; los argumentos del comando no se interpretan por un shell; el estado de salida de markdownlint sigue determinando el resultado del validador. |
| Pruebas | Prueba unitaria de construcción de invocación con ruta Windows que contiene espacios y argumentos separados. La ejecución local de `pnpm lint:md` ya está aprobada (118/118 archivos); queda pendiente únicamente comprobar ese paso dentro de CI en Windows. |
| Evidencia | Implementación y prueba incorporadas en commits remotos de la rama; ejecución local pendiente. |
| Estado por hallazgo | #139: [CORREGIDO]. |
| Estado | [CORREGIDO] Registro anterior de #139; estado y evidencia vigentes consolidados en §6.50. |
| Revisión QA | Pendiente |



### 6.18. Contención de rutas y rechazo de symlinks en persistencia y vista previa

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-473 |
| Hallazgos de origen | Sanitización incompleta de rutas externas por comparación textual de prefijos; endpoints de vista previa de Dashboard y Viewer siguen enlaces simbólicos después de validar únicamente la ruta léxica. |
| Prioridad original | P2 según la clasificación de los apartados de diagnóstico detallado. |
| Componente | Core packages/core/src/persistence/index.ts; Dashboard packages/dashboard/vite.config.ts; Viewer packages/viewer/bin/viewer.mjs; pruebas de persistencia, middleware y servidor Viewer. |
| Vigencia | Confirmada en la rama de trabajo: sanitiseFilePaths() y los serializadores del Dashboard/Viewer utilizaban startsWith(projectRoot); readSourceFile() en ambos servidores usaba statSync() y readFileSync() sobre rutas léxicas, siguiendo symlinks que podían sustituir archivos o directorios después de generar el grafo. |
| Causa raíz | La contención se infería por prefijo textual en lugar de calcularse con path.relative(); la allowlist del grafo se consideraba suficiente sin volver a comprobar la identidad y ubicación real del archivo al servir la vista previa. |
| Solución implementada | Sustituir comparaciones de prefijo por comprobaciones de descendencia mediante path.relative(); reconocer rutas absolutas Windows al sanitizar grafos portados entre sistemas; reducir rutas externas al basename. En Dashboard y Viewer, resolver la raíz real, inspeccionar con lstatSync() cada componente, verificar realpath dentro de la raíz, abrir el destino con O_NOFOLLOW cuando la plataforma lo soporte y comprobar el descriptor con fstatSync() antes de leer. |
| Criterios de aceptación | Una ruta externa con prefijo coincidente no se clasifica como interna ni filtra directorios hermanos; rutas Windows absolutas no se publican completas desde hosts POSIX; la vista previa rechaza symlinks en el archivo y en directorios padres, incluso si la ruta figura en el grafo; archivos regulares internos siguen sirviéndose. |
| Pruebas | Añadidas pruebas Core para directorios hermanos y rutas Windows absolutas; pruebas Dashboard para sanitización del grafo y symlinks de archivo/directorio; pruebas end-to-end Viewer para los mismos escenarios. Ejecución local completada: TreeSitterPlugin 27/27; Core 52 archivos, 1.131 aprobados y 1 omitido; Dashboard 36 archivos, 312 aprobados y 2 omitidos; Viewer 13 aprobados y 2 omitidos; MCP 18/18; cero fallos. Las cuatro omisiones de Dashboard/Viewer corresponden a pruebas de symlinks no ejecutables en Windows. |
| Evidencia | Commits remotos: 1f879297715e2ff7b86208fa5450de86632bc57a (sanitización Core), de5fafdb9ba0b536de9693f030069678defae237 (prueba Core), df193819ab5ee657862f081a63887c32411015be (Dashboard), 42dde5d317180a5f652bc65cacda714e3ad46d4c (pruebas Dashboard), 6cf13442ea51cb210ddc8feede3490cba375ea6d (Viewer), 8b7e68b96f1c1dc6c64ca024f26f155b5ad4efba, 63686969350de0ab8626c3a0c700c8c224ba808a y 80b353679fc7446157433bd0413ebcf18a39f9ce (pruebas Viewer); `4b98da136ed62a1cd099e209744c9a23f501035b` y `1b8da6a68a6ffd02e53b07299b412008655d61d6` (compatibilidad multiplataforma y límite de lectura Dashboard); `5ea2435acd07d023e7d3c5e9cf40e03259bf49f6` y `c86b6d0e4ca3173c5fe5e8b020a8aac2a1159cb7` (compatibilidad multiplataforma y límite de lectura Viewer); `38465cb5541583d46a531695797606585c508897` (tipo de symlink portable en prueba Dashboard). |
| Hallazgos de origen | #4 — sanitización incompleta de rutas externas por comparación textual de prefijos; #9 — endpoints de vista previa de Dashboard y Viewer siguen enlaces simbólicos fuera del proyecto. |
| Estado por hallazgo | #4: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #9: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] Pruebas de symlinks omitidas en Windows (WinError 1314); falta ejecutarlas en un entorno que permita crear enlaces simbólicos. |
| Revisión QA | Pendiente |

La validación por realpath, lstatSync() y descriptor reduce la exposición a sustituciones mediante symlinks. Node.js no ofrece una operación portable equivalente a openat() con descriptores de directorio para eliminar todas las carreras entre la inspección de componentes y la apertura; QA debe revisar esta limitación y el comportamiento de O_NOFOLLOW por plataforma. No se declara UA-REM-473 validada hasta completar las pruebas locales, CI y revisión independiente.


### 6.19. Validación estructural de los artefactos de la demo estática (#101 y #438)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-101-438 |
| Hallazgos de origen | #101 distingue incorrectamente un asset opcional ausente de un JSON cuyo valor raíz es null y valida superficialmente dominio/diff; #438 amplía la brecha a la validación estructural del grafo principal y opcional. |
| Prioridad original | P3 para ambos hallazgos. |
| Componente | packages/dashboard/scripts/prepare-demo-data.mjs y packages/dashboard/scripts/prepare-demo-data.test.mjs. |
| Vigencia | Confirmada en la rama de trabajo: readJson() devolvía null tanto para ENOENT como para JSON null; los grafos no se validaban íntegramente y el overlay solo comprobaba que dos propiedades fueran arrays. |
| Causa raíz | La preparación de la demo usaba comprobaciones locales incompletas en lugar del esquema canónico de Core y representaba dos estados distintos (archivo ausente y documento null) con el mismo valor. |
| Solución implementada | readJson() devuelve undefined solo para ENOENT; JSON null sigue siendo un documento presente y se rechaza. KnowledgeGraphSchema.safeParse() valida íntegramente knowledge-graph.json y domain-graph.json. El overlay exige arrays de identificadores string no vacíos. Los metadatos y la configuración opcionales distinguen ausencia de JSON null. |
| Criterios de aceptación | Solo ENOENT permite omitir assets opcionales; los grafos principal y de dominio deben cumplir KnowledgeGraphSchema; los dos arrays del overlay contienen exclusivamente IDs string no vacíos; cualquier asset presente inválido hace fallar la preparación antes de publicar la demo. |
| Pruebas | Se ampliaron fixtures con metadatos y nodos conformes al esquema compartido. Se añadieron casos para raíz null en dominio y diff, colecciones inválidas en el grafo principal, estructura inválida del dominio y elementos no-string del overlay; el caso previo de overlay mal formado conserva su cobertura. Ejecución local comunicada el 2026-12-28 desde `marketplace/plugins/understand-anything/packages/dashboard`: `pnpm run test:demo-data`; 9/9 pruebas aprobadas, 0 fallidas. Los casos cubren ausencia de assets opcionales, raíces `null`, colecciones de grafos inválidas, estructura del grafo de dominio y elementos de IDs no string/vacíos en el diff overlay. |
| Evidencia | Commits remotos: a8e9e8ff6c7c60a14ab5fd70c5d088d21aa923bd (validación con esquema compartido y distinción ENOENT/null), 4459b367a08a2763c2ec779ac7628508eae6301f (pruebas estructurales), 0672640a09a6118d9f635f531b5edca438873457 (casos de raíz null) y 76f48d5f1095575fa4926d2137c7bb50d382e056 (rechazo de IDs vacíos). Validación local del 2026-12-28: 9/9 pruebas aprobadas, 0 fallidas; markdownlint validó 118/118 archivos sin incidencias. CI y QA independiente no ejecutados. |
| Estado por hallazgo | #101: [CORREGIDO]; #438: [CORREGIDO]. |
| Estado | [CORREGIDO] Validación focalizada local aprobada: 9/9 pruebas, 0 fallidas; la suite cubre los criterios de distinción entre ausencia y JSON null, validación estructural de grafos y validación de IDs del overlay. CI queda para el cierre global de remediaciones y QA independiente para el cierre de desarrollo. |
| Revisión QA | Pendiente |

La validación estática del esquema no ejecuta el Dashboard ni sustituye la prueba de integración del workflow de publicación. No se declara UA-REM-101-438 validada hasta completar la ejecución local y la revisión independiente; CI queda pendiente según el cierre global autorizado.


### 6.20. Coherencia del ejemplo de Node en la plantilla de incidencias (#488)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-488 |
| Hallazgo de origen | #488 — la plantilla de bug report muestra Node v22.6.0 como ejemplo, incompatible con el mínimo Node.js `>=26` declarado por ambos workspaces. |
| Prioridad original | No especificada en la referencia de la matriz A.3. |
| Componente | `.github/ISSUE_TEMPLATE/bug_report.yml`. |
| Causa raíz | El placeholder de versión de Node quedó desactualizado frente al requisito vigente del repositorio. |
| Solución implementada | Actualizar el ejemplo del campo OS + Node version de `Node v22.6.0` a `Node v26.x`, sin modificar el requisito de runtime ni los manifiestos. |
| Criterios de aceptación | La plantilla no sugiere una versión inferior a Node.js `>=26`; el campo continúa solicitando al usuario su versión real. |
| Pruebas | Inspección estática del YAML y cotejo del placeholder `Node v26.x` con `engines.node: >=26` de ambos workspaces. Validación focalizada aprobada por inspección del contenido vigente. |
| Evidencia | Commit de implementación `336e615575825ab44e9ffe5693a080fb096bcace`; cotejo del contenido vigente en la rama y de ambos manifiestos el 2026-12-28. |
| Estado por hallazgo | #488: [CORREGIDO]. |
| Estado | [CORREGIDO] La plantilla solicita la versión real del entorno y su ejemplo corresponde al mínimo Node.js vigente. No cambia el runtime ni los manifiestos. |
| Revisión QA | Pendiente |

Esta corrección afecta únicamente el texto de ejemplo de la plantilla. No modifica compatibilidad, engines ni configuración de Node del proyecto.


### 6.21. Coherencia de runtime, requisitos de instalación e índice de validación (#8, #408 y #473)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-008-408-473 |
| Hallazgos de origen | #8 — cinco documentos mantienen seis declaraciones Node.js `>=22` frente a los manifiestos `>=26`; #408 — la guía de instalación presenta pnpm como requisito de ejecución; #473 — el índice de ingeniería omite UA-VAL-004 y UA-VAL-005. |
| Prioridad original | #8: P3; #408: P4; #473: P3. |
| Componente | `marketplace/plugins/understand-anything/docs/development/README.md`, `docs/installation/README.md`, `skills/repository-guide/SKILL.md`, `skills/understand-figma/SKILL.md`, `docs/engineering/specs/UA-ARC-005_Arquitectura_Distribucion_Independiente.md` y `docs/engineering/README.md`. |
| Vigencia | Confirmada en el tip de trabajo: las guías indicaban Node 22 o pnpm como requisito de ejecución; los manifiestos del workspace y paquetes exigen Node `>=26` y fijan pnpm `12.30.1` para desarrollo. El índice de ingeniería solo enlazaba UA-VAL-001 a UA-VAL-003, mientras el índice de validación ya incluía UA-VAL-004 y UA-VAL-005. |
| Causa raíz | La documentación de desarrollo, instalación, Skills y arquitectura no se actualizó al elevar el mínimo de runtime; además, la guía de instalación mezclaba el gestor de paquetes del workspace con los requisitos del artefacto distribuido y el índice de ingeniería no se sincronizó con el catálogo de validación. |
| Solución implementada | Alinear a Node.js `>=26` las declaraciones de las cuatro guías del plugin y las dos referencias de Core en UA-ARC-005. Separar en la guía de instalación Node como requisito de ejecución y pnpm `12.30.1` como herramienta de desarrollo/build. En la Skill de Figma, aclarar que pnpm solo interviene si Core necesita compilarse desde el workspace. Añadir al índice de ingeniería los enlaces canónicos UA-VAL-004 y UA-VAL-005. Se conserva el mínimo Node `>=22.14.0` del script de staging porque es una comprobación específica de esa herramienta, no el contrato de runtime de los paquetes. |
| Criterios de aceptación | Ninguna guía operativa afirma que Node 22 sea suficiente para los paquetes; pnpm no aparece como requisito de ejecución de una instalación distribuida; el requisito de desarrollo conserva el pin `12.30.1`; la documentación distingue el mínimo específico del staging; el índice de ingeniería enlaza UA-VAL-001 a UA-VAL-005 con rutas existentes y títulos canónicos. |
| Pruebas | Inspección estática de las cuatro guías del plugin y de las referencias de Core en UA-ARC-005; cotejo con `engines.node` y `packageManager` de los manifiestos raíz/plugin; comprobación de la distinción entre runtime Node y herramienta pnpm; verificación de existencia y títulos de UA-VAL-004/005. El usuario comunicó `node scripts/lint-markdown.mjs`: 118/118 archivos validados, 0 incidencias y 0 pendientes. No se ejecutó instalación con Node 22 ni CI. |
| Evidencia | Los cuatro documentos del plugin declaran Node `>=26`; UA-ARC-005 declara `>=26` para Core y el paquete, conservando `>=22.14.0` exclusivamente para el script de staging. La guía de instalación separa Node `>=26` de pnpm `12.30.1`. `docs/engineering/README.md` enlaza UA-VAL-001 a UA-VAL-005. Lint Markdown 118/118 comunicado por el usuario el 2026-12-28. |
| Estado por hallazgo | #8: [CORREGIDO]; #408: [CORREGIDO]; #473: [CORREGIDO]. |
| Estado | [CORREGIDO] Los requisitos de runtime, la distinción de herramientas de desarrollo y el índice de validación quedan alineados con los manifiestos y documentos existentes. La validación de desarrollo está satisfecha por cotejo estático y lint Markdown; CI y QA independiente se reservan para sus cierres globales. |
| Revisión QA | Pendiente |

La corrección documental no cambia los manifiestos, el runtime ni el script de staging. La comprobación local debe confirmar que las referencias relativas del índice resuelven a archivos existentes. No se declara la remediación validada hasta completar las verificaciones locales y la revisión independiente de QA.


### 6.22. Identidad no ambigua de aristas y deduplicación de nodos raíz (#415, #416 y #417)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-415-416-417 |
| Hallazgos de origen | #415 — GraphBuilder puede colapsar aristas distintas de imports/calls al concatenar componentes con separadores literales; #416 — los métodos de inserción de nodos raíz permiten repetir el mismo ID; #417 — normalizeBatchOutput puede descartar aristas distintas por colisión en su clave compuesta. |
| Prioridad original | #415: P3; #416: P4; #417: P3. |
| Componente | `packages/core/src/analyzer/graph-builder.ts`, `graph-builder.test.ts`, `normalize-graph.ts` y nueva suite `normalize-graph.test.ts`. |
| Vigencia | Confirmada en el tip remoto: GraphBuilder serializaba claves de aristas con `|`, `file:` y `function:` sin codificar componentes; los métodos de inserción de raíces añadían nodos aunque `nodeIds` ya contuviera el ID; normalizeBatchOutput concatenaba source, target y type con `|`. |
| Causa raíz | La identidad compuesta se representaba mediante concatenación ambigua, y el conjunto `nodeIds` se utilizaba para deduplicar hijos pero no protegía la inserción de nodos raíz. |
| Solución implementada | Sustituir las claves de imports, calls y aristas normalizadas por `JSON.stringify()` sobre tuplas de componentes; aplicar política first-write-wins a raíces repetidas en `addFile()`, `addFileWithAnalysis()`, `addNonCodeFile()` y `addNonCodeFileWithAnalysis()`. |
| Criterios de aceptación | Componentes con los separadores previos no colisionan; aristas realmente idénticas siguen deduplicándose; ninguna API de inserción genera dos nodos raíz con el mismo ID; una segunda inserción del mismo archivo no incorpora hijos de un análisis distinto. |
| Pruebas | Añadidas pruebas de colisión en imports/calls, inserción repetida mediante las cuatro APIs de raíz y colisión de aristas en normalizeBatchOutput, conservando la deduplicación de duplicados reales. Ejecución local pendiente. |
| Evidencia | Cambios remotos incorporados en esta rama; commits y validación local pendientes de sincronización. |
| Estado por hallazgo | #415: [CORREGIDO]; #416: [CORREGIDO]; #417: [CORREGIDO]. |
| Estado | [CORREGIDO] Pruebas de desarrollo de GraphBuilder y normalización superadas el 2026-12-28. CI y QA se reservan para los cierres globales. |
| Revisión QA | Pendiente |

La política first-write-wins evita que una segunda incorporación de la misma ruta reemplace o mezcle silenciosamente la raíz ya registrada. No se declara UA-REM-415-416-417 validada hasta ejecutar las suites locales y completar QA independiente; CI queda pendiente según el cierre global autorizado.


### 6.23. Detección de frameworks, contexto multicapa y semántica de rutas y patrones (#418, #420, #421 y #422)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-418-420-421-422 |
| Hallazgos de origen | #418 — detección de Express/Next.js sensible al espaciado del JSON; #420 — explain-builder sólo conserva la primera capa de un nodo multicapa; #421 — los parsers de .gitignore eliminan espacios finales escapados; #422 — el resolver de wikilinks fusiona rutas que sólo difieren por mayúsculas. |
| Prioridad original | #418: P3; #420: P3; #421: P4; #422: P3. |
| Componente | `packages/core/src/languages/framework-registry.ts` y pruebas; `src/explain-builder.ts` y pruebas; `packages/core/src/ignore-generator.ts`, `skills/understand-domain/extract-domain-context.py` y sus pruebas; `skills/understand-knowledge/parse-knowledge-base.py` y sus pruebas. |
| Vigencia | Confirmada en la rama: el registro buscaba subcadenas literales en package.json; explain-builder usaba find() y un contrato singular; los dos parsers de .gitignore recortaban espacios sin comprobar escapes; el mapa de wikilinks asignaba rutas normalizadas a minúsculas sin detectar colisiones de casefold. |
| Causa raíz | Se usaba búsqueda textual en lugar de consultar las claves estructurales del manifiesto; el contrato de explicación modelaba una pertenencia singular; la normalización de patrones ignoraba el escape definido por Git; y la normalización case-insensitive no distinguía coincidencias exactas de rutas ambiguas. |
| Solución implementada | Para package.json, detectar paquetes consultando las claves de dependencies, devDependencies, optionalDependencies y peerDependencies. Cambiar ExplainContext.layer por layers y presentar todas las capas del nodo en el prompt. En ambos parsers de .gitignore, retirar sólo espacios finales no escapados; el parser de dominio interpreta escapes de caracteres para conservar un espacio final literal. En la resolución de wikilinks, priorizar coincidencias exactas y permitir el fallback case-insensitive sólo cuando la ruta completa o el basename no sean ambiguos. |
| Criterios de aceptación | Express y Next.js se detectan con JSON compacto o espacios alrededor de los dos puntos; el contexto y el prompt enumeran todas las capas; un patrón `foo\\ ` conserva el espacio final escapado y excluye el archivo correspondiente; dos rutas que sólo difieren por capitalización se resuelven exactamente o quedan sin resolver ante una variante ambigua, sin seleccionar una página arbitraria. |
| Pruebas | Añadidos casos de package.json con espacios para Express y Next.js; nodo asociado a dos capas; preservación de espacios escapados en el generador TypeScript y en `tests/skill/domain/test_extract_domain_context.py`; y resolución exacta/ambigua de rutas de wiki en `tests/skill/knowledge/test_parse_knowledge_base.py`, con omisión explícita cuando el sistema de archivos es case-insensitive. Validación local comunicada: las suites Vitest de Core y Plugin aprobaron dentro de `node scripts/validate.mjs` (2.263 aprobadas, 21 omitidas, 0 fallidas). Ese validador no ejecuta las suites Python. Se incorpora ambas suites Python al job CI; su ejecución queda pendiente del siguiente CI autorizado. |
| Evidencia | Implementación y regresiones presentes en la rama. Validación local comunicada por el usuario el 2026-12-28 mediante `node scripts/validate.mjs`: código de salida 0; Core 1.189 aprobadas/4 omitidas, Dashboard 324/2, Viewer 16/2, MCP 29/0 y Plugin 705/13; total 2.263 aprobadas, 21 omitidas y 0 fallidas. Esta ejecución no incluye los tests Python de dominio ni de wikilinks. El workflow CI incorpora ahora ambos módulos `unittest`; ejecución CI pendiente. |
| Estado por hallazgo | #418: [CORREGIDO]; #420: [CORREGIDO]; #421: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #422: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] #418 y #420 cumplen validación de desarrollo; #421 y #422 mantienen pendiente la ejecución de sus suites Python. CI y QA independiente quedan pendientes de sus ciclos globales. |
| Revisión QA | Pendiente |

El caso #422 requiere un sistema de archivos sensible a mayúsculas para crear simultáneamente los dos archivos de prueba; en sistemas case-insensitive la prueba se omite de forma explícita. La validación integral local comunicada cubre las regresiones TypeScript, pero el script `validate.mjs` no ejecuta los módulos Python. El workflow CI incorpora la suite de dominio (#421) y la suite de conocimiento (#422), por lo que la validación de ambos hallazgos queda pendiente de esa ejecución. #419 mantiene seguimiento independiente en UA-REM-419.


### 6.24. Propagación de fallos Tree-sitter a extracción y fingerprints (#419)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-419 |
| Hallazgo de origen | #419 — una gramática WASM no disponible o un árbol con errores de sintaxis se convierte en estructura vacía/parcial aparentemente válida; extracción la marca como succeeded y fingerprints pueden tratar cambios reales como COSMETIC. |
| Prioridad original | P2. |
| Componente | `packages/core/src/plugins/tree-sitter-plugin.ts`, `packages/core/src/fingerprint.ts`, `skills/understand/build-fingerprints.mjs`, `skills/understand/prepare-incremental.mjs`, pruebas de TreeSitterPlugin y fingerprints; consumidores `skills/understand/extract-structure-result.mjs` y `prepare-incremental.mjs`. |
| Causa raíz | `analyzeFile()` y `analyzeFileFull()` devolvían colecciones vacías cuando faltaba la gramática o el árbol no existía, y no comprobaban `rootNode.hasError`. La extracción validaba únicamente la forma de esas colecciones. Los fingerprints confiaban en cualquier objeto truthy y el conjunto de lenguajes estructurales se derivaba de las configuraciones declaradas, no de las gramáticas cargadas. |
| Solución implementada | `TreeSitterPlugin` expone los lenguajes con gramática cargada. `analyzeFile()`, `analyzeFileFull()` y `extractCallGraph()` dejan de fabricar resultados vacíos ante extensiones no configuradas, gramáticas ausentes, árboles nulos o errores sintácticos; lanzan errores explícitos y liberan cada árbol mediante `finally`. `PluginRegistry` captura los errores de análisis, call graph y resolución de imports y expone `null` como ausencia de resultado, manteniendo los contratos tipados de los plugins. `build-fingerprints.mjs` y `prepare-incremental.mjs` derivan la cobertura estructural de `TreeSitterPlugin.getLoadedLanguages()`, no de la mera declaración de configuraciones, para impedir que un grammar WASM no cargado se considere evidencia estructural. Core convierte resultados nulos o excepciones en fingerprints content-only, tanto al crear la línea base como al analizar cambios, de modo que la comparación conservadora clasifica cualquier contenido modificado como STRUCTURAL. La extracción completa recibe el resultado nulo y lo registra como failed. |
| Criterios de aceptación | Una gramática configurada cuya carga falla no produce análisis estructural válido; un árbol con `hasError` no produce estructura ni call graph exitosos; los árboles se liberan aunque falle la extracción; el conjunto de lenguajes estructurales contiene sólo gramáticas cargadas; el registro expone `null` ante fallos del parser; una línea base o análisis incremental sin parser válido queda como content-only y un cambio de contenido se clasifica STRUCTURAL, nunca COSMETIC. |
| Pruebas | Añadidos casos para extensiones no soportadas, gramática configurada no cargable y sintaxis inválida en `analyzeFile()`/`analyzeFileFull()`/`extractCallGraph()`; pruebas del registro para traducir fallos a `null`; casos de fingerprints para excepción del parser durante creación de línea base y durante análisis incremental; y caso de extracción completa que confirma que un resultado `null` se registra como failed. Las suites Vitest de Core y Plugin aprobaron dentro de la validación local comunicada por el usuario el 2026-12-28. |
| Evidencia | Commits de implementación y pruebas: `f3c456e888097be9f5572c8717615efa1ba9b8eb`, `4d8fa4a91ebe3fe15bf9f8762ce66cf19d6f5015`, `3a5c34d36fb9922231e90fc95fd7eac7b4b55e2f`, `a792594687bdfc8a5adb8be7d0e5450368daf6b3` y commits de regresiones registrados en el historial. Validación local comunicada por el usuario el 2026-12-28 mediante `node scripts/validate.mjs`: código de salida 0; las suites Vitest de Core y Plugin aprobaron dentro del total de 2.263 pruebas aprobadas, 21 omitidas y 0 fallidas. |
| Estado por hallazgo | #419: [CORREGIDO]. |
| Estado | [CORREGIDO] La validación de desarrollo local aprobó las suites Vitest de Core y Plugin, incluidas las regresiones de Tree-sitter, fingerprints y extracción. CI y QA independiente quedan pendientes de sus ciclos globales. |
| Revisión QA | Pendiente |

La API estricta conserva la distinción `unsupported`/`failed`; las APIs de `TreeSitterPlugin` propagan la indisponibilidad o el error mediante excepción y `PluginRegistry` lo representa como `null`, sin convertirlo en un resultado estructural válido. La validación local integral comunicada el 2026-12-28 aprobó las suites de desarrollo. CI y QA independiente permanecen pendientes de sus ciclos globales.


### 6.25. Liberación garantizada de recursos WASM en pruebas Dart y Swift (#463 y #464)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-463-464 |
| Hallazgos de origen | #463 — los tests del extractor Dart liberaban parser y tree después de las aserciones, sin protección ante excepciones; #464 — los helpers Swift ejecutaban `setLanguage()` y `parse()` antes de entrar en el bloque `try/finally`. |
| Prioridad original | P2 para ambos hallazgos. |
| Componente | `packages/core/src/plugins/extractors/__tests__/dart-extractor.test.ts` y `swift-extractor.test.ts`. |
| Causa raíz | El teardown de Dart dependía de alcanzar las instrucciones finales de cada test. En Swift, la inicialización del parser y el parseo ocurrían fuera del alcance protegido por `finally`. |
| Solución implementada | Dart registra cada parser y tree creado y los libera desde `afterEach`, incluso si falla una aserción; si `setLanguage()`, `parse()` o la obtención de la raíz lanza, el helper libera inmediatamente los recursos parciales. Swift concentra creación, configuración, parseo y callback de análisis en `withParsed()`; el `finally` anidado libera el parser aunque falle la liberación del tree. |
| Criterios de aceptación | Los recursos se liberan ante aserciones fallidas y excepciones de inicialización, parseo o extracción; ningún test depende de alcanzar manualmente instrucciones de cleanup al final del caso. |
| Pruebas | Suites específicas Dart y Swift: 2 archivos, 91 tests aprobados. Suite completa Core: 52 archivos, 1.133 tests aprobados y 1 omitido. Build TypeScript (`tsc`) completada correctamente. |
| Evidencia | Commits `6cce8fb3fe6e736645425505a554eb4717c64fcf` y `9d799e4491c27c6006c5e12414e6af2a6ed36566` (Dart); `cbaf89a52b5d3b97a25f59133a5dc07455c7ee3b` y `d458c4b018ba83e4b8ae59d611549a9c76bc2662` (Swift). Validación local ejecutada sobre HEAD `f4853267eeef5809fd718715b478275dc4749e56`. |
| Estado por hallazgo | #463: [CORREGIDO]; #464: [CORREGIDO]. |
| Estado | [CORREGIDO] Validación técnica local completada (build y suites aprobadas); QA independiente y CI global pendientes. |
| Revisión QA | Pendiente |

La corrección afecta al teardown de las suites de prueba, no cambia el comportamiento de los extractores en producción. Las suites Dart/Swift y la suite completa Core, junto con el build TypeScript, pasaron localmente. La remediación queda técnicamente validada; el cierre definitivo requiere QA independiente y CI global.

### 6.26. Contrato de runtime y validación de módulos WASM Dart/Swift (#465, #466, #467, #469 y #470)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-465-466-467-469-470 |
| Hallazgos de origen | #465 — la receta Dart no fija `tree-sitter-cli` y mantiene una discrepancia ISC/MIT; #466 y #469 — los manifiestos Dart/Swift declaran ABI `web-tree-sitter ^0.26` frente al runtime de Core `^0.27.3`; #467 y #470 — falta validación semántica independiente acreditada para ambos módulos WASM. |
| Prioridad original | P2 para todos los hallazgos. |
| Componente | `packages/tree-sitter-dart-wasm/BUILD.md`, `packages/tree-sitter-dart-wasm/package.json`, `packages/tree-sitter-swift-wasm/BUILD.md`, `packages/tree-sitter-swift-wasm/package.json` y suites Dart/Swift de Core. |
| Causa raíz | La documentación de los paquetes conservaba un contrato de runtime anterior al usado por Core; la receta Dart instalaba `tree-sitter-cli@latest`; las suites cargaban las gramáticas con web-tree-sitter, pero no invocaban además el validador WebAssembly del runtime Node. |
| Solución implementada | Fijar la receta Dart en `tree-sitter-cli@0.26.9`; alinear manifiestos y documentación de ambos paquetes con `web-tree-sitter@0.27.3`; añadir a las suites una validación independiente mediante `WebAssembly.compile()`. Las pruebas existentes siguen cargando cada gramática con `Language.load()` y ejercitando el parseo real mediante Core. |
| Criterios de aceptación | Las declaraciones ABI coinciden con el runtime bloqueado por Core; ambos módulos pasan la validación WebAssembly del motor Node; las gramáticas se cargan y producen resultados de extracción con web-tree-sitter 0.27.3; la receta Dart no depende de una versión flotante de CLI. |
| Pruebas | Tests Dart y Swift ejecutaron `WebAssembly.compile()`; las suites específicas pasaron 91/91 tests. `Language.load()` y el parseo real quedaron cubiertos por esas mismas suites. Build TypeScript (`tsc`) completada y suite completa Core: 1.133 aprobados, 1 omitido. |
| Evidencia | Commits `254fbddcbae449024e752f08f08ad8edd7a3748f` y `e3c5d0531e749ac1eae7ee9c634ac0e1fd8a9507` (manifiestos); `59d6ea6205424d080f87d983ce77c2417869b197` y `76ea06af080706306de82eed89de31f0124151cc` (recetas/documentación); `14dd38da4ffe7bc9ca9736326b23ee9e8472871c`, `9d799e4491c27c6006c5e12414e6af2a6ed36566`, `eba398ac96e8634e535a41168fa20c9c0d12e631` y `d458c4b018ba83e4b8ae59d611549a9c76bc2662` (validación WASM y teardown); `65a8829b82609337ed3b1168a0661fd0a6ebc883` y `f4853267eeef5809fd718715b478275dc4749e56` (acceso tipado a WebAssembly en tests). Validación local sobre HEAD `f4853267eeef5809fd718715b478275dc4749e56`. |
| Estado por hallazgo | #465: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #466: [CORREGIDO]; #467: [CORREGIDO]; #469: [CORREGIDO]; #470: [CORREGIDO]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] Validación técnica local completada para ABI, compilación WASM y parseo. #465 permanece parcialmente abierto por la discrepancia de licencia ISC/MIT, que requiere evidencia upstream; #468 sigue separado y pendiente porque la procedencia del WASM Swift distribuido no se reproduce todavía desde la fuente fijada. QA independiente y CI pendientes. |
| Revisión QA | Pendiente |

La compilación con `WebAssembly.compile()` acredita la validación del módulo por el motor WebAssembly de Node, mientras que `Language.load()` y los tests de extracción comprueban su compatibilidad con el runtime Tree-sitter. Estas verificaciones no resuelven la procedencia del artefacto Swift ni la discrepancia legal del paquete Dart. No se declara cerrado el conjunto mientras permanezcan esas limitaciones.


### 6.27. Contratos de navegación, identidad incremental y precedencia de clasificación (#479, #480, #481 y #483)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-479-480-481-483 |
| Hallazgos de origen | #479 — los criterios de validación de UA-CON-001 omiten los diez escenarios A1–A10 de las proyecciones globales; #480 — la normalización de nombres cualificados colapsa el carácter literal `#` con `.` en la identidad incremental; #481 — las reglas locales de repositorio pueden imponerse a evidencia semántica de mayor precedencia; #483 — el parser/aplicador de capas LLM acepta prefijos vacíos y coincidencias de ruta sin límite de segmento. |
| Prioridad original | P2 para los cuatro hallazgos. |
| Componente | `docs/engineering/specs/UA-CON-001_Contrato_Filtros_Navegacion_Grafo.md`; `skills/understand/validate-incremental-symbols.mjs` y `tests/skill/understand/test_symbol_evidence_matrix.test.mjs`; `packages/core/src/analyzer/architecture-classifier.ts` y su suite; `packages/core/src/analyzer/layer-detector.ts` y su suite. |
| Causa raíz | UA-CON-001 limita el criterio cuantitativo a los escenarios 4.1–4.5; el comparador convierte `#` en `.` al resolver nombres; el clasificador aplica reglas de repositorio antes de inferir responsabilidad semántica; y el detector usa `startsWith()`/búsqueda de subcadena sin validar prefijos ni límites de segmentos. |
| Solución implementada | UA-CON-001 exige explícitamente los 34 escenarios 4.1–4.5 y los diez A1–A10 de 4.6 (44 en total). El comparador conserva `#` como carácter literal y mantiene únicamente la normalización de separadores `::`. El clasificador prioriza evidencia semántica; las reglas locales quedan como fallback frente a evidencia desconocida o señales genéricas de extensión/tipo, conservando los overrides de contenedor expresamente justificados. El detector normaliza y filtra prefijos vacíos, absolutos, de traversal o malformados, y compara segmentos completos para evitar falsos positivos entre nombres de directorio similares. |
| Criterios de aceptación | La matriz de UA-CON-001 incluye todos los escenarios y las diez invariantes sin afirmar que estén ejecutados; `#run` y `.run` permanecen identidades distintas; una regla local no sustituye una clasificación semántica válida, pero puede completar evidencia desconocida o genérica; prefijos vacíos/inseguros no asignan archivos y un prefijo sólo coincide en límites de segmento. |
| Pruebas | Validación local en Windows completada el 2026-12-28. Build: `pnpm -r --if-present run build` — 6 de 7 proyectos ejecutaron build; TypeScript, Vite, Dashboard y Viewer completaron correctamente. Regresión de identidad/cobertura: `pnpm exec vitest run tests/skill/understand/test_symbol_evidence_matrix.test.mjs` — 135/135 aprobadas. Clasificador y detector: `pnpm exec vitest run --config (Resolve-Path packages/core/vitest.config.ts).Path --root packages/core src/analyzer/architecture-classifier.test.ts src/__tests__/layer-detector.test.ts` — 24/24 aprobadas (12 por suite). Contrato UA-CON-001: 44/44 escenarios y 10/10 invariantes comprobados. `git diff --check` terminó sin errores. |
| Evidencia | Commits remotos: `fc6d4a64ca250613549cb40803d97f64bd4084fa` (UA-CON-001); `9af90441a9d157642407eff98c0e00cc4e770ea8` y `32895a357178bd92788dd1a40a7465e8b7aff3ed` (identidad incremental); `241c594bf07c067c243bb66f58eb89947ad80e83`, `a8acc2b8af33b12daad746d07b8e7a9dd971606c` y `835daaa4759948a1c7c254cbd3ac6c6eaf1ac233` (clasificación); `152087b482a4cc274da07ef23bb58305ab8601ef`, `ed1b8ede626c0eb21d63d66a23c28f09142429fd`, `a96f2ef174c648b3d4f51e0071030021bc9dd8b9`, `d84ec365ded322178b4043484a7a3bd418789207` y `f370316335edd852dbba75c960b5e2bf3fd9725d` (capas LLM y pruebas). Validación local Windows del 2026-12-28: build de workspace correcto; suites focalizadas 159/159 aprobadas (135 de `test_symbol_evidence_matrix`, 12 de `architecture-classifier` y 12 de `layer-detector`); contrato UA-CON-001 con 44 escenarios y 10 invariantes; `git diff --check` sin errores. Vite/Rolldown emitió advertencias de `configLoader: native`, tamaño del chunk ELK y directiva `use no memo`; no bloquearon el build. |
| Estado por hallazgo | #479: [CORREGIDO]; #480: [CORREGIDO]; #481: [CORREGIDO]; #483: [CORREGIDO]. |
| Estado | [CORREGIDO] **Validación técnica local completada**: build correcto, 159/159 pruebas focalizadas aprobadas, 44/44 escenarios y 10/10 invariantes del contrato comprobados, `git diff --check` sin errores. CI global y revisión independiente de QA pendientes; no se declara cerrada la remediación. |
| Revisión QA | Pendiente |

El hallazgo #482 no se incorpora a este bloque: el informe le atribuye tanto el defecto de reparación ELK de hijos huérfanos anidados como el defecto de prefijos del detector de capas. Se mantiene separado hasta reconciliar esa colisión de trazabilidad; no se modifica UA-VAL-005.


### 6.28. Reparación recursiva de referencias parentId en jerarquías ELK (observación A.69)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-ELK-NESTED-PARENT |
| Hallazgo de origen | Observación de A.69 sobre referencias `parentId` huérfanas en niveles anidados. No se asigna #482: ese identificador corresponde en el catálogo principal al defecto de prefijos vacíos del detector de capas LLM. |
| Prioridad | P2 provisional; confirmar al reconciliar el catálogo de hallazgos. |
| Componente | `packages/dashboard/src/utils/elk-layout.ts` y `packages/dashboard/src/utils/__tests__/elk-layout.test.ts`. |
| Causa raíz | La validación de referencias se limitaba a comprobar valores truthy y no rechazaba una referencia explícita vacía; además, la reparación debía propagarse a descendientes dependientes. |
| Solución implementada | Validar referencias `parentId` en todos los niveles, rechazar referencias explícitas vacías y eliminar descendientes cuya referencia dependa de un nodo descartado. Los extremos de aristas se validan contra los nodos retenidos. |
| Criterios de aceptación | Se eliminan huérfanos anidados, descendientes dependientes y aristas hacia nodos descartados; se conservan hijos válidos; una referencia explícita vacía se considera inválida. |
| Pruebas | El commit `e62f59d111782b6276b0d1697765ad1e3968d22b` incorpora la regresión para `parentId: ""` y descendiente dependiente, además de la reparación. La suite completa Dashboard comunicada previamente (48 archivos, 390 aprobadas, 2 omitidas) precede a esta regresión y no se atribuye a ella. La nueva prueba focalizada queda pendiente de ejecución. |
| Evidencia | Implementación y regresiones en `e62f59d111782b6276b0d1697765ad1e3968d22b`; evidencia previa de suite general conservada con su alcance temporal. |
| Estado por hallazgo | Observación A.69: [IMPLEMENTADO - VALIDACIÓN FOCALIZADA PENDIENTE]. #482 permanece reservado al detector de capas LLM. |
| Estado | [IMPLEMENTADO - VALIDACIÓN FOCALIZADA PENDIENTE] La regresión añadida no se ha ejecutado todavía. CI y QA independiente pendientes. |
| Revisión QA | Pendiente |

La numeración #482 no se reutiliza para este defecto ELK: el catálogo principal la asigna al detector de capas LLM. La asignación de un ID independiente requiere reconciliar el inventario de hallazgos; mientras tanto, se mantiene trazabilidad a la observación A.69 sin duplicar el identificador.
### 6.29. Referencia de tipos de diseño en las Skills de consulta (#476)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-476 |
| Hallazgo de origen | #476 — las Skills de consulta omiten los seis tipos de nodo de diseño declarados por el esquema vigente. |
| Prioridad original | P3. |
| Componente | `marketplace/plugins/understand-anything/skills/understand-chat/SKILL.md`, `understand-diff/SKILL.md`, `understand-explain/SKILL.md` y `understand-onboard/SKILL.md`; referencias de contraste `packages/core/src/types.ts`, `docs/engineering/specs/UA-CON-005_Contrato_Esquema_Grafo_Conocimiento.md` y `agents/knowledge-graph-guide.md`. |
| Causa raíz | Las cuatro Skills mantenían una taxonomía de nodos anterior a la incorporación de grafos Figma y no describían el discriminador opcional `kind`. |
| Solución implementada | Añadir `kind?: "codebase" | "knowledge" | "design"` a la descripción de la raíz del grafo, enumerar `page`, `screen`, `component`, `componentSet`, `instance` y `token`, y aclarar que `kind` orienta la interpretación pero deben comprobarse los tipos realmente presentes. |
| Criterios de aceptación | Las cuatro Skills enumeran los seis tipos de diseño sin alterar las familias de código, no-code, dominio y conocimiento; describen `kind` como opcional y no presuponen que todos los tipos estén presentes en cada grafo. |
| Pruebas | Comparación estática de las cuatro referencias con `NodeType` y UA-CON-005; validación Markdown pendiente en el checkout local. |
| Evidencia | Actualización documental incorporada en el mismo commit que este registro. No se modifican código de producto ni UA-VAL-005. |
| Estado por hallazgo | #476: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] Implementación documental remota incorporada; validación local pendiente. |
| Revisión QA | Pendiente |

La referencia de las Skills queda alineada con la taxonomía de 27 tipos de Core y el contrato UA-CON-005. La presencia de `kind` no sustituye la inspección de los tipos concretos del grafo.


### 6.30. Reconciliación de planes de ingeniería y registros operativos (#474 y #475)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-474-475 |
| Hallazgos de origen | #474 — UA-IMP-001 mantenía todas sus fases pendientes pese a existir implementación y pruebas; #475 — UA-IMP-003 permanecía en el catálogo de ingeniería aunque documenta una migración específica a TP-MONOREPO. |
| Prioridad original | P3 para ambos hallazgos. |
| Componente | `docs/engineering/plans/UA-IMP-001_Plan_Implementacion_Exploracion_Global_Simbolos.md`, `docs/engineering/README.md`, `docs/operations/README.md`, `docs/operations/UA-IMP-003_Plan_Cierre_Migracion_TP_MONOREPO.md` y la referencia en `marketplace/plugins/understand-anything/skills/repository-guide/SKILL.md`. |
| Causa raíz | UA-IMP-001 no se había reconciliado con la implementación que ya existía en App, store y GraphView. UA-IMP-003 se clasificó por su identificador IMP y ubicación histórica, no por su propósito operativo específico de integración. |
| Solución implementada | UA-IMP-001 pasa a estado `in-progress`; las fases 1–4 registran implementación presente, sin atribuir ejecución de pruebas, y la fase 5 permanece pendiente. UA-IMP-003 se traslada a `docs/operations/`, con índice operativo; se retira del índice de ingeniería y se actualiza la referencia de repository-guide. |
| Criterios de aceptación | El estado de UA-IMP-001 distingue implementación existente de validación no ejecutada. UA-IMP-003 conserva ID, contenido y trazabilidad en una ubicación fuera de `docs/engineering/`; los índices y enlaces vigentes apuntan a la nueva ruta. |
| Pruebas | Inspección estática de App, store, GraphView y store.functions.test.ts; pruebas no ejecutadas. Comprobación de rutas y referencias Markdown pendiente en el checkout local. |
| Evidencia | Cambios documentales agrupados en un único commit remoto; no se modifica UA-VAL-005 ni código de producto. |
| Estado por hallazgo | #474: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #475: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] Implementación documental remota incorporada; validación local pendiente. |
| Revisión QA | Pendiente |

La actualización de UA-IMP-001 no declara conformes sus criterios de aceptación ni sustituye la ejecución de la matriz de pruebas. UA-IMP-003 conserva su contenido histórico y su destino TP-MONOREPO explícito, pero deja de figurar como especificación de ingeniería portable.


### 6.31. Protección de evidencia pública y estructura de la matriz de compatibilidad (#477 y #486)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-477-486 |
| Hallazgos de origen | #477 — UA-VAL-003 publicaba detalles de plan/cuota y una ruta local identificable; #486 — dos registros de plataforma estaban concatenados mediante una secuencia literal `\\n` en una fila Markdown. |
| Prioridad original | P2 para #477; P3 para #486. |
| Componente | `docs/validation/UA-VAL-003_Registro_Compatibilidad_Plataformas_IA.md`. |
| Causa raíz | La evidencia conservó detalles de cuenta y rutas del entorno de prueba que no eran necesarios; además, una secuencia escapada sustituyó el salto de línea real entre dos filas de la matriz. |
| Solución implementada | Se retiraron nombres de planes, porcentajes y fechas/horas de restablecimiento, cifras de consumo de cuotas y rutas locales/variables de perfil. Los bloqueos se expresan como límites de uso del proveedor. Se restauró el salto de línea Markdown entre DeepSeek Harness y Claude Code. |
| Criterios de aceptación | UA-VAL-003 no expone planes contratados, saldos, tiempos de restablecimiento ni rutas locales identificables; conserva la evidencia técnica; y cada plataforma de la matriz ocupa una fila Markdown independiente. |
| Pruebas | Inspección textual y comprobación automática de patrones de cuenta, cuota y rutas; comprobación de separación de filas. Markdownlint aprobado por el usuario el 2026-12-28: 118/118 archivos validados, 0 pendientes y 0 incidencias. |
| Evidencia | UA-VAL-003 actualizado; UA-VAL-005 registra el cierre de #486 en el anexo A.108. UA-VAL-001 y UA-VAL-004 revisados sin datos equivalentes de cuenta o rutas locales identificables. |
| Estado por hallazgo | #477: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #486: [CORREGIDO]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] #477 conserva validación pendiente. #486 queda [CORREGIDO]: las filas DeepSeek Harness y Claude Code son independientes y markdownlint aprobó los 118 archivos del alcance. |
| Revisión QA | Pendiente |

Los límites de uso permanecen documentados como bloqueos externos, sin atribuirlos a incompatibilidades del plugin. La corrección de la matriz no altera los resultados técnicos de ninguna plataforma.


### 6.32. URL canónica del esquema de benchmark (#478)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-478 |
| Hallazgo de origen | #478 — el productor y los esquemas de benchmark publicaban una URL de esquema perteneciente a un repositorio ajeno. |
| Prioridad original | P2. |
| Componente | `scripts/lib/large-repo-benchmark.mjs`; esquemas `docs/benchmarks/large-repo-report-1.0.0.schema.json` y `large-repo-report-1.1.0.schema.json`; muestra `docs/benchmarks/samples/understand-anything-pr587-full-sample.json`; prueba `benchmarks/tests/test_large_repo_report_schema.test.mjs`. |
| Causa raíz | El identificador y la constante de publicación conservaron el propietario y repositorio anteriores después de la migración de la fuente de verdad. |
| Solución implementada | Se actualizó `REPORT_SCHEMA_URL`, los campos `$id` y `properties.schemaUrl.const` de ambas versiones y `schemaUrl` de la muestra histórica a `EQ-LABS-TECH/understand-anything`, conservando sus versiones. Se añadieron pruebas de consistencia entre productor, esquemas y muestra. |
| Criterios de aceptación | El productor 1.1.0 apunta al esquema canónico 1.1.0; cada esquema tiene `$id` y `schemaUrl` idénticos; la muestra 1.0.0 referencia el esquema 1.0.0; ninguna referencia de estos artefactos apunta al repositorio anterior. |
| Pruebas | Añadidas pruebas Vitest para ambas versiones, la muestra histórica y la constante exportada del productor. Ejecución local pendiente. |
| Evidencia | Actualización de productor, esquemas, muestra y regresión automatizada incorporadas en un único commit remoto. |
| Estado por hallazgo | #478: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] Implementación y pruebas incorporadas en remoto; ejecución local, CI y QA independiente pendientes. |
| Revisión QA | Pendiente |

La muestra histórica conserva el contrato 1.0.0 y los informes nuevos continúan utilizando 1.1.0. El cambio corrige la procedencia de las referencias sin alterar la estructura ni la semántica de los esquemas.


### 6.33. Aislamiento de directorios de datos UA frente a enlaces simbólicos (#176)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-176 |
| Hallazgo de origen | #176 — la raíz de persistencia y sus consumidores podían seguir enlaces simbólicos hacia directorios o archivos fuera del proyecto. |
| Prioridad original | P2. |
| Componente | Core persistence y generations; hooks PostToolUse/SessionStart; Skills Figma y helpers de merge; Skills Python de dominio y conocimiento. |
| Causa raíz | La selección de `.ua`/`.understand-anything` confiaba en `existsSync()` o `Path.is_dir()`, y las rutas derivadas se leían o escribían sin inspeccionar los componentes ni comprobar su destino físico. |
| Solución implementada | Core y Hooks validan la raíz física del proyecto, restringen cada ruta al interior del directorio UA seleccionado y rechazan symlinks en todos sus componentes. Generaciones y Figma consumen esos resolvers. Los parsers Python de dominio y los scripts de merge de batches/subdominios validan raíz, `intermediate/`, archivos descubiertos y entradas explícitas mediante `skills/ua_data_path.py`. |
| Criterios de aceptación | Un `.ua` o `.understand-anything` enlazado externamente se rechaza antes de leer o escribir; también se rechazan enlaces en `generations/`, directorios de generación, `latest.json`, archivos de grafo/manifiesto y archivos de lote; los directorios regulares internos y la compatibilidad legacy siguen funcionando. |
| Pruebas | Validación integral local en Windows, 2026-12-28: `pnpm run validate` terminó con código 0. Core: 52 archivos, 1.189 aprobadas y 4 omitidas; `persistence.test.ts` registró 30 aprobadas y 1 omitida. Dashboard: 38 archivos, 323 aprobadas y 2 omitidas. Viewer: 15 aprobadas y 2 omitidas. MCP: 29/29 aprobadas. Plugin: 32 archivos aprobados, 705 aprobadas y 13 omitidas. Las suites del plugin incluyen Hooks `ua-data-path` (4/4) y Figma `figma-data-dir` (2/2). Python focalizado: 130 ejecutadas, 121 aprobadas, 9 omitidas y 0 fallidas. |
| Evidencia | Implementación incorporada en los commits históricos indicados en esta unidad. Validación integral local comunicada el 2026-12-28: build y suites del plugin aprobados (`pnpm run validate`, código 0); Core 1.189/4 omitidas, Dashboard 323/2, Viewer 15/2, MCP 29/0 y Plugin 705/13. Python focalizado: 130 ejecutadas, 121 aprobadas, 9 omitidas, 0 fallidas. Los tests de symlink condicionados por plataforma y las demás omisiones permanecen omitidos; no se infiere cobertura sobre ellos. El checkout Windows no ejecuta los casos que requieren crear symlinks cuando el sistema devuelve `WinError 1314`. |
| Estado por hallazgo | #176: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] Build y suites integrales de desarrollo aprobados; Python focalizado 121 aprobadas/9 omitidas. No se declara cerrada: permanecen pendientes los escenarios de symlink no ejecutables en Windows. CI y QA independiente quedan reservados para los cierres globales. |
| Revisión QA | Pendiente |

Las pruebas omitidas se contabilizan como omitidas, no como aprobadas. La ejecución Windows no valida los escenarios protegidos por `process.platform !== 'win32'`; el resultado Python tampoco permite atribuir las ocho omisiones a una causa concreta sin el desglose individual. La validación reduce la lectura/escritura accidental fuera del proyecto, pero no elimina todas las carreras TOCTOU posibles en plataformas sin primitivas portables equivalentes a `openat()`; esa limitación debe considerarse durante QA.


### 6.34. Identidad compuesta, unicidad de nodos y tokens Figma (#12, #13 y #14)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-012-014 |
| Hallazgos de origen | #12 — colisiones de claves compuestas al comparar nodos/aristas; #13 — el esquema permitía IDs de nodos duplicados y extremos de arista vacíos; #14 — nombres Figma distintos podían generar el mismo ID de token. |
| Prioridad original | P2 para los tres hallazgos. |
| Componente | Core schema y comparación de generaciones local/remota; Dashboard Viewer; `scripts/compare-knowledge-graphs.mjs`; extracción de tokens Figma. |
| Causa raíz | Las identidades se construían concatenando campos con `|`, los mapas sobrescribían entradas paralelas y los IDs de token dependían únicamente de un slug normalizado. El esquema no imponía unicidad ni contenido no vacío en los identificadores. |
| Solución implementada | Las claves compuestas usan serialización de tuplas JSON. Los comparadores agrupan valores por identidad y conservan aristas paralelas con metadatos distintos. El Dashboard usa `graphEdgeIdentityKey()` para deduplicar y generar IDs de aristas sin colisiones por delimitadores, conservando metadatos distintos. El comparador de informes incluye el contenido normalizado de la arista. El esquema rechaza IDs vacíos/blancos, detecta duplicados en validación estricta y `validateGraph` conserva el primer nodo y descarta duplicados. Los IDs de token incluyen la clave publicada codificada y un fallback para slugs vacíos. |
| Criterios de aceptación | No hay colisiones por delimitadores en nodos/aristas; las aristas paralelas con metadatos diferentes se reflejan como cambio; los IDs de nodos son únicos y no vacíos; source/target no pueden estar vacíos; estilos Figma con nombres normalizados iguales conservan IDs distintos. |
| Pruebas | Validación focalizada previa: Core 113/113, Dashboard `graph-edge-identity.test.ts` 3/3 y comparador raíz 6/6; Viewer 15 aprobadas/2 omitidas y Figma merge helpers 2 omitidas. Validación integral adicional el 2026-12-28: `pnpm run validate` terminó con código 0; Core 1.189 aprobadas/4 omitidas, Dashboard 323/2, Viewer 15/2, MCP 29/0 y Plugin 705/13, sin fallos. La suite completa confirma la ejecución de los contratos Core y Dashboard dentro de sus paquetes; las omisiones de Viewer/Figma siguen contabilizadas aparte y no se presentan como aprobadas. |
| Evidencia | Implementación y regresiones incorporadas en los commits de la rama, incluido `f2c7acb5d5722cea78887ca36a13e9a90c003504`. Validación comunicada desde Windows el 2026-12-28, con checkout sincronizado en `f6efc4bf3ceba30551aad2e98abca4a004cb1dfd`: Core 113/113; Dashboard 3/3; Viewer 15 aprobadas y 2 omitidas; Figma merge helpers 2 omitidas; comparador 6/6. Los intentos iniciales con `node --test` para Figma y comparador fueron invocaciones incorrectas porque ambos archivos importan API de Vitest; Figma se reintentó con Vitest y sus dos pruebas quedaron omitidas por plataforma, y el comparador se reejecutó con Vitest y aprobó 6/6. `git diff --check` terminó sin error; `git status --short` mostró solo los tres archivos no rastreados preexistentes, que se conservaron; HEAD local y remoto coincidían en `f6efc4bf`. |
| Estado por hallazgo | #12: [CORREGIDO]; #13: [CORREGIDO]; #14: [CORREGIDO]. |
| Estado | [CORREGIDO] La validación focalizada y la suite integral local de desarrollo aprobaron los contratos de identidad compuesta, unicidad de nodos y tokens Figma. Las omisiones de Viewer/Figma corresponden a escenarios de symlink ajenos a los criterios de estos tres hallazgos y se conservan como omitidas. CI y QA independiente quedan reservados para sus cierres globales. |
| Revisión QA | Pendiente |

Los cambios de metadatos en aristas paralelas se presentan como diferencias del conjunto asociado a la misma tupla de extremos/tipo; no se colapsan ni se sobrescriben silenciosamente.


### 6.35. Endurecimiento de workflows y procedencia del analizador (#7, #10, #443 y #444)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-007-010-443-444 |
| Hallazgos de origen | #7 — acciones y permisos de workflows; #10 — transformación de branch protection omitía apps en dismissal restrictions; #443 — storage branch podía coincidir con source/default branch; #444 — manifiestos no identificaban el commit exacto del analizador. |
| Prioridad original | P2 para los cuatro hallazgos. |
| Componente | Workflows CI, Pages, generación de grafos y bloqueo de ramas; plantilla normativa; manifiestos de generación, dashboard, viewer y MCP. |
| Causa raíz | Acciones referenciadas por tags mutables; permiso de escritura documentado de forma ambigua; payload de protección reconstruido sin preservar apps; ausencia de una barrera entre source/default branch y storage branch; provenance registraba versión del analizador, pero no su commit exacto. |
| Solución implementada | Acciones externas fijadas a SHA completos. Permisos de lectura a nivel workflow y escritura limitada al job generador; checkout de source/analyzer sin persistir credenciales. La generación valida formato y separación de storage branch respecto de source/default. El payload de branch protection se construye con helper probado y conserva users/teams/apps en dismissal, bypass y restrictions. Cada generación nueva registra y valida `analyzerCommitSha`, obtenido del checkout real del analizador; dashboard, viewer y MCP lo exponen. Manifiestos históricos sin ese campo siguen siendo legibles y se identifican como legacy. |
| Criterios de aceptación | No quedan referencias de acciones a tags en workflows cubiertos; no se puede publicar en source/default branch; el payload conserva apps; los manifiestos nuevos contienen SHA completo de 40/64 caracteres; SHA inválidos se rechazan; las generaciones históricas previas siguen accesibles. |
| Pruebas | Validación focalizada adicional en el tip `4edb92bab42b69468be3a0ed327f595043b04fd1`: `branch-protection-payload.test.mjs` 2/2; `generation-pipeline.test.mjs` 3/3; `generations.test.ts` 23 tests, 21 aprobados y 2 omitidos; `remote.test.ts` 18/18. Total de estas superficies: 44 aprobadas, 2 omitidas y 0 fallidas. La suite integral `pnpm run validate` terminó además con código 0; Core 1.189/4 omitidas y Plugin 705/13, sin fallos. |
| Evidencia | Implementación y pruebas agrupadas en los commits de la rama. Validación local adicional en el tip `4edb92bab42b69468be3a0ed327f595043b04fd1`: 44 aprobadas y 2 omitidas en las cuatro superficies focalizadas; suite integral `pnpm run validate` con código 0. La consulta de Actions para el evento `push` del tip `4edb92ba` devolvió cero ejecuciones. La API de rulesets devolvió `[]`; la consulta de protección clásica de ramas respondió 403 (`Resource not accessible by integration`). Por tanto, la protección efectiva de la rama de almacenamiento no pudo verificarse. El token de generación conserva `contents: write` a nivel de repositorio: el job valida el destino, pero la restricción efectiva depende de reglas de protección no verificadas mediante esta integración. |
| Estado por hallazgo | #7: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #10: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #443: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #444: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] **Validación local completada**: 40 pruebas aprobadas, 2 omitidas y 0 fallidas. El riesgo residual de `contents: write` a nivel de repositorio permanece abierto porque no se pudo verificar la protección efectiva de ramas. CI y QA independiente pendientes. |
| Revisión QA | Pendiente |

El commit del analizador acredita exactamente el código que produjo cada grafo nuevo; no se infiere desde una etiqueta o rama mutable.


### 6.36. Aislamiento de sidecars en Dashboard por grafo seleccionado (#6)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-006 |
| Hallazgo de origen | #6 — los endpoints de `config.json`, `meta.json`, `diff-overlay.json` y `domain-graph.json` buscaban sidecars independientemente del `knowledge-graph.json` seleccionado. |
| Prioridad original | P2. |
| Componente | Middleware de datos de Dashboard en `packages/dashboard/vite.config.ts`. |
| Causa raíz | `graphFileCandidates()` recorría `GRAPH_DIR`, `process.cwd()` y el directorio ancestro para cada archivo. Un grafo de un proyecto podía combinarse con metadatos de otro proyecto o de otro directorio UA. |
| Solución implementada | Se mantiene el fallback multi-raíz exclusivamente para localizar el grafo principal. Los cuatro endpoints laterales derivan su única ruta de `path.dirname(knowledgeGraphSeleccionado)`, igual que `code-lessons.json`. Sin sidecar junto al grafo: configuración usa defaults; los demás endpoints responden 404. |
| Criterios de aceptación | Con grafo en `.ua` y sidecars obsoletos en `.understand-anything`, sólo se sirven los del directorio seleccionado; si faltan allí, nunca se recuperan desde el directorio alternativo. |
| Pruebas | `vite-generations.test.ts`: 6/6 aprobadas; `vite-lessons-scope.test.ts`: 2/2 aprobadas. La segunda prueba cubre 404 sin lecciones junto al grafo seleccionado y entrega exclusiva de las lecciones del proyecto seleccionado cuando existen. |
| Evidencia | Validación local focalizada comunicada el 2026-12-28: Dashboard, 8/8 pruebas aprobadas en los dos archivos. No se reportaron fallos. |
| Estado por hallazgo | #6: [CORREGIDO]. |
| Estado | [CORREGIDO] **Validación local focalizada completada**: 8/8 aprobadas. CI y revisión independiente de QA pendientes para el cierre global. |
| Revisión QA | Pendiente |

El fallback multi-raíz queda limitado a la selección del grafo; no se utiliza para completar datos laterales de otro proyecto.


### 6.37. Privacidad de Markdown y caché de endpoints de datos (#23 y #24)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-023-024 |
| Hallazgos de origen | #23 — imágenes remotas en Markdown se solicitaban automáticamente al renderizar; #24 — respuestas de endpoints protegidos no declaraban política de no caché uniforme. |
| Prioridad original | P2 para ambos hallazgos. |
| Componente | Dashboard `CodeViewer` (Markdown de archivos y lecciones); middleware de Dashboard y servidor Viewer. |
| Causa raíz | El renderer delegaba imágenes externas directamente a `<img>`, provocando conexiones de terceros sin interacción. Los encabezados `Cache-Control` se aplicaban sólo a algunos endpoints, dejando otros datos de proyecto almacenables por navegador o proxy. |
| Solución implementada | Imágenes HTTP(S) requieren interacción explícita para cargarse; las imágenes cargadas usan `referrerPolicy="no-referrer"` y `loading="lazy"`. Se rechazan esquemas no HTTP. Todos los endpoints protegidos aplican `Cache-Control: no-store, private, max-age=0`, `Pragma: no-cache` y `Expires: 0`, incluso ante respuestas 403/404. |
| Criterios de aceptación | El render inicial no crea solicitudes para imágenes externas; imágenes locales siguen visibles; ningún endpoint protegido responde sin los encabezados no-cache. |
| Pruebas | `ExternalMarkdownImage.test.tsx`: 3/3 aprobadas. La suite integral `pnpm run validate` terminó con código 0: Dashboard 38 archivos, 323 aprobadas y 2 omitidas; Viewer 15 aprobadas y 2 omitidas. En Viewer aprobó `marks every protected data endpoint as private and non-cacheable`; las dos omisiones corresponden a pruebas de symlink externo. |
| Evidencia | Validación local focalizada previa: Dashboard/Viewer 18 aprobadas, 2 omitidas. Validación integral posterior, en el tip `4edb92bab42b69468be3a0ed327f595043b04fd1`: Dashboard 323 aprobadas/2 omitidas y Viewer 15 aprobadas/2 omitidas, sin fallos; `ExternalMarkdownImage.test.tsx` aparece en la salida y el test de Viewer que verifica los encabezados no-cache de todos los endpoints protegidos aprobó. El patrón Vitest dedicado de Dashboard incluye TSX. |
| Estado por hallazgo | #23: [CORREGIDO]; #24: [CORREGIDO]. |
| Estado | [CORREGIDO] La suite integral de Dashboard y Viewer aprobó las regresiones de privacidad Markdown y no-cache de endpoints protegidos. Las cuatro omisiones Viewer corresponden a symlink externo y no afectan el criterio de #24; no se cuentan como aprobadas. CI y QA independiente quedan reservados para los cierres globales. |
| Revisión QA | Pendiente |

La carga externa queda bajo decisión explícita del usuario; las respuestas de datos de proyecto no se almacenan en cachés HTTP.


### 6.38. Cuota y eficiencia de lectura de generaciones remotas (#11)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-011 |
| Hallazgo de origen | #11 — el dashboard remoto podía descargar diez generaciones completas y realizar decenas de solicitudes REST; el historial leía manifiestos individualmente y no reutilizaba respuestas. |
| Prioridad original | P2. |
| Componente | Core generations, publicación de grafos, cliente GitHub remoto y herramientas MCP de historial/dashboard/comparación. |
| Causa raíz | El almacenamiento no mantenía un índice consolidado; latest e historial consultaban punteros, directorios y manifiestos por separado; cada lectura creaba solicitudes REST nuevas y los errores 403/429 no explicaban cuándo reintentar. |
| Solución implementada | Publicación y retención mantienen `generations/index.json` con puntero latest y manifiestos. Latest usa índice + grafo; historial usa una solicitud con paginación `limit/before`; comparación reutiliza manifiestos del índice. El dashboard inicial materializa sólo latest y previous; generaciones antiguas se consultan bajo demanda mediante history/compare. El lector mantiene caché de 30 s por URL/credencial, revalida con ETag/Last-Modified y limita entradas. Ante 429 o 403 con cuota agotada, informa `Retry-After`/`X-RateLimit-Reset` y no reintenta inmediatamente. |
| Criterios de aceptación | Nueva publicación y prune actualizan el índice de forma consistente; índices inválidos se rechazan; ramas históricas sin índice mantienen fallback; historial pagina; dashboard no descarga diez grafos; respuestas se reutilizan y revalidan; rate limits no generan reintentos inmediatos ni exponen tokens. |
| Pruebas | Añadidas pruebas del índice local, latest en dos solicitudes, paginación, caché/ETag, rate limit y fallback legacy. Ejecución local pendiente. |
| Evidencia | Cambios de Core, cliente remoto, script de publicación, MCP y plan agrupados en un único commit remoto. UA-VAL-005 permanece intacto. |
| Estado por hallazgo | #11: [CORREGIDO]. |
| Estado | [CORREGIDO] Registro anterior de #11; estado y evidencia vigentes consolidados en §6.49. |
| Revisión QA | Pendiente |

El índice conserva compatibilidad con manifiestos históricos sin `analyzerCommitSha`; ese campo sólo es obligatorio al publicar generaciones nuevas.


### 6.39. Consistencia de exclusiones y enumeración de archivos (#94, #100, #133, #237 y #373)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-094-100-133-237-373 |
| Hallazgos de origen | #94 — patrones Gitignore recursivos; #100 — el extractor de dominio no aplicaba `.understandignore`; #133 — reglas `.gitignore` anidadas; #237 — inclusión de datos persistentes UA en inventarios; #373 — una enumeración Git vacía activaba incorrectamente el walker. |
| Prioridad original | P2 para los cinco hallazgos. |
| Componente | Core `ignore-filter`, `scan-project.mjs`, agente `project-scanner` y extractor Python de contexto de dominio. |
| Causa raíz | Las exclusiones no eran uniformes entre los escáneres. El extractor de dominio aplicaba únicamente `.gitignore`; el escáner Core no excluía por defecto ambos directorios de datos UA; y `enumerateViaGit` confundía una salida vacía válida con un fallo de Git. |
| Solución implementada | El extractor de dominio aplica primero reglas `.gitignore` raíz/anidadas (con negaciones, anclaje y `**`) y después `.understandignore` de UA y raíz; un archivo excluido por Git no se reintroduce mediante una negación de `.understandignore`. Core excluye por defecto `.ua/` y `.understand-anything/`; el agente invoca `--exclude-analysis-data`. Una enumeración Git exitosa devuelve `[]` si no hay archivos, y sólo falla a walker cuando Git falla realmente. |
| Criterios de aceptación | Reglas root/UA y negaciones se aplican al extractor; `**/secrets/**` y reglas anidadas filtran cualquier profundidad; datos UA quedan excluidos por defecto; una lista Git vacía no activa el walker. |
| Pruebas | Regresiones incorporadas para `.understandignore` root/UA/legacy, `**/secrets/**`, `.gitignore` anidados, exclusión de datos UA y enumeración Git vacía. Validación local posterior: `test_scan_project.test.mjs` 43/43; suites Python de domain/knowledge: 16 ejecutadas, 5 omitidas por limitaciones de symlinks en Windows y 0 fallidas. La validación integral del plugin también finalizó correctamente. La evidencia agregada no sustituye una revisión QA criterio por criterio. |
| Evidencia | Validación local del plugin: Core 1.162 aprobadas/4 omitidas; Dashboard 319/2; Viewer 15/2; MCP 18/0; suite Vitest 689 aprobadas/13 omitidas. Los tests dirigidos de scan-project y las suites Python finalizaron sin fallos. Los tests de symlink omitidos no se consideran ejecutados ni aprobados. UA-VAL-005 permanece intacto. |
| Estado por hallazgo | #94: [CORREGIDO]; #100: [CORREGIDO]; #133: [CORREGIDO]; #237: [CORREGIDO]; #373: [CORREGIDO]. |
| Estado | [CORREGIDO] Implementación y validación local integral completadas; revisión QA independiente y CI autorizada pendientes. Los criterios específicos de exclusión y enumeración deben ser confirmados por QA antes de declarar validada o cerrada la remediación. |
| Revisión QA | Pendiente |

La enumeración Git sigue siendo autoritativa cuando termina correctamente, incluso sin rutas; el walker queda reservado para errores reales o ausencia de Git.


### 6.40. Alineación de pruebas y validación local de contratos (#23 y comparación de grafos)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-QA-023-COMPARE |
| Hallazgos de origen | #23 — política de no caché; se relaciona además con la validación de comparación semántica de grafos ya cubierta por las pruebas de infraestructura. |
| Prioridad original | Se conserva la prioridad de los hallazgos de origen. |
| Componente | Pruebas de comparación semántica de grafos; pruebas HTTP de política de caché del Viewer (`packages/viewer/tests/test_viewer.test.mjs`); suites Python de knowledge/domain y pruebas de scan-project/Figma del plugin. |
| Causa raíz | Las pruebas de comparación esperaban claves concatenadas con `|` aunque el contrato serializa identidades como arrays JSON. La prueba HTTP del Viewer esperaba únicamente `no-store` en lugar de comprobar la directiva sin imponer igualdad textual al valor completo. La prueba SSR de `ExternalMarkdownImage` importa `react-dom/server`, dependencia declarada en el manifiesto y lockfile del Dashboard; el fallo local se debió a una instalación incompleta de `react-dom`, reparada con instalación congelada. Las pruebas Python de symlinks no contemplaban que Windows puede denegar su creación sin privilegios. Los fixtures de scan-project/Figma también requerían rutas y archivos temporales reales para probar correctamente las APIs de filesystem. |
| Solución implementada | Alinear las expectativas de comparación con `JSON.stringify(["function", "src/config.ts", "loadConfig"])` y verificar la política HTTP mediante la presencia de `no-store`, sin exigir igualdad textual que descarte directivas adicionales de privacidad. Para React DOM, conservar manifiesto y lockfile y reparar la instalación local mediante instalación congelada, sin cambios de dependencias. Centralizar la creación de symlinks en `tests/skill/symlink_utils.py`, compartida por las suites `unittest` de knowledge y domain. El helper omite únicamente ante errores que indican capacidad no disponible (incluido Windows `WinError 1314`); otros errores de configuración se propagan para no ocultar fallos reales. Las aserciones de seguridad permanecen activas cuando el entorno permite crear enlaces. |
| Criterios de aceptación | Las pruebas de comparación validan la identidad serializada real; la prueba HTTP del Viewer comprueba que `Cache-Control` contiene `no-store` y permite directivas adicionales como `private, max-age=0`, sin exigir igualdad textual del encabezado; `ExternalMarkdownImage.test.tsx` resuelve `react-dom/server` con la instalación sincronizada al lockfile; el helper Python omite únicamente cuando la plataforma/permisos no permiten crear symlinks y propaga errores no relacionados con esa limitación; las comprobaciones de seguridad se ejecutan cuando el entorno admite symlinks; los fixtures de exclusión usan saltos de línea reales; las pruebas Figma usan archivos temporales reales compatibles con `lstatSync()`; el filtro de valores predeterminados crea y limpia un directorio temporal real. |
| Pruebas | QA dirigido de los módulos afectados: `test_figma_pipeline.test.mjs` 6/6; `test_scan_project.test.mjs` 43/43; `test_prepare_incremental.test.mjs` 67 aprobados y 2 omitidos. Validación Python `unittest` del plugin: 16 pruebas, 5 omitidas, 0 fallidas. Validación integral del plugin: Core 52 archivos (1.162 aprobadas, 4 omitidas); Dashboard 37 archivos (319 aprobadas, 2 omitidas); Viewer 1 archivo (15 aprobadas, 2 omitidas); MCP 3 archivos (18 aprobadas); suite Vitest del plugin 31 archivos aprobados y 2 omitidos (689 pruebas aprobadas, 13 omitidas). Validación raíz: 5 archivos Vitest, 135 pruebas aprobadas y 1 omitida; ESLint aprobado; Markdown lint 117/117 archivos sin incidencias; build raíz aprobado; `git diff --check` limpio. Todas las ejecuciones finalizaron con código 0. |
| Evidencia | Cambios remotos en `docs/ua-val-005-documentary-findings`: `e07e8d29170add534fe62eac326ab27803743196` (manejo portable de creación de symlinks), `4a747b0bc9923a29af1eeef3f94d6a4222072d` (helper compartido `tests/skill/symlink_utils.py`), `f415a87f02a4c43a3d9af11e483a4c497f571ba5` (fixtures de exclusión), `7c1bf27b9779613a12f51f73a8c99cac1e58d53f` (expectativas de caché Viewer) y `605f1abf0e8aabbd25569bd92562959a05a41d5a` (fixtures Figma/scan y directorio temporal real). Las validaciones dirigidas, Python, Vitest del plugin, suite raíz, ESLint, Markdown lint y builds raíz/plugin finalizaron correctamente; `git diff --check` no reportó errores. |
| Estado por hallazgo | #23: [CORREGIDO]. |
| Estado | [CORREGIDO] Implementación y validación local completadas en el checkout sincronizado con la rama remota; todas las suites y builds ejecutados finalizaron con código 0. Permanecen pendientes la revisión independiente de QA y las comprobaciones CI que requieran autorización explícita. No se declara cerrado ningún hallazgo original. |
| Revisión QA | Pendiente |

Esta remediación no modifica UA-VAL-005 ni declara cerrado ningún hallazgo original. La política de caché y la serialización JSON de claves se mantienen como contratos de implementación.

### 6.41. Actualización de la gramática Swift WASM (#468)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-468 |
| Hallazgo de origen | #468 — el paquete distribuía una gramática Swift basada en un commit upstream anterior y no reflejaba la release estable fijada para el parser. |
| Prioridad original | Se conserva la prioridad registrada en UA-VAL-005; no se recalifica en este plan. |
| Componente | `packages/tree-sitter-swift-wasm/tree-sitter-swift.wasm`, `.swift-grammar-pin`, `BUILD.md` y configuración Swift de Core. |
| Causa raíz | El pin anterior `d42e9bb24646c4dbf1f5ec476a35b96d817da448` precedía a la release upstream `release-0.7.6`; la gramática anterior interpretaba incorrectamente sintaxis Swift reciente, incluida la expresión `unsafe`. La documentación describía una procedencia indirecta del binario y un procedimiento de reconstrucción que no correspondían a la release adoptada. |
| Solución implementada | Sustituir el WASM por el artefacto oficial de `release-0.7.6`; fijar el commit upstream `f6f054343c4fcac573bf9a10af980ca62a9e393c`; documentar URL, SHA-256, licencia y procedimiento de reconstrucción upstream. No se modifica la versión del paquete contenedor. |
| Criterios de aceptación | El pin coincide con el commit de la release; el WASM distribuido tiene SHA-256 `1e80e378d38e24240e2c343b3b86d14b784c5942ecff7e1ce5c9ebea07845c01`; la gramática carga y analiza fixtures Swift con `web-tree-sitter@0.27.3`; la suite de regresión Swift y las suites afectadas no presentan fallos. |
| Pruebas | Con Node `v26.15.1` y `web-tree-sitter@0.27.3`, el WASM candidato cargó y analizó el fixture Swift. Suite focalizada Swift con el candidato: 47/47 aprobadas. Suite Core: 52 archivos, 1.168 aprobadas, 4 omitidas y 0 fallidas. Dashboard: 38 archivos, 322 aprobadas, 2 omitidas y 0 fallidas. Viewer: 15 aprobadas y 2 omitidas. MCP: 18 aprobadas. Suite global del plugin, ejecutada después de sincronizar la rama y sin preload: 32 archivos aprobados, 2 omitidos; 693 pruebas aprobadas, 13 omitidas y 0 fallidas. La validación integrada definitiva incluyó build de paquetes, TypeScript, Dashboard y Viewer; Core (52 archivos: 1.168 aprobadas, 4 omitidas), Dashboard (38 archivos: 322 aprobadas, 2 omitidas), Viewer (15 aprobadas, 2 omitidas), MCP (18 aprobadas) y suite global del plugin (693 aprobadas, 13 omitidas). `pnpm --dir marketplace/plugins/understand-anything run validate` terminó con código 0, sin preload y cargando el WASM distribuido desde su ubicación definitiva. |
| Evidencia | El commit `a87bccb7562e65b41bf2bf52aee901b290c69462` incorpora el binario; su lectura remota confirmó 7.908.306 bytes y SHA-256 `1e80e378d38e24240e2c343b3b86d14b784c5942ecff7e1ce5c9ebea07845c01`. El commit `7c1d5043a4ce4bc0436d659bea017cb25b5eed4f` fija el pin upstream y actualiza `BUILD.md`. Tras sincronizar exactamente esa revisión, el usuario ejecutó `pnpm --dir marketplace/plugins/understand-anything run validate` desde el checkout, sin preload; el proceso terminó con código 0 y ejecutó la gramática incorporada en el paquete. La release upstream declara MIT y fija `tree-sitter-cli@0.26.9` y `web-tree-sitter@0.26.9` para construir/comprobar el artefacto; la compatibilidad del consumidor se validó con `web-tree-sitter@0.27.3`. |
| Estado por hallazgo | #468: [CORREGIDO]. |
| Estado | [CORREGIDO] Artefacto incorporado y hash remoto verificado; validación integrada ejecutada sin preload desde el checkout sincronizado, con build correcto y 0 fallos en las suites. Permanecen pendientes la revisión independiente de QA y CI autorizada. No se declara cerrada la remediación. |
| Revisión QA | Pendiente |

Los tests omitidos se registran como omitidos, no como aprobados. Los warnings de Vite/Rolldown observados en la validación no bloquearon build ni pruebas y no se consideran fallos de esta remediación. UA-VAL-005 permanece intacto.


### 6.42. Anotaciones de efectos secundarios del dashboard remoto MCP (#451)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-451 |
| Hallazgo de origen | #451 — `understand_remote_dashboard` declara `readOnlyHint: true` aunque materializa snapshots en disco y crea un proceso Viewer local. |
| Prioridad original | P3 |
| Componente | `packages/mcp/bin/understand-anything-mcp.mjs` y pruebas MCP. |
| Vigencia | Confirmado en la rama de trabajo: el handler crea un directorio temporal, escribe el grafo y generaciones bajo `.ua/` y arranca un proceso Viewer. La anotación no representa esos efectos sobre el entorno local. |
| Causa raíz | La anotación confundía la inmutabilidad del grafo remoto con la ausencia de efectos secundarios locales. |
| Solución implementada | Cambiar la anotación a `readOnlyHint: false` y `destructiveHint: false`. La herramienta sigue sin modificar el repositorio remoto ni el contenido publicado; sí crea recursos locales no destructivos. |
| Criterios de aceptación | El contrato MCP no declara la herramienta como solo lectura; conserva `destructiveHint: false`; una prueba de regresión verifica ambas propiedades en el registro de la herramienta. |
| Pruebas | `pnpm --dir marketplace/plugins/understand-anything run validate`: ejecución local completada el 2026-12-28. Suite MCP: 27/27 aprobadas; suite integrada de Core, Dashboard, Viewer y plugin ejecutada sin fallos. |
| Evidencia | Validación local del 2026-12-28: `node scripts/validate.mjs` terminó con código 0. Build de paquetes, TypeScript, Dashboard y Viewer completados; suite MCP 27/27 aprobadas. La suite integrada del plugin registró 2.233 pruebas aprobadas, 21 omitidas y 0 fallidas. La suite raíz registró 138 aprobadas y 1 omitida. El harness de instaladores registró 27/27 aprobadas. Warnings de Vite/Rolldown no bloquearon el build. |
| Estado por hallazgo | #451: [CORREGIDO]. |
| Estado | [CORREGIDO] **Validación local completada**; build y pruebas integradas aprobados el 2026-12-28. Pendientes únicamente CI y revisión independiente de QA, reservadas para el cierre global. |
| Revisión QA | Pendiente |

La herramienta continúa siendo de solo lectura respecto de los datos publicados, pero no respecto del entorno local donde se ejecuta el servidor MCP.


### 6.43. Conservación del contenido original de generaciones remotas (#452)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-452 |
| Hallazgo de origen | #452 — MCP reserializa el grafo remoto y altera bytes protegidos por el checksum del manifiesto. |
| Prioridad original | P3 |
| Componente | Core `packages/core/src/generations/remote.ts`; MCP `packages/mcp/lib/remote-dashboard-snapshot.mjs`; pruebas Core y MCP. |
| Vigencia | Confirmado en la rama de trabajo: Core verificaba el SHA-256 del texto descargado, pero devolvía únicamente el objeto parseado; MCP volvía a serializarlo con formato local, lo que podía cambiar bytes de JSON válido no canónico. |
| Causa raíz | El contrato de lectura descartaba el texto original después de validar su checksum. El materializador no tenía acceso a los bytes que debía preservar. |
| Solución implementada | Exponer `graphText` junto al objeto validado en `RemoteGeneration`; devolver el texto exacto después de verificar SHA-256 y escribirlo sin reserialización en el snapshot MCP. |
| Criterios de aceptación | El texto entregado conserva exactamente los bytes UTF-8 descargados; el checksum del snapshot coincide con `manifest.graphSha256`; JSON compacto, CRLF u otro formato JSON válido no se transforma al materializar la generación. |
| Pruebas | Pruebas Core y MCP incluidas en `pnpm --dir marketplace/plugins/understand-anything run validate`, ejecutado localmente el 2026-12-28. Core: 1.171 aprobadas y 4 omitidas; MCP: 27/27 aprobadas. |
| Evidencia | Validación local del 2026-12-28 mediante `node scripts/validate.mjs` (código 0): Core 1.171 aprobadas y 4 omitidas; MCP 27/27 aprobadas; build de paquetes, TypeScript, Dashboard y Viewer completados. CI y QA independiente no ejecutados. |
| Estado por hallazgo | #452: [CORREGIDO]. |
| Estado | [CORREGIDO] **Validación local completada**; pruebas de regresión Core/MCP aprobadas el 2026-12-28. Pendientes únicamente CI y revisión independiente de QA, reservadas para el cierre global. |
| Revisión QA | Pendiente |

El objeto `graph` continúa siendo el resultado validado para los consumidores; `graphText` conserva la representación original únicamente para operaciones que dependen de su integridad criptográfica.


### 6.44. Aceptación de nombres de rama válidos de Git en generaciones remotas (#445)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-445 |
| Hallazgo de origen | #445 — el validador remoto rechazaba nombres de rama válidos que contienen `+` o `@`. |
| Prioridad original | P3 |
| Componente | Core `packages/core/src/generations/remote.ts` y `remote.test.ts`. |
| Vigencia | Confirmado en la rama de trabajo: la expresión permitía únicamente caracteres alfanuméricos, punto, guion y guion bajo por segmento, rechazando ramas válidas como `release/v1.2+hotfix` y `feature/@team`. |
| Causa raíz | El validador aplicaba una allowlist más restrictiva que las reglas de nombres de referencias de Git. |
| Solución implementada | Sustituir la allowlist parcial por comprobaciones de las restricciones de Git: caracteres de control/espacio y caracteres prohibidos, secuencias `..` y `@{`, componentes vacíos, componentes que comienzan con punto y sufijos `.lock`. Se conserva `encodeURIComponent()` al construir la URL de GitHub. |
| Criterios de aceptación | Aceptar `release/v1.2+hotfix` y `feature/@team`; rechazar referencias con barras consecutivas, traversal, `@{`, espacios, caracteres prohibidos, el nombre aislado `@` y componentes `.lock`. |
| Pruebas | `remote.test.ts` quedó cubierta por la suite Core de `pnpm --dir marketplace/plugins/understand-anything run validate`, ejecutada el 2026-12-28: Core 1.171 aprobadas, 4 omitidas y 0 fallidas. |
| Evidencia | Validación local del 2026-12-28 mediante `node scripts/validate.mjs` (código 0): Core 1.171 aprobadas y 4 omitidas; MCP 27/27 aprobadas; build de paquetes, TypeScript, Dashboard y Viewer completados. CI y QA independiente no ejecutados. |
| Estado por hallazgo | #445: [CORREGIDO]. |
| Estado | [CORREGIDO] **Validación local completada**; pruebas de regresión Core/MCP aprobadas el 2026-12-28. Pendientes únicamente CI y revisión independiente de QA, reservadas para el cierre global. |
| Revisión QA | Pendiente |

La validación cubre el subconjunto de reglas de formato de referencias necesario para nombres de rama remotos; la codificación del parámetro `ref` se mantiene separada de la validación semántica del nombre.


### 6.45. Protección de destinos compartidos personalizados en los instaladores (#447)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-447 |
| Hallazgo de origen | #447 — los instaladores no reconocían `UA_SKILLS_DIR` al determinar si un directorio de Skills era compartido. |
| Prioridad original | P2 |
| Componente | `install.sh`, `install.ps1` y `infrastructure/test-harness/install/platform-table-consistency.test.mjs`. |
| Vigencia | Confirmado en la rama de trabajo: la instalación y desinstalación resolvían `UA_SKILLS_DIR`, pero la detección de compartición comparaba únicamente destinos predeterminados. |
| Causa raíz | Las funciones de detección enumeraban destinos con `resolve_default_skills_target` / `Resolve-DefaultSkillsTarget`, omitiendo el destino efectivo seleccionado por el override global. |
| Solución implementada | Hacer que ambas funciones comparen el destino efectivo mediante `resolve_skills_target` / `Resolve-SkillsTarget`. Cuando `UA_SKILLS_DIR` está definido, todas las plataformas resuelven al mismo directorio y la desinstalación lo conserva como compartido, salvo que se indique explícitamente `UA_FORCE_UNINSTALL_SHARED=1`. |
| Criterios de aceptación | Conservar los enlaces del directorio personalizado al desinstalar una plataforma; mantener el comportamiento previo para destinos predeterminados; permitir la eliminación explícita mediante el override de fuerza. |
| Pruebas | `pnpm exec vitest run infrastructure/test-harness/install/platform-table-consistency.test.mjs`: 27/27 aprobadas el 2026-12-28. La prueba verifica estáticamente la resolución del destino efectivo en Bash y PowerShell; no simula instalaciones concurrentes. |
| Evidencia | Validación local del 2026-12-28: harness de instaladores 27/27 aprobadas (ejecutado dos veces); suite raíz 138 aprobadas y 1 omitida; validación integrada del plugin con código 0. La compilación y las suites del plugin no reportaron fallos. |
| Estado por hallazgo | #447: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] **Validación automatizada local completada**: harness 27/27, suite raíz 138/1 omitida y plugin validate con código 0. No se ejecutó una instalación/desinstalación funcional real ni una prueba de Bash: WSL no dispone de `/bin/bash`. CI y QA independiente quedan reservadas para el cierre global. |
| Revisión QA | Pendiente |

La detección conservadora considera compartido cualquier destino personalizado aplicado globalmente a la tabla de plataformas; no intenta inferir qué plataformas están instaladas porque los instaladores no mantienen un registro de instalaciones activas.


### 6.46. Ciclo de vida integral de enlaces y checkout en los instaladores (#99, #131, #335, #336, #442 y #448)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-099-131-335-336-442-448 |
| Hallazgos de origen | #99 y #131: la desinstalación no limpia enlaces gestionados cuando el checkout falta; #448: enlaces de Skills renombradas/eliminadas quedan huérfanos; #335: Bash no reconoce Git worktrees; #336 y #442: el modo Git de `install.sh` impide la ejecución directa documentada. |
| Prioridad original | P2/P3 |
| Componente | `install.sh`, `install.ps1`, harness de instaladores y modo Git del archivo. |
| Vigencia | Confirmada en la rama de trabajo: Bash comprueba que `.git` sea un directorio; ambos instaladores recorren nombres actuales o verifican destinos mediante resolución que falla para enlaces rotos; el archivo conserva modo no ejecutable. |
| Causa raíz | El ciclo de vida se basaba en el inventario actual de Skills y en la existencia física del destino, sin una identificación recuperable de enlaces gestionados tras renombrados o eliminación del checkout. La detección Bash de checkout asumía el formato de clon tradicional. |
| Solución implementada | Bash detecta repositorios y worktrees mediante `git rev-parse --is-inside-work-tree`. Ambos instaladores recorren todos los enlaces del destino al desinstalar, filtran por las rutas esperadas de Understand-Anything y conservan la comprobación de propiedad. La comprobación de propiedad de enlaces rotos usa rutas normalizadas cuando no es posible resolver el destino, manteniendo resolución real para destinos existentes. Se registra `install.sh` con modo Git `100755`. |
| Criterios de aceptación | Actualizar un worktree sin intentar clonar sobre él; retirar enlaces gestionados de Skills eliminadas/renombradas o de un checkout ausente; conservar enlaces ajenos, archivos y directorios reales; permitir `./install.sh` en clones POSIX. |
| Pruebas | Harness de instaladores ejecutado dos veces el 2026-12-28: 27/27 aprobadas en cada ejecución. Cubre detección de worktrees, recorrido de enlaces, destinos rotos, modo Git `100755` y consistencia de plataformas. No equivale a una instalación/desinstalación funcional real. |
| Evidencia | Validación local del 2026-12-28: harness 27/27 (dos ejecuciones), suite raíz 138 aprobadas y 1 omitida, y `node scripts/validate.mjs` con código 0. `install.sh` no pudo analizarse con `bash -n`: WSL devolvió `CreateProcessCommon: execvpe(/bin/bash) failed`; por la interrupción del script PowerShell, el parser de `install.ps1` tampoco llegó a ejecutarse. El harness sí confirmó que `install.sh` está versionado con modo `100755`. |
| Estado por hallazgo | #99: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #131: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #335: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #336: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #442: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #448: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] **Validación automatizada local completada** para las regresiones del harness y las suites del repositorio/plugin. Quedan explícitamente fuera de esta evidencia la ejecución funcional de instalación/desinstalación y el análisis sintáctico Bash/PowerShell; CI y QA independiente se reservan para el cierre global. |
| Revisión QA | Pendiente |

La limpieza solo considera enlaces cuyo destino corresponde al árbol del plugin y al estilo solicitado. La detección de enlaces rotos utiliza una comparación léxica restringida a las raíces del checkout configurado; los destinos existentes siguen pasando por resolución física para evitar aceptar rutas que escapen mediante enlaces de directorio.


### 6.47. Ciclo de vida acotado y cierre ordenado de sesiones MCP (#18, #19, #20 y #121)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-018-019-020-121 |
| Hallazgos de origen | #18: procesos Viewer retenidos tras fallos de creación; #19: cierre stdio sin esperar el handle MCP; #20: errores fuera de banda del transporte sin diagnóstico; #121: retención ilimitada de procesos Viewer y snapshots temporales. |
| Prioridad original | P3 |
| Componente | `packages/mcp/bin/understand-anything-mcp.mjs`, `packages/mcp/lib/dashboard-lifecycle.mjs` y pruebas MCP. |
| Vigencia | Confirmada en la rama de trabajo: el entrypoint finalizaba el proceso directamente ante señales/EOF, no configuraba `onerror`, retenía procesos hasta el evento `exit` y conservaba snapshots remotos sin límite durante toda la sesión. |
| Causa raíz | La gestión de procesos, snapshots y transporte estaba acoplada al entrypoint, dependía de limpieza síncrona en `process.exit` y no tenía deduplicación, política de capacidad ni una ruta de cierre asíncrono coordinada. |
| Solución implementada | Extraer la gestión de sesiones a `createDashboardLifecycle()`: deduplicar arranques concurrentes por raíz/puerto y materialización de snapshots por generación; retirar procesos en `close` (incluidos fallos de creación); aplicar LRU con máximo de cinco dashboards y cinco snapshots remotos; detener el Viewer y borrar el snapshot al expulsar su raíz; limpiar directorios si falla su materialización; cerrar recursos de forma asíncrona. El entrypoint conserva el handle de `serveStdio`, invoca `close()` ante señales, deja que el SDK procese EOF sin forzar `process.exit()` y registra errores de transporte en stderr mediante `onerror`, sin escribir diagnósticos en stdout ni registrar contenido de mensajes. |
| Criterios de aceptación | Un fallo de `spawn()` no deja referencias retenidas; las llamadas concurrentes reutilizan una única inicialización/proceso; las sesiones y snapshots no superan los límites configurados; la expulsión detiene el proceso y elimina el directorio; las señales esperan el cierre del handle y la liberación de recursos; EOF no fuerza terminación inmediata; los errores de transporte se diagnostican exclusivamente en stderr. |
| Pruebas | Añadidas pruebas de deduplicación, error/cierre de procesos, límites LRU, eliminación de snapshots y cleanup global en `tests/dashboard-lifecycle.test.mjs`; añadida comprobación estática de integración stdio en `tests/stdio-lifecycle.test.mjs`. Ejecución local completada: suite MCP 27/27. |
| Evidencia | Commit remoto `20597c035a464e83dea97d16fb5f5b6565073a17`; validación integrada local del 2026-12-28: `node scripts/validate.mjs` terminó con código 0; MCP 27/27; suite raíz 138 aprobadas y 1 omitida; harness de instaladores 27/27. CI y QA independiente no ejecutados. |
| Estado por hallazgo | #18: [CORREGIDO]; #19: [CORREGIDO]; #20: [CORREGIDO]; #121: [CORREGIDO]. |
| Estado | [CORREGIDO] **Validación local completada** (MCP 27/27, suite raíz 138 aprobadas y 1 omitida, validación integrada del plugin con código 0). QA independiente y CI se reservan para el cierre global. |
| Revisión QA | Pendiente |

Los límites de cinco entradas son límites operativos iniciales, no garantías de memoria máxima: el tamaño de cada grafo/snapshot puede variar. La expiración por inactividad no se introduce; la política aplicada es LRU por capacidad. El cierre por EOF queda delegado al transporte stdio del SDK y el entrypoint no lo sustituye por `process.exit()`.


### 6.48. Retirada de fuentes de terceros de la homepage y delimitación de la licencia MIT (#440, #441 y #453–#462)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-440-441-453-462 |
| Hallazgos de origen | #440 y #460–#461: Mazzard H se autoalojaba sin evidencia de licencia Webfont para redistribución; #441 y #454–#459: seis fuentes OFL no tenían avisos visibles; #453: el LICENSE raíz no delimitaba los activos de terceros; #462: fonts.css publicaba las ocho fuentes desde Astro. |
| Prioridad original | P1–P3, según hallazgo. |
| Componente | `LICENSE`; `homepage/src/layouts/Layout.astro`; `homepage/src/styles/global.css`; `homepage/README.md`; `homepage/public/styles/fonts.css`; ocho WOFF2 de `homepage/public/fonts/`. |
| Vigencia | Confirmada en el tip remoto `8896640562f34c2620bda72d656f485d13fac69c`: Layout cargaba fonts.css y precargaba Mazzard H; global.css asignaba Mazzard H a las familias tipográficas; Astro publicaba los ocho WOFF2 del directorio `public/`. El LICENSE raíz no delimitaba expresamente activos de terceros. |
| Causa raíz | Se mantuvieron recursos tipográficos de diseños heredados y una familia comercial autoalojada sin evidencia verificable de alcance de licencia; el layout y CSS conservaban las referencias activas y Astro copiaba automáticamente los binarios del directorio público. El LICENSE general no distinguía el código original de los activos de terceros. |
| Solución implementada | Eliminar del árbol vigente los ocho WOFF2 y `homepage/public/styles/fonts.css`; retirar del Layout la hoja y las precargas; sustituir Mazzard H en los tokens y reglas globales por pilas nativas `system-ui`/ `ui-monospace`; actualizar el README para describir la tipografía sin activos autoalojados; aclarar en LICENSE que MIT cubre el código/materiales originales y no otorga derechos sobre fuentes, imágenes, marcas ni dependencias de terceros. |
| Criterios de aceptación | Ningún WOFF2 de las ocho familias permanece en el árbol vigente de homepage; Layout no referencia fonts.css ni precarga fuentes; CSS y documentación no declaran Mazzard H; la homepage usa pilas de sistema; LICENSE delimita expresamente los materiales de terceros; el build no copia fuentes de terceros al artefacto. |
| Pruebas | `pnpm --filter homepage build` ejecutado localmente el 2026-12-28: build Astro completado, 1 página generada. Inspección de `homepage/dist`: 0 archivos `.woff`/`.woff2` y 0 referencias a `Mazzard H`, `fonts.css`, `DM Serif Display`, `Geist Mono` o `JetBrains Mono` en HTML/CSS/JS. `git show --check --oneline HEAD`: sin errores. |
| Evidencia | Implementación y trazabilidad en `09f3a714b3c149179d9cd05c72ded1210967e50f`; validación local posterior ejecutada sobre ese commit sincronizado. La compilación y las inspecciones del artefacto confirman que Astro no publica fuentes ni conserva referencias retiradas. Los binarios permanecen en el historial Git alcanzable; su purga exigiría reescritura de historia y autorización explícita, por lo que no se realiza. |
| Estado por hallazgo | #440: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #441: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #453: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #454: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #455: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #456: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #457: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #458: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #459: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #460: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #461: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #462: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] **Validación técnica local completada**: build Astro correcto (1 página), artefacto sin WOFF/WOFF2 ni referencias a las fuentes retiradas y `git show --check` limpio. Se mantiene como mitigación parcial por la accesibilidad de los blobs históricos; no se declara cierre legal. CI y QA independiente quedan pendientes para el cierre global. |
| Revisión QA | Pendiente |

La eliminación del tip impide que Astro vuelva a publicar esos binarios desde la rama corregida, pero no revoca copias históricas ya descargadas ni elimina los objetos Git accesibles desde commits anteriores. Los hallazgos relacionados se marcan como mitigación parcial, no como cierre legal definitivo. No se concluye que existiera infracción de licencia.


### 6.49. Enumeración paginada del historial remoto y fallback Git Trees (#11 y #446)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-011-446 |
| Hallazgos de origen | #11 — límites operativos y consumo de cuota al consultar generaciones remotas; #446 — el fallback histórico basado en Contents API no podía enumerar de forma fiable más de 1.000 entradas. |
| Prioridad original | Según los hallazgos de UA-VAL-005. |
| Componente | Core `packages/core/src/generations/remote.ts` y `remote.test.ts`; consumidores MCP de historial y Dashboard. |
| Vigencia | Cotejo de la implementación remota: el índice compacto permite paginación sin enumerar directorios mediante Contents API; cuando el índice no existe, el fallback obtiene la referencia y el árbol Git de la rama mediante Git Refs, Commits y Trees API. La rama de almacenamiento inspeccionada tenía un árbol no truncado. |
| Causa raíz | El fallback legado dependía de la enumeración de Contents API, cuyo límite por directorio no permitía cubrir historiales extensos. Además, las consultas remotas deben limitar lecturas repetidas y exponer los límites de cuota sin reintentos inmediatos que agraven el consumo. |
| Solución implementada | Mantener el índice compacto como ruta preferente; añadir enumeración recursiva mediante Git Trees cuando no existe índice; ordenar generaciones, aplicar cursor `before` y límite de página, y leer solo los manifiestos solicitados. Rechazar explícitamente árboles con `truncated: true`. Las respuestas conservan caché y revalidación ETag; los errores 403/429 exponen diagnóstico de cuota y `Retry-After` sin reintento inmediato. |
| Criterios de aceptación | El historial legado con más de 1.000 generaciones se pagina correctamente; el fallback no descarga todos los manifiestos de una vez; las páginas respetan orden, cursor y límite; un árbol truncado no se presenta como historial completo; los límites 403/429 se diagnostican sin reintento inmediato. |
| Pruebas | `pnpm exec vitest run src/generations/remote.test.ts`, ejecutado desde `marketplace/plugins/understand-anything/packages/core` después de sincronizar el tip remoto `8a436e6ba219014246952c87fbc197801d995739`: 18/18 aprobadas. Incluye paginación del fallback con 1.005 generaciones, rechazo de árbol truncado, paginación del índice por encima del límite de Contents API y diagnóstico de rate limit. |
| Evidencia | Ejecución local comunicada el 2026-12-28: archivo `src/generations/remote.test.ts`, 1 archivo aprobado, 18 pruebas aprobadas, 0 fallidas; duración total 786 ms. El checkout avanzó por fast-forward de `4b92eb17` a `8a436e6b`. No se ejecutó en esta validación la suite completa de Core, la integración MCP ni una prueba contra cuota real de GitHub. |
| Estado por hallazgo | #11: [CORREGIDO]; #446: [CORREGIDO]. |
| Estado | [CORREGIDO] **Validación focalizada local aprobada** para paginación, fallback de más de 1.000 generaciones y manejo simulado de rate limits. El límite de árbol truncado falla explícitamente y no devuelve un historial parcial como completo. La cuota real y la integración extremo a extremo permanecen sin validar; CI y QA independiente pendientes para el cierre global. |
| Revisión QA | Pendiente |

La prueba de 1.005 generaciones valida el algoritmo contra respuestas simuladas de GitHub; no demuestra que un repositorio real mantenga un árbol no truncado para cualquier tamaño. Si GitHub marca el árbol como truncado, el comportamiento deliberado es fallar de forma explícita, no degradar silenciosamente a un resultado incompleto.


### 6.50. Ejecución segura de comandos de release y lanzamiento del validador Markdown en Windows (#138 y #139)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-138-139 |
| Hallazgos de origen | #138: el wrapper de release construía una línea de comandos para `cmd.exe` con argumentos derivados de metadatos del paquete; #139: el validador Markdown intentaba iniciar `pnpm.cjs` como ejecutable nativo en Windows. |
| Prioridad original | P2 para ambos hallazgos. |
| Componente | `marketplace/plugins/understand-anything/scripts/release/run-command.mjs`, `run-command.test.mjs`, `semver.mjs`, `semver.test.mjs`; `scripts/lib/node-script-invocation.mjs`, `infrastructure/test-harness/lint-markdown-invocation.test.mjs` y `scripts/lint-markdown.mjs`. |
| Vigencia | Cotejo del tip remoto: el wrapper de release ya normaliza pnpm/npm en Windows y ejecuta procesos con `shell: false`; las versiones de paquetes pasan por `assertSemVer()` antes de construir el argumento de consulta al registry. El validador Markdown resuelve la invocación mediante `buildNodeScriptInvocation()`, que usa `process.execPath` para scripts JavaScript y ejecuta directamente archivos `.exe`. |
| Causa raíz | #138: la construcción manual de una cadena para el shell mezclaba argumentos de datos con sintaxis de comandos y la validación de versión ocurría demasiado tarde. #139: se confundía la ruta del script JavaScript devuelta por `npm_execpath` con la ruta de un ejecutable nativo de Windows. |
| Solución implementada | #138: sustituir el shell por invocaciones de proceso con argumentos separados y `shell: false`; resolver las CLI JavaScript de pnpm/npm mediante Node; validar SemVer antes de usar la versión del manifiesto en argumentos externos. #139: centralizar la resolución de invocación Node/ejecutable y usarla en el validador Markdown, conservando cada ruta con espacios como un argumento independiente. |
| Criterios de aceptación | Los argumentos con comillas, espacios y metacaracteres se transmiten como datos sin interpretación de shell; pnpm/npm se resuelven de forma compatible con Windows; versiones inválidas se rechazan antes de consultar el registry; `pnpm lint:md` puede iniciar markdownlint en Windows y valida todos los archivos seleccionados. |
| Pruebas | `infrastructure/test-harness/lint-markdown-invocation.test.mjs`: 2/2 aprobadas. `scripts/release/run-command.test.mjs`: 18/18 aprobadas. `scripts/release/semver.test.mjs`: 17/17 aprobadas. Ejecución comunicada el 2026-12-28 desde Windows, con Vitest 5.1.2. |
| Evidencia | Checkout en `a9e11e4b0ffeda676ae6ff213520203312f89730`. El validador real `pnpm run lint:md` completó en Windows sus tres grupos: 47 + 39 + 32 archivos, **118/118 validados, 0 incidencias y 0 pendientes**. Las pruebas focalizadas suman **37/37 aprobadas**. `git diff --check` no produjo error; el estado mostró únicamente los tres archivos no rastreados preexistentes y HEAD local/remoto en `a9e11e4b`. |
| Estado por hallazgo | #138: [CORREGIDO]; #139: [CORREGIDO]. |
| Estado | [CORREGIDO] **Validación focalizada local aprobada** para ambos hallazgos. #139 además cuenta con ejecución satisfactoria del validador real en Windows. Para #138, las pruebas de invocación y validación SemVer usan un doble de `spawn`; no se ejecutó el staging real, ni `npm stage publish`, ni se consultó/publicó en npm. CI y QA independiente permanecen pendientes. |
| Revisión QA | Pendiente |

La evidencia no autoriza publicar paquetes ni ejecutar el modo `--confirm-stage`. El staging de release y la aprobación en npm son operaciones separadas y no forman parte de esta validación.

### 6.51. Resolución determinista de artículos y categorías en bases de conocimiento (#423 y #424)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-423-424 |
| Hallazgos de origen | #423: enumeración de Markdown sensible a mayúsculas en la extensión; #424: asignación de categorías/capas mediante basenames ambiguos y coincidencias parciales. |
| Prioridad original | P3 para #423 y #424. |
| Componente | `skills/understand-knowledge/parse-knowledge-base.py`, `skills/understand-knowledge/merge-knowledge-graph.py` y `tests/skill/knowledge/test_parse_knowledge_base.py`. |
| Vigencia | Confirmada en el tip base `b5bad21faae7f4170e04ba6e2e0006a1df28e97d`: detección, indexación y extracción usaban `rglob("*.md")`; el parser consultaba primero basenames y sobrescribía categorías; el merger sobrescribía artículos homónimos y aceptaba subcadenas. |
| Causa raíz | Los recorridos dependían de un patrón de extensión sensible a mayúsculas; las tablas de resolución representaban relaciones potencialmente múltiples mediante claves escalares sin comprobar unicidad, y el fallback por subcadena no respetaba límites de identificador. |
| Solución implementada | Centralizar la enumeración mediante `iter_markdown_files()`, que filtra `suffix.casefold() == ".md"` y mantiene el control de rutas seguras. Resolver categorías primero por ruta relativa completa y usar basename sólo cuando identifica un artículo único; conservar varias categorías para una misma ruta en `knowledgeMeta.categories` y tags. En el merger, construir el lookup de basename únicamente para artículos únicos y resolver huérfanos por coincidencia exacta o sufijo delimitado único; eliminar coincidencias arbitrarias por subcadena y exigir unicidad también para el fallback por nombre/contenido. |
| Criterios de aceptación | `.md` y `.MD` se enumeran en detección, indexación y extracción; rutas completas prevalecen sobre basenames; basenames duplicados no se asignan arbitrariamente; una subcadena como `api` dentro de `rapid` no crea una relación; los casos legítimos de sufijo delimitado único siguen resolviéndose. |
| Pruebas | Validación local comunicada el 2026-12-28 desde `marketplace/plugins/understand-anything`: `python -m unittest tests.skill.knowledge.test_parse_knowledge_base -v`; 30 pruebas ejecutadas, 22 aprobadas, 8 omitidas y 0 fallidas. Las omisiones fueron tres escenarios de coexistencia de nombres/extensiones con distinta capitalización no representables en filesystem case-insensitive y cinco pruebas de symlinks bloqueadas por permisos del entorno Windows (`WinError 1314`). |
| Evidencia | Commit de implementación `5394f378897b8e1bc3a78da9255425f8a10dcf87`. Validación local: 30 pruebas, 22 aprobadas, 8 omitidas por las limitaciones de filesystem/permisos descritas y 0 fallidas; `pnpm run lint:md`: 118 archivos validados, 0 incidencias; `git show --check --oneline HEAD`: sin errores. CI y QA independiente no ejecutados y reservados para sus cierres globales. |
| Estado por hallazgo | #423: [CORREGIDO]; #424: [CORREGIDO]. |
| Estado | [CORREGIDO] Validación focalizada local aprobada: 30 pruebas ejecutadas, 22 aprobadas, 8 omitidas por limitaciones del filesystem y permisos Windows, 0 fallidas. CI queda para el cierre de remediaciones y QA independiente para el cierre de desarrollo. |
| Revisión QA | Pendiente |

La enumeración mantiene la validación de rutas seguras; el cambio no relaja las fronteras frente a symlinks. Los artículos incluidos en más de una categoría conservan todas las categorías en tags y metadatos, mientras que el campo singular `category` sólo se emite cuando hay una categoría inequívoca.


### 6.52. Detección y orden determinista de puntos de entrada del dominio (#188, #255 y #425)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-188-255-425 |
| Hallazgos de origen | #188: orden no determinista de rutas con diferencias de capitalización; #255: exclusión incompleta de archivos de prueba; #425: patrón gRPC inalcanzable al omitir `.proto` del inventario. |
| Prioridad original | P3 para #188, #255 y #425. |
| Componente | `skills/understand-domain/extract-domain-context.py` y `tests/skill/domain/test_extract_domain_context.py`. |
| Vigencia | Confirmada en el tip `defa5bbb4669494a26ac11bb365449bb6728abe0`: `scan_file_tree()` desempata sólo por `name.lower()`; `extract_file_signatures()` conserva el orden de entrada en empates de prioridad; `detect_entry_points()` usa una expresión regular de nombres de prueba que no cubre segmentos `test/`, `tests/`, `_test.go` ni Java; `.proto` no forma parte de `SOURCE_EXTENSIONS`, aunque existe un patrón gRPC. |
| Causa raíz | El escáner no imponía un orden total para nombres casefold-equivalentes; la detección de pruebas dependía de patrones parciales de nombre y no de convenciones de ruta/lenguaje; el inventario de extensiones no incluía el formato requerido por el detector gRPC. |
| Solución implementada | Aplicar desempate determinista por tipo, nombre `casefold()` y nombre original durante el recorrido; ordenar las firmas por prioridad y después por ruta normalizada/original. Centralizar la exclusión de pruebas en `is_test_source_file()` con segmentos y convenciones comunes de varios lenguajes. Añadir `.proto` al inventario y restringir el patrón gRPC a archivos `.proto`. |
| Criterios de aceptación | Nombres diferenciados sólo por mayúsculas producen orden estable en el árbol y las firmas; rutas bajo directorios de pruebas y archivos con convenciones de sufijo no se convierten en puntos de entrada; servicios declarados en `.proto` se detectan y el mismo texto en otros tipos de archivo no activa el patrón gRPC. |
| Pruebas | `python -m unittest tests.skill.domain.test_extract_domain_context -v`, ejecutada desde `marketplace/plugins/understand-anything` el 2026-12-28: 20 pruebas, 14 aprobadas, 6 omitidas y 0 fallidas. La regresión de orden `API.py`/`api.py` se omitió porque Windows usa un filesystem case-insensitive; cuatro pruebas de symlinks se omitieron por `WinError 1314` y una por nombres con espacios finales no admitidos en Windows. |
| Evidencia | Implementación en `c2bddd8d232166981910af6360a533712ead6f6e`; ajuste de indentación del patrón gRPC en `967a39d36740cd513adf11f6e0d6fe4715b6757c`; corrección de fixture `.proto` en `5cea35c84263b835c08f35467d42761c70b4e1d2`. Validación local comunicada el 2026-12-28: 20 pruebas, 14 aprobadas, 6 omitidas y 0 fallidas. |
| Estado por hallazgo | #188: [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN]; #255: [CORREGIDO]; #425: [CORREGIDO]. |
| Estado | [IMPLEMENTADO - PENDIENTE DE VALIDACIÓN] Validación focalizada local aprobada para exclusión de archivos de prueba y detección gRPC. #188 conserva validación pendiente porque su regresión de nombres diferenciados por capitalización fue omitida en Windows. CI queda para el cierre de remediaciones y QA independiente para el cierre de desarrollo. |
| Revisión QA | Pendiente |


### 6.53. Reconciliación de integridad de la matriz de cobertura y sus anexos (#484, #485 y #487)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-484-485-487 |
| Hallazgos de origen | #484 — A.3 mantenía como pendientes documentos cuyo cotejo ya estaba acreditado en A.53, A.62, A.63, A.65, A.68 y A.69; #485 — 17 filas de arquitectura y contratos no respetaban la estructura de tres columnas de A.3; #487 — A.10 atribuía seis filas «Sí» a A.3 cuando sólo los dos binarios WASM conservaban ese estado. |
| Prioridad original | P3 para los tres hallazgos. |
| Componente | `docs/validation/UA-VAL-005_Informe_Auditoria_Tecnica_Integral.md`, anexos A.3, A.10, A.78 y A.79. |
| Vigencia | Cotejo remoto del contenido actual: A.3 ya referencia los anexos de inspección de los contratos y especificaciones; las 17 filas identificadas en #485 están representadas como filas Markdown con tres columnas; A.10 declara que las únicas filas «Sí» son los binarios WASM Dart y Swift, separando inspección documental de validación semántica pendiente. |
| Causa raíz | Las reconciliaciones históricas actualizaron partes de la matriz y sus anexos, pero los encabezados de tres hallazgos conservaron el estado anterior; además, el seguimiento de remediación no tenía una unidad que reflejara conjuntamente esas correcciones documentales ya incorporadas. |
| Solución implementada | Registrar los tres hallazgos en una unidad de remediación; alinear sus estados en UA-VAL-005 con el estado de implementación documental; conservar las referencias y límites de evidencia de A.78/A.79 y A.10; no alterar los estados funcionales ni las filas WASM que continúan pendientes de validación semántica. |
| Criterios de aceptación | A.3 refleja los cotejos acreditados en los anexos; las 17 filas afectadas tienen estructura Markdown válida de tres columnas; A.10 y el resumen de A.3 coinciden en que sólo los dos binarios WASM requieren revisión adicional; los tres hallazgos tienen estado y trazabilidad correspondientes en ambos documentos. |
| Pruebas | Cotejo remoto: 17 filas afectadas de A.3 con tres columnas; exactamente dos filas «Sí» para WASM Dart/Swift; A.10 separa inspección documental y validación semántica pendiente; UA-VAL-003 presenta DeepSeek Harness y Claude Code en filas físicas independientes, sin secuencia literal `\\n` entre ambas. Markdownlint ejecutado por el usuario desde la raíz del repositorio: 118/118 archivos validados, 0 pendientes y 0 incidencias; estado OK. |
| Evidencia | UA-VAL-005: A.3 (matriz completa), A.10 (compatibilidad WASM), A.78 (reconciliación de contratos/arquitectura) y A.79 (inspección documental); estados de #484, #485 y #487 alineados con esta unidad. |
| Estado por hallazgo | #484: [CORREGIDO]; #485: [CORREGIDO]; #487: [CORREGIDO]. |
| Estado | [CORREGIDO] Los cotejos estructurales y markdownlint aprobaron. #484, #485 y #487 quedan corregidos. CI y QA independiente se reservan para los cierres globales. |
| Revisión QA | Pendiente |

#486 no se incorpora a esta unidad porque su registro existente UA-REM-477-486 está en la sección 6.31, donde queda [CORREGIDO] tras la validación Markdown. #488 queda fuera: su estado y evidencia existentes no se modifican.


### 6.54. Cobertura de sintaxis TypeScript/CommonJS y configuración JavaScript en auditoría de imports (#147, #148, #149 y #150)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-147-150 |
| Hallazgos de origen | #147: omisión de `jsconfig.json`; #148: omisión de `ImportEqualsDeclaration`; #149: omisión de `ImportTypeNode`; #150: omisión de `require.resolve()` y `module.require()`. |
| Prioridad original | P3 para los cuatro hallazgos. |
| Componente | `marketplace/plugins/understand-anything/scripts/generation/import-audit-utils.mjs`, `audit-imports.mjs` y `audit-imports.test.mjs`. |
| Vigencia | Confirmada en el tip remoto `0cc4dbce83b99daf4457604c7f4bbf077535e350`: `loadTsConfig()` sólo buscaba `tsconfig.json`; `collectTsImports()` sólo registraba imports estáticos, re-exports, llamadas `import()` y `require()` directo. |
| Causa raíz | La selección de configuración no contemplaba `jsconfig.json`; el recorrido AST no cubría `ImportEqualsDeclaration`/`ImportTypeNode` ni llamadas CommonJS representadas por `PropertyAccessExpression`. |
| Solución implementada | Buscar `tsconfig.json` y `jsconfig.json` desde el directorio del importador; extraer `import alias = require("...")` como `commonJsImportEquals` y `import("...").Type` como `typeImport`; reconocer `require.resolve("...")` y `module.require("...")` con tipos de registro diferenciados. Ampliar el resumen con contadores separados. |
| Criterios de aceptación | Los archivos JavaScript heredan opciones de `jsconfig.json`; las cuatro formas de dependencia producen registros con origen, línea y tipo correctos; los tipos de import no se confunden con imports dinámicos; el informe incluye contadores separados. |
| Pruebas | `pnpm exec vitest run scripts/generation/audit-imports.test.mjs`, ejecutado desde `marketplace/plugins/understand-anything` en Windows el 2026-12-28: 13/13 pruebas aprobadas, 0 fallidas. `pnpm run lint:md`: 118/118 archivos validados, 0 incidencias. |
| Evidencia | Implementación y regresión en `33826a16afde182bef231970d4678a1449292c8b`; corrección de fixture en `4cc716514d327b819a00918cd6f09259529e554d`; normalización de ruta Windows en `dc7f2538dcfdf937da66a9f654df20fefa92edf0`. Validación local comunicada el 2026-12-28: Vitest 13/13 aprobadas, lint Markdown 118/118 sin incidencias y `git show --check` sin errores. |
| Estado por hallazgo | #147: [CORREGIDO]; #148: [CORREGIDO]; #149: [CORREGIDO]; #150: [CORREGIDO]. |
| Estado | [CORREGIDO] Validación focalizada local aprobada: 13/13 pruebas, 0 fallidas; markdownlint validó 118/118 archivos sin incidencias. CI y QA independiente permanecen reservados para sus cierres globales. |
| Revisión QA | Pendiente |

### 6.55. Validación estricta de la retención de generaciones publicadas (#449)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-449 |
| Hallazgo de origen | #449 — la retención inválida se convertía en advertencia y permitía publicar sin poda. |
| Prioridad original | P3. |
| Componente | `.github/workflows/ua-graph-generation.yml`; `marketplace/plugins/understand-anything/scripts/generation/publish-graph.mjs`; `packages/core/src/generations/index.ts`; `scripts/generation/generation-pipeline.test.mjs`. |
| Vigencia | Confirmada en el tip remoto `c1fedcc12fb5685ac21369cb9f48647599c14a58`: el publicador convertía el valor mediante `Number.parseInt()`, permitiendo prefijos numéricos con sufijos, y capturaba los errores de `pruneGenerations()` como advertencias sin fallar el proceso. Core ya exigía un entero positivo, pero el límite de publicación debilitaba ese contrato. |
| Causa raíz | La conversión permisiva de la variable de entorno y la captura de cualquier error de poda como advertencia de éxito ocultaban tanto la configuración inválida como la falta de aplicación de la retención. |
| Solución implementada | Validar `UA_GENERATION_RETENTION` antes de leer/publicar el grafo: sólo se aceptan cadenas decimales de enteros positivos representables como `Number.isSafeInteger`; el valor ausente conserva el default 50. Eliminar el parseo parcial y propagar los fallos de `pruneGenerations()` para que el proceso termine con error en lugar de informar éxito con retención incompleta. |
| Criterios de aceptación | Se rechazan `0`, negativos, cadena vacía, texto no numérico, decimales, sufijos como `50garbage` y valores fuera del rango seguro; una configuración inválida falla antes de crear una generación o mover `latest.json`; un entero positivo se acepta; un fallo real de poda no se convierte en advertencia de éxito. |
| Pruebas | La prueba de integración en `scripts/generation/generation-pipeline.test.mjs` cubre siete entradas inválidas y verifica que no se crea `.ua/latest.json` ni el directorio de generaciones. Tras fijar timeout explícito de 30.000 ms, la suite integral `pnpm test` aprobó sin fallos: Core 1.188 aprobadas/4 omitidas (52 archivos); Dashboard 323/2 (38 archivos); Viewer 15/2 (1 archivo); MCP 29/0 (7 archivos); Plugin 705/13 (32 archivos aprobados, 2 omitidos). Total: 0 fallidas. La prueba #449 aprobó bajo carga en 12.496 ms. |
| Evidencia | Implementación y regresión en `publish-graph.mjs` y `generation-pipeline.test.mjs`; timeout explícito de 30.000 ms. Validación local comunicada el 2026-12-28: suite integral `pnpm test` aprobada, 0 fallidas; Core 1.188 aprobadas/4 omitidas, Dashboard 323/2, Viewer 15/2, MCP 29/0 y Plugin 705/13. La prueba #449 duró 12.496 ms bajo carga. `pnpm lint:md`: 118/118 archivos validados, 0 incidencias y 0 pendientes. `git show --check --oneline HEAD` sin errores. CI y QA independiente no ejecutados; reservados para los cierres globales. |
| Estado por hallazgo | #449: [CORREGIDO]. |
| Estado | [CORREGIDO] La suite integral de desarrollo y el lint Markdown aprobaron; la comprobación del commit no reportó errores. CI queda para el cierre global de remediaciones y QA independiente para el cierre global de desarrollo. |
| Revisión QA | Pendiente |


### 6.56. Normalización runtime de configuración persistida (#434)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-434 |
| Hallazgo de origen | #434 — `loadConfig()` devolvía cualquier JSON sintácticamente válido como `ProjectConfig` sin validar su estructura ni los tipos de sus propiedades. |
| Prioridad original | P3. |
| Componente | `marketplace/plugins/understand-anything/packages/core/src/persistence/index.ts`; `packages/core/src/persistence/persistence.test.ts`; consumidor `packages/mcp/bin/understand-anything-mcp.mjs`. |
| Vigencia | Confirmada en el tip remoto eb57da6bbf32350adeef8dc000e195b73db6352e: `loadConfig()` devolvía `JSON.parse()` mediante cast; el estado MCP leía `autoUpdate` y `outputLanguage` directamente. |
| Causa raíz | Se confundía la validez sintáctica del JSON con la validez del contrato TypeScript. El cast no realiza validación runtime y los objetos raíz o propiedades con tipos incorrectos llegaban al consumidor. |
| Solución implementada | Añadir `normalizeProjectConfig()` para exigir una raíz objeto no nula y no-array; normalizar cada propiedad de forma independiente (`autoUpdate` booleano, `outputLanguage` string), aplicando los defaults `false` y `"en"` cuando falten o tengan tipos incompatibles. Los JSON malformados y las raíces inválidas devuelven la configuración predeterminada. |
| Criterios de aceptación | `null`, arrays y objetos vacíos no escapan como `ProjectConfig`; los tipos incorrectos se sustituyen por defaults; un campo válido se conserva aunque el otro sea inválido; el estado MCP recibe siempre valores con los tipos declarados. |
| Pruebas | Añadidos seis casos en `persistence.test.ts` para raíz `null`, array, objeto vacío, `autoUpdate` no booleano, `outputLanguage` no string y ambos campos inválidos. También se ajusta el round-trip parcial para reflejar el default de idioma. Ejecución local comunicada el 2026-12-28 desde `marketplace/plugins/understand-anything/packages/core`: 1 archivo, 29 pruebas aprobadas, 1 omitida y 0 fallidas. Los seis casos nuevos de normalización aprobaron. |
| Evidencia | Implementación y seis regresiones en `persistence/index.ts` y `persistence.test.ts`; validación local focalizada comunicada el 2026-12-28: 29 aprobadas, 1 omitida y 0 fallidas. CI y QA independiente no ejecutados; quedan para sus cierres globales. |
| Estado por hallazgo | #434: [CORREGIDO]. |
| Estado | [CORREGIDO] Validación focalizada local aprobada: 29 pruebas aprobadas, 1 omitida y 0 fallidas; los seis casos nuevos de normalización pasaron. CI queda para el cierre de remediaciones y QA independiente para el cierre de desarrollo. |
| Revisión QA | Pendiente |

### 6.57. Visibilidad efectiva de exportaciones en extractores de lenguajes (#382, #384–#388 y #390)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-382-390 |
| Hallazgos de origen | #382: exportaciones Go omiten iniciales mayúsculas Unicode; #384: casos Swift no llegan a `exports[]`; #385: miembros de clases/objetos Kotlin privados se exportan; #386: métodos `pub` de tipos Rust privados se exportan; #387: símbolos de namespaces anónimos C++ se exportan; #388: miembros públicos de tipos C# no públicos se exportan; #390: miembros de clases/mixins Dart privados se exportan. |
| Prioridad original | P3 para los siete hallazgos. |
| Componente | Los siete extractores y sus pruebas en `packages/core/src/plugins/extractors/` y `packages/core/src/plugins/extractors/__tests__/`: Go, Swift, Kotlin, Rust, C++, C# y Dart. |
| Vigencia | Confirmada en el cotejo del bloque; las reglas de exportación no incorporaban la visibilidad Unicode o del contenedor correspondiente, y algunos recorridos perdían el contexto de linkage/accesibilidad. |
| Causa raíz | Los extractores evaluaban la visibilidad de forma local —carácter ASCII, miembro individual o modificador del miembro— sin propagar las restricciones impuestas por el contenedor o el ámbito del lenguaje. C++ recorría namespaces sin conservar el contexto de linkage interno; Rust evaluaba los métodos `pub` sin resolver previamente la visibilidad del tipo receptor. |
| Solución implementada | Go: usar `/^\\p{Lu}/u` para la inicial mayúscula Unicode. Swift: agregar los casos de enum a `exports[]` sólo cuando el enum contenedor sea exportable. Kotlin: pasar la visibilidad de clase/objeto a `collectClassBody()`. Rust: precomputar los tipos públicos del ámbito antes de recorrer bloques `impl`, de modo que el orden de declaraciones no altere la exportación de métodos inherentes. C++: propagar un indicador `exportable` por el recorrido y desactivarlo dentro de namespaces anónimos, incluidos los anidados. C#: propagar la accesibilidad del tipo contenedor a métodos, constructores, propiedades y campos. Dart: condicionar los miembros de clases/mixins a la visibilidad de su contenedor y preservar el tratamiento de extensiones; restaurar el bucle de iteración de `collectClassBody()` que contiene las sentencias `continue`. |
| Criterios de aceptación | Las iniciales Unicode de categoría `Lu` se exportan en Go; los casos de enums Swift heredan la visibilidad del enum; miembros de tipos privados Kotlin/C#/Dart no aparecen en `exports[]`; métodos inherentes Rust sólo se exportan cuando el receptor del ámbito es público, sin depender del orden del `impl`; símbolos dentro de namespaces anónimos C++ no se exportan ni a través de namespaces anónimos anidados; las colecciones estructurales de miembros se conservan. |
| Pruebas | Ejecución local focalizada comunicada el 2026-12-28 desde `marketplace/plugins/understand-anything/packages/core`: 7 archivos aprobados y 244/244 pruebas aprobadas. Desglose: Go 27, Swift 48, Kotlin 23, Rust 36, C++ 31, C# 30 y Dart 49. Duración total: 1,23 s. Las suites Dart y Swift cargaron y aprobaron tras restaurar el bucle de iteración de Dart; no hubo fallos ni suites omitidas. |
| Evidencia | Correcciones de implementación y pruebas en los commits `07815bc97dd68e183d12f10d00f65f4a8017bd93`, `c773192629d2774ff54c4aaf349203dda6ca6249`, `ac0cc6a3e51b2859a057b0f289d81dd2616b056b` y `a83021d3a37a1f953a8dac20015640a67aff7cb6`. Validación focalizada local comunicada por el usuario el 2026-12-28: 7/7 archivos y 244/244 pruebas aprobadas. En el tip `a83021d3a37a1f953a8dac20015640a67aff7cb6`, `pnpm run lint:md` validó 118/118 archivos sin incidencias y `git show --check --oneline HEAD` no reportó incidencias. |
| Estado por hallazgo | #382: [CORREGIDO]; #384: [CORREGIDO]; #385: [CORREGIDO]; #386: [CORREGIDO]; #387: [CORREGIDO]; #388: [CORREGIDO]; #390: [CORREGIDO]. |
| Estado | [CORREGIDO] Las siete suites focalizadas aprobaron con 244/244 pruebas y 0 fallos. La validación de desarrollo queda satisfecha. CI se reserva para el cierre global de remediaciones y QA independiente para el cierre de desarrollo. |
| Revisión QA | Pendiente |

### 6.58. Límites de salida MCP y cancelación de evaluaciones de frescura (#21 y #22)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-021-022 |
| Hallazgos de origen | #21 — las herramientas MCP generan respuestas sin presupuesto de salida ni paginación; #22 — las peticiones de frescura abortadas no cancelan los procesos Git del servidor. |
| Prioridad original | P3 para #21 y #22. |
| Componente | #21: `packages/mcp/bin/understand-anything-mcp.mjs`, `packages/mcp/lib/output-pagination.mjs`, `packages/mcp/README.md`, builders de `src/`, `packages/core/src/generations/index.ts` y pruebas MCP/Core/Skill; #22: `packages/core/src/staleness.ts`, `packages/dashboard/vite.config.ts`, `packages/viewer/bin/viewer.mjs` y pruebas focalizadas. |
| Vigencia | #21 confirmado en el tip: handlers y builders generaban contenido completo, la expansión de búsqueda no tenía límite efectivo y el historial cargaba cada grafo para leer metadatos. #22 confirmado: el cliente abortaba `fetch()`, pero el endpoint no transmitía la señal a los procesos Git. |
| Causa raíz | #21: no existía presupuesto común de salida ni cursor de continuación; los builders materializaban listas completas y `listGenerations()` cargaba y validaba cada grafo histórico. #22: la cancelación terminaba en la capa HTTP del cliente; `getGraphFreshnessBatch()` y `runGit()` no recibían ni propagaban `AbortSignal`, y los endpoints Vite/Viewer no vinculaban el cálculo con el cierre de la conexión. |
| Solución implementada | #21: paginador UTF-8 de 48 KiB, `cursor`/`pageBytes`, límites explícitos de nodos/aristas/archivos/entradas, avisos de truncado y listado paginado de manifiestos sin cargar grafos históricos. #22: propagar `AbortSignal` desde cada endpoint HTTP a `getGraphFreshnessBatch()` y a cada `execFile()`; propagar el error de cancelación; abortar el controlador al recibir `aborted` o `close` antes de completar la respuesta; no escribir en una respuesta desconectada. Se conserva el timeout Git de cinco segundos. |
| Criterios de aceptación | #21: cada respuesta respeta 48 KiB; concatenar páginas reconstruye el texto sin huecos ni duplicados; los builders anuncian truncados; historial devuelve páginas de manifiestos sin leer grafos completos. #22: la señal llega a cada comando Git; abortar termina el proceso y rechaza el cálculo con `AbortError`; Vite y Viewer cancelan al desconectarse el cliente; una respuesta completada normalmente no se aborta. |
| Pruebas | Validación integral local comunicada el 2026-12-28 con pnpm `12.30.1`, ejecutada mediante `pnpm run validate` desde la raíz del workspace del plugin; código de salida 0. Build completo, TypeScript y suites del workspace completados sin fallos. MCP `output-pagination.test.mjs`: 2/2; Core `graph-freshness-timeout.test.ts`: 2/2; Dashboard `vite-staleness.test.ts`: 8/8; Viewer `test_viewer.test.mjs`: 16 aprobadas y 2 omitidas, incluida la regresión E2E de desconexión HTTP que verifica la terminación del proceso Git auxiliar y el rechazo `AbortError`. Resultado: Core 1.189 aprobadas/4 omitidas (52 archivos); Dashboard 323/2 (38 archivos); Viewer 16/2 (1 archivo); MCP 29/0 (7 archivos); Plugin 705/13 (32 archivos aprobados y 2 omitidos). Total: 2.262 aprobadas, 21 omitidas y 0 fallidas. Vite emitió advertencias no bloqueantes por `__dirname` y extensión de import con `configLoader: 'native'`, chunks mayores a 500 kB y directiva de módulo de React Compiler. El intento separado desde el workspace del plugin no encontró el script. Posteriormente, `pnpm lint:md` se ejecutó desde la raíz del repositorio y aprobó 118/118 archivos, con 0 incidencias y 0 pendientes. |
| Evidencia | Implementación #22 en `2b381aca8b29646dbc39755eb38804a937489041`; regresión E2E Viewer añadida en `07ea7ee63f453fa75273a148386610b7310c0ce3` y ajuste de aserción en `59bdbf9d825ff1af5e24d36afe8b4772aa9e7ae1`; implementación #21 y pruebas asociadas incluidas en el commit del bloque. Validación local integral comunicada el 2026-12-28: `node scripts/validate.mjs`, código de salida 0; build y suites completados. Vite emitió advertencias no bloqueantes por `__dirname`/extensión de import con `configLoader: 'native'`, chunks mayores a 500 kB y directiva de módulo de React Compiler. CI y QA independiente no ejecutados. |
| Estado por hallazgo | #21: [CORREGIDO]; #22: [CORREGIDO]. |
| Estado | [CORREGIDO] #21 y #22 cumplen los criterios de desarrollo: las suites focalizadas y la validación integral aprobaron; la regresión E2E del Viewer confirmó la cancelación del proceso Git al desconectarse el cliente. CI se reserva para el cierre global de remediaciones y QA independiente para el cierre de desarrollo. |
| Revisión QA | Pendiente |


### 6.59. Correcciones funcionales del Dashboard: layout, navegación, búsqueda y localización (#339–#355)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-339-355 |
| Hallazgos de origen | #339: aristas incidentes a nodos huérfanos; #340: recorrido O(V × E) del inspector de capas; #341: etiquetas de nodos sin localizar; #342: viewport no se reajusta con todos los filtros; #343: resolución incompleta de zh-HK; #344: desglose omite nodos de conocimiento/diseño; #345: aceptación de posiciones ELK incompletas; #346: respuestas obsoletas de historial; #347: Web Storage bloqueado interrumpe Dashboard; #348: panel de lecciones no sigue el breakpoint; #349: lenguajes de demo incompletos; #350: navegación conserva filtros que ocultan el nodo; #351: BFS ineficiente; #352: pluralización inglesa en búsqueda; #353: búsqueda síncrona por pulsación; #354: WarningBanner en inglés; #355: GenerationHistory en inglés. |
| Prioridad original | P3 para los diecisiete hallazgos. |
| Componente | `packages/dashboard/src/components/` (GraphView, NodeInfo, DomainGraphView, GenerationHistory, CodeViewer, ProjectOverview, SearchBar, WarningBanner, PathFinderModal, PortalNode, FlowNode, ContainerNode, LayerClusterNode y DomainClusterNode); `packages/dashboard/src/utils/` (layerInspector, selection-viewport); `packages/dashboard/src/store.ts`; `packages/dashboard/src/locales/`. |
| Vigencia | Cotejada contra el tip remoto de la rama. #339 ya tenía la implementación basada en `retainedIds` y una prueba combinada, por lo que se corrigió el diagnóstico original; los demás hallazgos correspondían a los comportamientos descritos en VAL-005. |
| Causa raíz | Índices y claves de estado incompletos; consumidores que no validaban resultados asíncronos o de layout; navegación que no coordinaba selección y filtros; detección responsive y lenguajes de demo incompletos; cadenas de interfaz codificadas fuera del sistema de locales; trabajo síncrono redundante en búsqueda y BFS. |
| Solución implementada | #339: confirmar el filtrado de edges contra IDs retenidos. #340: indexar edges `contains` por origen y memoizar el inspector. #341: localizar las etiquetas de nodos en los siete catálogos. #342: incluir todos los filtros de nodos en la clave del viewport. #343: mapear `zh-HK`/`zh-MO` a `zh-TW`. #344: incorporar familias knowledge y design al desglose. #345: validar coordenadas ELK y aplicar fallback de cuadrícula. #346: cancelar fetches obsoletos. #347: proteger lecturas/escrituras Web Storage. #348: escuchar el cambio de `matchMedia(1280px)`. #349: ampliar extensiones C/C++/C#/Java. #350: limpiar filtros de visibilidad durante navegación. #351: sustituir `shift()` y copias de rutas por índice de cola y predecesores; dividir la construcción de adyacencia y BFS en tareas de 500 operaciones, con cancelación al desmontar el modal. #352: usar `Intl.PluralRules`. #353: separar valor inmediato del input y búsqueda con debounce. #354–#355: consumir los catálogos localizados en WarningBanner y GenerationHistory. |
| Criterios de aceptación | Las aristas no deben apuntar a nodos eliminados; el inspector debe recorrer la adyacencia sin volver a escanear todas las aristas por nodo; todas las etiquetas y mensajes de estos componentes deben proceder del locale activo; cambios de filtros relevantes deben solicitar ajuste del viewport; `zh-HK` debe seleccionar chino tradicional; los grupos de nodos knowledge/design deben reflejarse en el resumen; DomainGraphView no debe publicar nodos superpuestos por posiciones ELK ausentes; respuestas canceladas no deben mutar estado; Web Storage no debe ser requisito de funcionamiento; CodeViewer debe responder al breakpoint; C/C++/C#/Java deben detectar lenguaje en demo; navegación debe revelar el nodo; BFS debe mantener coste O(V + E); búsqueda debe pluralizar por locale y aplicar debounce sin retrasar la escritura. |
| Pruebas | Validación integral local comunicada el 2026-12-28 desde Windows mediante `pnpm run validate`, ejecutada desde `marketplace/plugins/understand-anything`: código de salida 0. Build de paquetes, TypeScript, Dashboard/Vite y Viewer completados. Core: 52 archivos, 1.189 aprobadas y 4 omitidas; Dashboard: 38 archivos, 324 aprobadas y 2 omitidas; Viewer: 16 aprobadas y 2 omitidas; MCP: 29 aprobadas; Plugin: 705 aprobadas y 13 omitidas. Total: **2.263 aprobadas, 21 omitidas y 0 fallidas**. |
| Evidencia | Los seis catálogos incorporan `warningBanner.graphLoaded` y el helper de `selection-viewport.test.ts` inicializa `graphFilterKey`. La validación integral posterior terminó con código 0: build y suites completados, 2.263 aprobadas, 21 omitidas y 0 fallidas. Vite/Rolldown emitió advertencias no bloqueantes sobre `configLoader: 'native'`, chunks mayores a 500 kB y la directiva `use no memo`. `node scripts/lint-markdown.mjs`, ejecutado desde la raíz del repositorio, aprobó los tres grupos: 47/47, 39/39 y 32/32 archivos. Total: 118/118 validados, 0 pendientes, 0 archivos con incidencias y 0 incidencias; estado OK. Los tres archivos no rastreados preexistentes permanecieron fuera de los cambios. CI y QA independiente no ejecutados. |
| Estado por hallazgo | #339–#355: [CORREGIDO]. |
| Estado | [CORREGIDO] La validación integral de desarrollo aprobó build, TypeScript y las suites: 2.263 pruebas aprobadas, 21 omitidas y 0 fallidas. Markdownlint también aprobó: 118/118 archivos, 0 pendientes y 0 incidencias. CI se reserva para el cierre global de remediaciones y QA independiente para el cierre de desarrollo. |
| Revisión QA | Pendiente |

### 6.60. Validación defensiva de raíces JSON y entradas de nodos/aristas en los mergers (#91, #92 y #95)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-091-092-095 |
| Hallazgos de origen | #91 — `merge-batch-graphs.py` no valida la raíz JSON; #92 — los loaders de grafos de subdominio e informes de aristas pendientes no validan la raíz; #95 — los tres mergers acceden a elementos de nodos/aristas sin garantizar que sean objetos. El flujo del merger de conocimiento también se coteja con #127 (§6.10), sin duplicar su seguimiento. |
| Prioridad original | P3 para los tres hallazgos. |
| Componente | `skills/understand/merge-batch-graphs.py`, `skills/understand/merge-subdomain-graphs.py`, `skills/understand-knowledge/merge-knowledge-graph.py`; suites `tests/skill/understand/test_merge_batch_graphs.py`, `tests/skill/understand/test_merge_subdomain_graphs.py` y `tests/skill/knowledge/test_parse_knowledge_base.py`. |
| Vigencia | Confirmada en el tip `85ea9ea987d0360b2655f28358c990b910f6ab2a`: `load_batch()` y `load_graph()` accedían a `.get()` sin validar la raíz; `load_pending_structural_edges()` hacía lo mismo con informes JSON; `merge_and_normalize()` y `merge_graphs()` recorrían entradas sin validar objetos. El merger de conocimiento ya tenía validación de lote para #127, pero rechazaba el lote completo si una entrada individual era inválida. |
| Causa raíz | Se confundía JSON sintácticamente válido con un objeto que cumple el contrato; los arrays se validaban superficialmente o sus elementos se recorrían directamente; la validación no estaba aplicada también en los puntos de entrada directos de las funciones de merge. |
| Solución implementada | `load_batch()` y `load_graph()` rechazan raíces que no sean objetos y colecciones `nodes`/`edges` que no sean arrays. Los loaders filtran elementos no objeto y registran advertencias. `merge_and_normalize()` y `merge_graphs()` aplican defensas equivalentes para llamadas directas; el merger de subdominios también valida los informes `merge-report.json` y sus `droppedEdges`. `sanitize_analysis_batch()` valida la raíz/colecciones del merger de conocimiento, filtra nodos sin ID y aristas sin endpoints válidos, conserva los elementos válidos y comunica los descartes por archivo. |
| Criterios de aceptación | Las raíces `null`, listas, cadenas y números no provocan excepciones ni abortan el procesamiento de otros archivos. Las colecciones que no sean arrays se rechazan con advertencia. Las entradas no objeto se descartan individualmente y no impiden procesar los hermanos válidos. Los objetos incompletos se someten a las validaciones semánticas ya existentes; no se convierten en relaciones o nodos válidos por defecto. |
| Pruebas | Las suites focalizadas `test_merge_batch_graphs`, `test_merge_subdomain_graphs` y `test_parse_knowledge_base` se ejecutaron: 139 aprobadas, 8 omitidas por limitaciones del filesystem Windows y 0 fallidas. |
| Evidencia | Implementación y regresiones remotas en `90892ee3e6253507898aea6d19905a4b3cf7a83e` y `ff64973974df79b49ecde80e448b4e91310606b1`. La ejecución focalizada Python de A.123 aprobó 139 pruebas, omitió 8 por limitaciones de filesystem Windows y no registró fallos. |
| Estado por hallazgo | #91: [CORREGIDO]; #92: [CORREGIDO]; #95: [CORREGIDO]. |
| Estado | [CORREGIDO] Las suites focalizadas Python aprobaron 139 pruebas; 8 quedaron omitidas por limitaciones del filesystem Windows y 0 fallaron. |
| Revisión QA | Pendiente |

### 6.61. Coherencia de filtros, historial y navegación de búsqueda del Dashboard (#26–31)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-026-031 |
| Hallazgos de origen | #26 — vecindarios globales ignoran filtros de aristas; #27 — historial restaura sólo el ID; #28 — desactivar foco elimina selección; #29 — búsqueda incluye nodos sin destino visible; #30 — resultados pueden quedar excluidos por filtros de nodos; #31 — búsqueda estructural no cambia el modo de dominio. |
| Prioridad original | #26 P3; #27 P2; #28 P3; #29 P3; #30 P3; #31 P3. |
| Componente | `packages/dashboard/src/store.ts`, `components/GraphView.tsx`, `components/SearchBar.tsx`, `utils/graphFilters.ts`; regresiones en `__tests__/store-navigation.test.ts`, `utils/graphFilters.test.ts` y `components/__tests__/SearchBar.test.ts`. |
| Vigencia | Confirmada en el tip previo al bloque: GraphView derivaba vecindarios desde `graph.edges` sin filtrar; el historial sólo conservaba IDs; `setFocusNode(null)` limpiaba también la selección; SearchEngine indexaba todos los nodos; la selección de resultados no cambiaba `viewMode`. #30 ya tenía limpieza de filtros en `navigateToNodeInLayer()`, pero carecía de prueba específica que acreditara todas las dimensiones. |
| Causa raíz | Estado de navegación distribuido entre selección, foco, historial, proyección, filtros y modo de vista sin un contrato único de transición; el buscador indexaba nodos que no tenían destino navegable y las proyecciones de símbolos calculaban vecinos antes de aplicar el filtro de aristas. |
| Solución implementada | Se centraliza el filtrado de aristas mediante `filterEdgesByCategory()` y se reutiliza el mismo conjunto para expansión, vecindarios y renderizado. El historial mantiene snapshots del modo de vista, dominio, capa, detalle, visibilidad de funciones, proyección global, foco y filtros; `selectNode()`, `navigateToNodeInLayer()` y `navigateToDomain()` los capturan, y las acciones de retorno los restauran. Desactivar foco sólo limpia `focusNodeId`. El índice de búsqueda se limita a nodos con capa o archivo contenedor resoluble; los símbolos con `filePath` conservan el fallback al archivo. `navigateToNodeInLayer()` limpia filtros de nodos que excluirían el destino. SearchBar cambia a modo estructural antes de navegar a un resultado estructural. |
| Criterios de aceptación | Los vecindarios sólo incluyen conexiones permitidas por `edgeCategories`; volver por ESC o índice restaura el contexto de proyección y filtros; desactivar foco conserva la selección; resultados sin destino visible no se ofrecen; la selección de búsqueda limpia los filtros de nodo incompatibles; resultados estructurales seleccionados desde dominio/conocimiento abren la vista estructural antes de navegar. |
| Pruebas | La suite completa Vitest Dashboard se ejecutó después de incorporar las regresiones de este bloque: 48 archivos, 390 pruebas aprobadas, 2 omitidas y 0 fallidas. Este resultado no incluye las regresiones añadidas posteriormente para ELK `parentId` vacío (commit `e62f59d`) ni las pruebas Figma (commit `f23c709`). |
| Evidencia | Commits de implementación y pruebas: `82f15e60fe55b7e323ad2511bcddcc51e8c1ecd6`, `2a2eba5908d01710f48b898d0903bd45b47b002a`, `284d862fdc8d30843102438d5ef887779c493a23`, `a07dd102722231ae9aa36d80832a369c6802b2a4`, `b21bcb7f36ad6e967dc68b3d74844458960f7c68`, `5fd110e87c15eabfc5303ef7999d2bbb00558d2f` y `70ad5c820a00b2ac089be876491008089f874f5b`. La suite completa Dashboard posterior a estas incorporaciones aprobó 390 pruebas, omitió 2 y no registró fallos (A.123). |
| Estado por hallazgo | #26–#31: [CORREGIDO]. |
| Estado | [CORREGIDO] La suite completa Dashboard aprobó 390 pruebas, con 2 omitidas y 0 fallidas. |
| Revisión QA | Pendiente |

### 6.62. Navegación de flujos y exportación de la vista de dominio (#33–34)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-033-034 |
| Hallazgos de origen | #33 — abrir un flujo desde el panel de dominio duplica el dominio en el historial; #34 — PNG/SVG exporta la instancia estructural mientras se visualiza el grafo de dominio. |
| Prioridad original | P3 para ambos hallazgos. |
| Componente | `packages/dashboard/src/store.ts`, `components/DomainClusterNode.tsx`, `components/DomainGraphView.tsx`, `components/NodeInfo.tsx`, `components/ExportMenu.tsx`; regresiones en `__tests__/store-navigation.test.ts` y `components/__tests__/ExportMenu.contract.test.ts` y `utils/export-layout.test.ts`. |
| Vigencia | Confirmada en el tip previo al bloque: la secuencia `navigateToDomain()` + `selectNode()` podía registrar dos veces el dominio; `ExportMenu` leía exclusivamente `reactFlowInstance`, registrada por `GraphView`, aunque `DomainGraphView` monta otra instancia React Flow. |
| Causa raíz | Las transiciones de contexto y selección se registraban como acciones independientes sin reconocer el dominio ya seleccionado; la exportación dependía de una instancia global sin distinguir qué vista la había creado. |
| Solución implementada | `navigateToDomain()` evita registrar de nuevo el dominio seleccionado por `DomainClusterNode`, no vuelve a insertar el mismo dominio al abrir un flujo dentro del dominio activo y limpia `selectedNodeId` al entrar al detalle. Se añade `domainReactFlowInstance` independiente; `DomainGraphView` la registra con `onInit` y la limpia al desmontarse; `ExportMenu` selecciona la instancia de acuerdo con `viewMode`. La exportación JSON conserva su contrato estructural y no se modifica. |
| Criterios de aceptación | Abrir el detalle de un dominio y seleccionar un flujo produce una sola entrada de historial para el estado anterior; navegar entre flujos del mismo dominio no vuelve a insertar el dominio; PNG/SVG en vista de dominio obtienen nodos/aristas de la instancia de dominio; al salir de la vista, la referencia de dominio se limpia y la exportación estructural vuelve a usar la instancia estructural. |
| Pruebas | La suite completa Vitest Dashboard se ejecutó después de incorporar las regresiones de este bloque: 48 archivos, 390 pruebas aprobadas, 2 omitidas y 0 fallidas. Este resultado no incluye las regresiones añadidas posteriormente para ELK `parentId` vacío (commit `e62f59d`) ni las pruebas Figma (commit `f23c709`). |
| Evidencia | Commit de implementación y regresiones `68077e48e72eb147e76ba6e3bfde764e1f0a74b1`. |
| Estado por hallazgo | #33–34: [CORREGIDO]. |
| Estado | [CORREGIDO] La suite completa Dashboard aprobó 390 pruebas, con 2 omitidas y 0 fallidas. |
| Revisión QA | Pendiente |

### 6.63. Nombres accesibles y anuncio de errores en formularios (#39 y #41)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-039-041 |
| Hallazgos de origen | #39 — el combobox de búsqueda no tiene nombre accesible; #41 — el campo de token no tiene nombre accesible y sus errores no se anuncian ni se asocian al campo. |
| Prioridad original | P3 para ambos hallazgos. |
| Componente | `packages/dashboard/src/components/SearchBar.tsx`, `components/TokenGate.tsx`; regresiones en `components/__tests__/SearchBar.test.ts` y `components/__tests__/TokenGate.test.ts`. |
| Vigencia | Confirmada en el tip previo al bloque: SearchBar sólo exponía placeholder y atributos de combobox; TokenGate sólo exponía placeholder y un párrafo de error sin relación programática ni región viva. |
| Causa raíz | Se consideró el placeholder suficiente para identificar los controles y no se relacionaron los mensajes de validación con el campo ni con una región de anuncio. |
| Solución implementada | SearchBar añade un `aria-label` localizado derivado de `t.search.placeholder`. TokenGate añade `aria-label="Access token"`, `aria-invalid`, `aria-describedby` condicional y `role="alert"` con ID estable en el mensaje de error. |
| Criterios de aceptación | Ambos campos tienen nombre accesible; el estado inválido del token se comunica; cuando existe error, el campo referencia el mensaje y el lector de pantalla recibe el anuncio. |
| Pruebas | La suite completa Vitest Dashboard se ejecutó después de incorporar las regresiones de este bloque: 48 archivos, 390 pruebas aprobadas, 2 omitidas y 0 fallidas. Este resultado no incluye las regresiones añadidas posteriormente para ELK `parentId` vacío (commit `e62f59d`) ni las pruebas Figma (commit `f23c709`). |
| Evidencia | Commit `3f2a8a5675c4f655eacce9d038274810ed6566d6`. |
| Estado por hallazgo | #39 y #41: [CORREGIDO]. |
| Estado | [CORREGIDO] La suite completa Dashboard aprobó 390 pruebas, con 2 omitidas y 0 fallidas. |
| Revisión QA | Pendiente |

### 6.64. Gestión de foco y aislamiento de diálogos (#35–38 y #40)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-035-040 |
| Hallazgos de origen | #35 — drawer móvil cerrado sigue expuesto al teclado; #36 — Path Finder sin gestión de foco/modal; #37 — Code Viewer expandido sin aislamiento/foco; #38 — ayuda de atajos sin trampa de foco; #40 — onboarding sin aislamiento de fondo. |
| Prioridad original | #35 P2; #36 P2; #37 P2; #38 P2; #40 P2. |
| Componente | `hooks/useDialogFocus.ts`, `App.tsx`, `components/MobileLayout.tsx`, `MobileDrawer.tsx`, `PathFinderModal.tsx`, `CodeViewer.tsx`, `KeyboardShortcutsHelp.tsx`, `OnboardingOverlay.tsx`; contrato en `components/__tests__/DialogAccessibility.test.ts`. |
| Causa raíz | Los overlays compartían estilos visuales, pero no un contrato común de foco, navegación por teclado ni aislamiento semántico del contenido de fondo; el drawer cerrado permanecía montado y alcanzable. |
| Solución implementada | Se añade `useDialogFocus()` para foco inicial, trampa Tab/Shift+Tab, redirección de foco externo y restauración. El contenido de fondo se marca `inert` y `aria-hidden` mientras un diálogo está abierto. El drawer cerrado es `inert`/`aria-hidden`; Path Finder, Code Viewer, ayuda de atajos y onboarding declaran semántica modal y título accesible. Escape se procesa en el diálogo activo para evitar que el atajo global ejecute una segunda transición. |
| Criterios de aceptación | Al abrir cada diálogo el foco entra en su panel y no escapa con Tab; al cerrar vuelve al disparador disponible; el fondo no recibe foco ni se expone al lector de pantalla; el drawer cerrado no aporta controles tabulables; Escape cierra sólo el diálogo activo. |
| Pruebas | La suite completa Vitest Dashboard se ejecutó después de incorporar las regresiones de este bloque: 48 archivos, 390 pruebas aprobadas, 2 omitidas y 0 fallidas. Este resultado no incluye las regresiones añadidas posteriormente para ELK `parentId` vacío (commit `e62f59d`) ni las pruebas Figma (commit `f23c709`). |
| Evidencia | Commits `df5ee522f867af647c2cf3935ba8ae198f290e3a`, `515d081cb5fb1bb2b7bbf8508e3d82525353ba7c`, `5987bce661ec82363f7efbb7d7c7bf134749e516`, `75d630220e056e49973ca893ebca88fa8d390eeb` y `58a5c78a0e7d0d49bdac310226d9d6f7b357f4e2`. |
| Estado por hallazgo | #35–38 y #40: [CORREGIDO]. |
| Estado | [CORREGIDO] La suite completa Dashboard aprobó 390 pruebas, con 2 omitidas y 0 fallidas. |
| Revisión QA | Pendiente |

### 6.65. Activación por teclado y estado accesible de controles (#43, #51, #53 y #55)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-043-051-053-055 |
| Hallazgos de origen | #43 — nodos del canvas sólo responden a puntero; #51 — ThemePicker no comunica expansión ni restaura foco; #53 — PersonaSelector no expone opción activa; #55 — atajos globales interfieren con controles enfocados. |
| Prioridad original | P3 para los cuatro hallazgos. |
| Componente | Nodos `CustomNode`, `LayerClusterNode`, `PortalNode`, `DomainClusterNode`, `FlowNode`, `StepNode`; `ThemePicker`, `PersonaSelector`, `hooks/useKeyboardShortcuts.ts`; helper `utils/keyboard.ts`; pruebas `utils/keyboard.test.ts` y `components/__tests__/KeyboardAccessibility.test.ts`. |
| Causa raíz | Las acciones de los nodos se asociaban sólo a `onClick`/doble clic; los controles de cabecera comunicaban el estado sólo visualmente; el listener global filtraba únicamente algunos campos de texto y no el resto de controles enfocados. |
| Solución implementada | Se centraliza la detección Enter/Espacio y se añade activación por teclado con foco visible a nodos estructurales y de dominio. DomainCluster incorpora un botón interno explícito para navegar, manteniendo la selección del grupo separada. ThemePicker expone `aria-expanded`/`aria-controls` y devuelve foco al disparador con Escape. PersonaSelector expone `aria-pressed`. Los atajos globales se omiten cuando el foco está en controles nativos, roles interactivos o elementos con `tabIndex`; Escape queda como excepción contextual y los diálogos/popovers activos detienen su propagación. |
| Criterios de aceptación | Selección, drill-in y navegación se pueden activar con teclado; los handles no disparan accidentalmente la acción del nodo; ThemePicker comunica estado y restaura foco; PersonaSelector comunica selección; las teclas usadas dentro de controles no activan atajos globales incompatibles, mientras Escape conserva los cierres intencionales. |
| Pruebas | La suite completa Vitest Dashboard se ejecutó después de incorporar las regresiones de este bloque: 48 archivos, 390 pruebas aprobadas, 2 omitidas y 0 fallidas. Este resultado no incluye las regresiones añadidas posteriormente para ELK `parentId` vacío (commit `e62f59d`) ni las pruebas Figma (commit `f23c709`). |
| Evidencia | Commits `eea508c5533e33addfbffce2588e39275ca09aed`, `e84add6e885c48a19e9a977e8dba8c8e13d84647` y `b123ee3fc490feef68686a758c74ba08388ec0d7`. |
| Estado por hallazgo | #43, #51, #53 y #55: [CORREGIDO]. |
| Estado | [CORREGIDO] La suite completa Dashboard aprobó 390 pruebas, con 2 omitidas y 0 fallidas. La revisión manual de teclado/lector de pantalla corresponde al QA global. |
| Revisión QA | Pendiente |

### 6.66. Agregación de conexiones entre capas y claves de pares no ambiguas (#45 y #58)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-045-058 |
| Hallazgos de origen | #45 — `aggregateLayerEdges()` asignaba un único `layerId` por nodo y perdía conexiones de nodos compartidos; #58 — la clave concatenada de pares de capas podía colisionar cuando los IDs contenían separadores. |
| Prioridad original | #45: P2; #58: P3. |
| Componente | `packages/dashboard/src/utils/edgeAggregation.ts`; pruebas en `utils/__tests__/edgeAggregation.test.ts`; consumidor inspeccionado `components/GraphView.tsx`. |
| Causa raíz | El índice nodo→capa modelaba una pertenencia exclusiva mediante `Map<string,string>`; además, la clave concatenada no codificaba inequívocamente ambos IDs y podía fusionar pares distintos. |
| Solución implementada | El índice pasa a `Map<string,Set<string>>`. Para cada arista original se generan todos los pares no ordenados y distintos entre pertenencias de ambos extremos; un `Set` local deduplica el mismo par dentro de esa arista. La clave canónica codifica la longitud de ambos IDs antes de sus valores, evitando colisiones por separadores. |
| Criterios de aceptación | Un nodo compartido contribuye a todas sus conexiones de capa; una arista no duplica el mismo par por aparecer en ambas orientaciones; aristas originales diferentes incrementan el contador; pares cuyos IDs contienen separadores permanecen independientes; `computePortals()` refleja los destinos correctos para cada capa. |
| Pruebas | La suite completa Vitest Dashboard se ejecutó después de incorporar las regresiones de este bloque: 48 archivos, 390 pruebas aprobadas, 2 omitidas y 0 fallidas. Este resultado no incluye las regresiones añadidas posteriormente para ELK `parentId` vacío (commit `e62f59d`) ni las pruebas Figma (commit `f23c709`). |
| Evidencia | Implementación de pertenencias múltiples y clave con longitud prefijada en `edgeAggregation.ts`, commit `fb327b4da800517ee55dac85ef450996379d1f88`; regresión específica de #58 incorporada en `edgeAggregation.test.ts` en esta actualización. |
| Estado por hallazgo | #45: [CORREGIDO]; #58: [CORREGIDO]. |
| Estado | [CORREGIDO] La suite completa Dashboard aprobó 390 pruebas, con 2 omitidas y 0 fallidas. |
| Revisión QA | Pendiente |

La clave de pares usa longitud prefijada para conservar la identidad aun cuando los IDs contengan el separador que utilizaba la implementación anterior. La regresión específica utiliza los pares `("a|b", "c")` y `("a", "b|c")`. #45 y #58 comparten la misma función y el mismo ciclo de validación; no se duplican cambios en `GraphView.tsx`.

### 6.67. Localización integral de paneles y diagnósticos (#44, #46–50, #52 y #54)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-044-054-LOCALIZATION |
| Hallazgos de origen | #44 — FilterPanel con encabezados/opciones en inglés; #46 — LearnPanel con etiquetas en inglés; #47 — LayerClusterNode/NodeInfo con textos y nombres accesibles sin traducir; #48 — StalenessBanner no localizado; #49 — controles móviles y tooltip de archivos en inglés; #50 — errores de exportación en inglés; #52 — grupos y estado vacío de DiffToggle en inglés; #54 — métricas Files/Classes/Functions sin traducir. |
| Prioridad original | P2/P3 según hallazgo. |
| Componentes | `FilterPanel.tsx`, `LearnPanel.tsx`, `LayerClusterNode.tsx`, `NodeInfo.tsx`, `WarningBanner.tsx` (inspección), `StalenessBanner.tsx`, `MobileLayout.tsx`, `FileExplorer.tsx`, `ExportMenu.tsx`, `DiffToggle.tsx`, `ProjectOverview.tsx`. |
| Catálogos | `src/locales/en.ts`, `zh.ts`, `zh-TW.ts`, `ja.ts`, `ko.ts`, `ru.ts`, `vi.ts`. Se añaden claves equivalentes en los siete idiomas para paneles, aria-labels, errores de exportación, diffs, métricas y frescura de grafos. |
| Causa raíz | Varios componentes mezclaban el catálogo de i18n con literales ingleses; StalenessBanner construía los mensajes fuera del catálogo; los tests sólo comparaban la forma de claves de Vietnamese contra English. |
| Solución implementada | Los componentes consumen el catálogo activo; los mensajes con parámetros interpolan `{step}`, `{path}`, `{error}`, `{count}`, `{subject}` y `{fileSummary}`. StalenessBanner recibe las traducciones seleccionadas. La cobertura de `locales.test.ts` compara todos los catálogos contra English. |
| Corrección de alcance | WarningBanner ya utilizaba `t.warningBanner` y sus claves estaban presentes en los siete idiomas; no se cambió. La brecha real de #48 estaba en StalenessBanner. VAL-005 registra esta precisión en A.117. |
| Pruebas | La suite completa Vitest Dashboard se ejecutó después de incorporar las regresiones de este bloque: 48 archivos, 390 pruebas aprobadas, 2 omitidas y 0 fallidas. Este resultado no incluye las regresiones añadidas posteriormente para ELK `parentId` vacío (commit `e62f59d`) ni las pruebas Figma (commit `f23c709`). |
| Evidencia | Commit `20a66d341888b9d0b76494cdf2a64ac9608cc977`. |
| Estado por hallazgo | #44, #46, #47, #48, #49, #50, #52 y #54: [CORREGIDO]. |
| Estado | [CORREGIDO] La suite completa Dashboard aprobó 390 pruebas, con 2 omitidas y 0 fallidas. |
| Revisión QA | Pendiente |

### 6.68. Identidad de aristas paralelas y deduplicación de estadísticas de capa (#56 y #57)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-056-057 |
| Hallazgos de origen | #56 — IDs de React Flow colisionan para relaciones paralelas; #57 — `computeLayerStats()` cuenta repetidamente IDs duplicados en `layer.nodeIds`. |
| Prioridad original | P2/P3 según hallazgo. |
| Componentes | `KnowledgeGraphView.tsx`, `utils/graph-edge-identity.ts`, `utils/graph-edge-identity.test.ts`, `utils/layerStats.ts` y `utils/__tests__/layerStats.test.ts`. |
| Causa raíz | La identidad de las aristas necesita incorporar sus metadatos; las estadísticas recorrían `layer.nodeIds` sin deduplicar IDs repetidos. |
| Solución implementada | Se confirma el uso de `graphEdgeIdentityKey()` para construir IDs de aristas con sus metadatos y se amplían sus pruebas para `direction`, `description` y `weight`. `computeLayerStats()` añade un conjunto de IDs visitados y contabiliza cada nodo resuelto una vez. |
| Criterios de aceptación | Aristas paralelas con metadatos distintos tienen IDs distintos; la identidad se mantiene determinista; nodos duplicados no alteran `resolvedCount` ni la proporción de complejidad. |
| Pruebas | La suite completa Vitest Dashboard se ejecutó después de incorporar las regresiones de este bloque: 48 archivos, 390 pruebas aprobadas, 2 omitidas y 0 fallidas. Este resultado no incluye las regresiones añadidas posteriormente para ELK `parentId` vacío (commit `e62f59d`) ni las pruebas Figma (commit `f23c709`). |
| Evidencia | Commit `dd3a1ce3ec0b8122aa19f261d519f6f28873c467`. |
| Estado por hallazgo | #56 y #57: [CORREGIDO]. |
| Estado | [CORREGIDO] La suite completa Dashboard aprobó 390 pruebas, con 2 omitidas y 0 fallidas. |
| Revisión QA | Pendiente |

### 6.69. Recuperación determinista ante fallos ELK en Stage 1 y Stage 2 (#59 y #60)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-059-060 |
| Hallazgos de origen | #59 — el fallo de Stage 2 no dejaba caché terminal y mantenía el viewport bloqueado; #60 — Stage 1 podía confirmar nodos sin coordenadas o permanecer en cálculo cuando ELK rechazaba la operación. |
| Prioridad original | #59: P3; #60: P3. |
| Componente | `packages/dashboard/src/components/GraphView.tsx`, `DomainGraphView.tsx`, `utils/elk-layout.ts`, `utils/layout.ts`, `utils/stage2-layout.ts` y `store.ts`. |
| Causa raíz | Stage 2 descartaba el error sin publicar incidencia ni crear una entrada de caché, por lo que el contenedor seguía pendiente. Stage 1 fusionaba resultados incompletos con posiciones iniciales y sus capturas estrictas no confirmaban un estado terminal. DomainGraphView tampoco recuperaba el rechazo estricto. |
| Solución implementada | Se valida que cada nodo solicitado tenga coordenadas finitas. Los consumidores Stage 1 usan un fallback de cuadrícula determinista y publican una incidencia fatal antes de confirmar el layout como listo. Stage 2 registra una entrada terminal `status: error`, publica el error y deja de bloquear el viewport; colapsar y expandir elimina esa entrada para permitir un reintento. DomainGraphView aplica el mismo fallback ante resultado incompleto o rechazo. |
| Criterios de aceptación | Ninguna vista confirma un layout ELK incompleto como coordenadas válidas; los fallos Stage 1 dejan una topología visible con posiciones deterministas y diagnóstico; los fallos Stage 2 no mantienen `stage2Pending`; el error es visible y el usuario puede reintentar mediante colapsar/expandir; una ejecución exitosa sustituye el estado de error. |
| Pruebas | La suite completa Vitest Dashboard se ejecutó después de incorporar las regresiones de este bloque: 48 archivos, 390 pruebas aprobadas, 2 omitidas y 0 fallidas. Este resultado no incluye las regresiones añadidas posteriormente para ELK `parentId` vacío (commit `e62f59d`) ni las pruebas Figma (commit `f23c709`). |
| Evidencia | Implementación y regresiones incorporadas en los commits del bloque. La suite completa Dashboard posterior aprobó 390 pruebas, omitió 2 y no registró fallos; resultado detallado en UA-VAL-005 A.123. |
| Estado por hallazgo | #59: [CORREGIDO]; #60: [CORREGIDO]. |
| Estado | [CORREGIDO] La suite completa Dashboard aprobó 390 pruebas, con 2 omitidas y 0 fallidas. |
| Revisión QA | Pendiente |

La caché de error es terminal para el ciclo actual: no genera reintentos automáticos ni bloquea el ajuste del viewport. El usuario puede solicitar un nuevo cálculo colapsando y expandiendo el contenedor; el cambio de vista o de filtros también limpia las cachés existentes.

### 6.70. Integridad léxica y rangos de origen en parsers GraphQL, YAML, Terraform y Protobuf (#67–#70)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-067-070 |
| Hallazgos de origen | #67 — union/scalar GraphQL heredaban campos y rangos de bloques posteriores; #68 — cada elemento YAML de raíz array recibía el rango de todo el documento; #69 — Terraform contaba llaves dentro de strings, comentarios y heredocs; #70 — Protobuf contaba llaves dentro de strings y comentarios. |
| Prioridad original | #67: P3; #68: P3; #69: P2; #70: P2. |
| Componente | Parsers `graphql-parser.ts`, `yaml-parser.ts`, `terraform-parser.ts`, `protobuf-parser.ts` y nuevo scanner léxico compartido `brace-scanner.ts`. |
| Causa raíz | Los parsers calculaban límites con búsquedas de `}` o contadores de llaves sin estado léxico; YAML descartaba los offsets de los nodos AST al convertir el documento a objetos JavaScript. |
| Solución implementada | GraphQL extrae campos solo de definiciones con bloque y calcula límites con cierre balanceado; YAML usa `parseDocument()` y los rangos de cada nodo de secuencia; Terraform y Protobuf usan un scanner compartido que ignora strings/comentarios y, en HCL, heredocs. |
| Criterios de aceptación | Union/scalar no absorben campos ni líneas de otras definiciones; cada elemento de array YAML conserva su propio rango; llaves en literales, comentarios o heredocs no cierran bloques; bloques posteriores conservan rangos correctos. |
| Pruebas | Las pruebas focalizadas `parsers.test.ts` y `brace-scanner.test.ts` aprobaron 73/73; la suite completa Core registró 1.196 aprobadas, 4 omitidas y 0 fallidas. |
| Evidencia | La suite focalizada de parsers aprobó 73 pruebas y la suite completa Core aprobó 1.196, con 4 omitidas y 0 fallidas; resultados registrados en UA-VAL-005 A.123. |
| Estado por hallazgo | #67: [CORREGIDO]; #68: [CORREGIDO]; #69: [CORREGIDO]; #70: [CORREGIDO]. |
| Estado | [CORREGIDO] Las pruebas focalizadas de parsers aprobaron 73/73; la suite completa Core aprobó 1.196 pruebas, con 4 omitidas y 0 fallidas. |
| Revisión QA | Pendiente |

El scanner recibe opciones léxicas por lenguaje para no confundir delimitadores de bloques con contenido textual; YAML conserva los offsets de origen del AST en vez de reconstruir rangos desde nombres.

### 6.71. Coherencia de persona y aislamiento de sidecars por proyecto (#61 y #62)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-061-062 |
| Hallazgos de origen | #61 — cambiar de persona desde una proyección global podía conservar el modo Files/Classes/FN/All; #62 — `/config.json` y `/meta.json` podían resolver sidecars desde otro proyecto cuando no existían junto al grafo seleccionado. |
| Prioridad original | #61: P3; #62: P2. |
| Componente | `packages/dashboard/src/store.ts`, `store.functions.test.ts`, `vite.config.ts` y `vite-generations.test.ts`. |
| Causa raíz | La transición de persona debía limpiar las banderas de proyección temporal y selección; la resolución de sidecars debía estar ligada al directorio del `knowledge-graph.json` seleccionado, no a búsquedas globales del workspace. |
| Solución implementada | `setPersona()` limpia `projectSymbolViewActive`, `projectAllViewActive`, estado de funciones, selección y foco. `sidecarFileCandidates()` limita config/meta al directorio del grafo seleccionado; no consulta el cwd como fallback. Se amplió la cobertura de transiciones y aislamiento entre proyectos. |
| Criterios de aceptación | Cambiar a persona no técnica desde Files, Classes, FN o All vuelve a Overview sin selección ni proyección residual; sidecars de otro proyecto nunca se sirven como config/meta del grafo activo; los defaults y 404 se mantienen cuando faltan sidecars locales. |
| Pruebas | La suite completa Vitest Dashboard se ejecutó después de incorporar las regresiones de este bloque: 48 archivos, 390 pruebas aprobadas, 2 omitidas y 0 fallidas. Este resultado no incluye las regresiones añadidas posteriormente para ELK `parentId` vacío (commit `e62f59d`) ni las pruebas Figma (commit `f23c709`). |
| Evidencia | La suite completa Dashboard posterior a la incorporación de las regresiones aprobó 390 pruebas, omitió 2 y no registró fallos; resultado registrado en UA-VAL-005 A.123. |
| Estado por hallazgo | #61: [CORREGIDO]; #62: [CORREGIDO]. |
| Estado | [CORREGIDO] La suite completa Dashboard aprobó 390 pruebas, con 2 omitidas y 0 fallidas. |
| Revisión QA | Pendiente |

Las pruebas distinguen el estado de la UI del directorio físico del proyecto: una transición de persona limpia proyecciones y un sidecar solo puede pertenecer al grafo que lo acompaña.

### 6.72. Fidelidad integral de exportación PNG/SVG: vista activa, coordenadas anidadas e i18n (#34, #50 y #63)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-034-050-063-EXPORT |
| Hallazgos de origen | #34 — exportar desde dominio usaba la instancia estructural; #50 — los errores SVG conservaban literales en inglés; #63 — nodos hijos de contenedores se exportaban con coordenadas relativas. Las remediaciones base de #34 y #50 constan en §§6.62 y 6.67. |
| Prioridad original | P3 para los tres hallazgos. |
| Componente | `packages/dashboard/src/components/ExportMenu.tsx`, `utils/export-layout.ts`, `DomainGraphView.tsx` y catálogos `src/locales/`. |
| Causa raíz | El menú debía seleccionar la instancia de la vista activa; el cálculo SVG usaba `node.position` local para límites, aristas y nodos; dos alertas de exportación SVG no consumían el catálogo. |
| Solución implementada | Selector explícito de instancia estructural/dominio; posiciones absolutas obtenidas de `getInternalNode().internals.positionAbsolute` con acumulación de ancestros como fallback; dimensiones medidas compartidas por bounding box, aristas y primitivas SVG; errores SVG conectados a `t.export.errors`. |
| Criterios de aceptación | PNG/SVG usan la instancia de la vista visible; hijos anidados se dibujan en coordenadas absolutas y el bounding box usa esas mismas coordenadas; las alertas SVG usan el locale activo; la salida PNG rasteriza el SVG corregido. |
| Pruebas | La suite completa Vitest Dashboard se ejecutó después de incorporar las regresiones de este bloque: 48 archivos, 390 pruebas aprobadas, 2 omitidas y 0 fallidas. Este resultado no incluye las regresiones añadidas posteriormente para ELK `parentId` vacío (commit `e62f59d`) ni las pruebas Figma (commit `f23c709`). |
| Evidencia | La suite completa Dashboard posterior a la incorporación de las regresiones aprobó 390 pruebas, omitió 2 y no registró fallos; resultado registrado en UA-VAL-005 A.123. |
| Estado por hallazgo | #34: [CORREGIDO]; #50: [CORREGIDO]; #63: [CORREGIDO]. |
| Estado | [CORREGIDO] La suite completa Dashboard aprobó 390 pruebas, con 2 omitidas y 0 fallidas. |
| Revisión QA | Pendiente |

Este registro integra sin duplicar el seguimiento previo de #34 (§6.62) y #50 (§6.67); el cambio funcional nuevo de coordenadas anidadas corresponde a #63.


### 6.73. Diff de eliminaciones e integridad compartida del historial de generaciones (#64–#66)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-064-066 |
| Hallazgos de origen | #64 — las eliminaciones no activaban Diff ni marcaban dependientes supervivientes; #65 — Viewer no validaba cada manifiesto histórico contra su grafo; #66 — el historial remoto MCP devolvía manifiestos sin verificar el snapshot. |
| Prioridad original | P3 para los tres hallazgos. |
| Componentes | `scripts/generation/publish-graph.mjs`, `scripts/generation/generation-pipeline.test.mjs`, `packages/viewer/bin/viewer.mjs`, `packages/viewer/package.json`, `packages/viewer/tests/test_viewer.test.mjs`, `packages/core/src/generations/remote.ts` y `remote.test.ts`. |
| Causa raíz | El diff incremental sólo consultaba el grafo nuevo; Viewer mantenía una ruta de lectura histórica independiente y menos estricta que Core; el listado remoto validaba manifiestos sin descargar los grafos correspondientes. |
| Solución implementada | El diff compara nodos y aristas de las generaciones anterior y actual, conserva los IDs eliminados en el overlay y calcula el impacto sólo sobre nodos supervivientes. Viewer importa `validateGraph()` desde el subpath de esquema de Core, valida checksum, estado, esquema, commit y contadores en cada generación histórica y excluye entradas inválidas. El historial remoto valida el grafo de cada entrada de la página mediante el cargador `readGeneration()`, tanto con índice compacto como con enumeración Git de fallback. |
| Criterios de aceptación | Una eliminación activa Diff y marca dependientes supervivientes sin intentar navegar a nodos ausentes; Viewer no presenta manifiestos históricos incoherentes ni compara grafos estructuralmente inválidos; MCP no devuelve entradas de historial cuyo checksum, esquema, commit, contadores o estructura no coincidan. |
| Pruebas | Core remote.test.ts: 19/19 aprobadas; Viewer test_viewer.test.mjs: 18 aprobadas, 2 omitidas; build Viewer aprobado; pipeline generation-pipeline.test.mjs: 4/4 aprobadas previamente. |
| Evidencia | Cambios de implementación y pruebas registrados conjuntamente en UA-VAL-005 A.124. |
| Estado por hallazgo | #64: [VALIDADO]; #65: [VALIDADO]; #66: [VALIDADO]. |
| Estado | [VALIDADO] Regresiones focalizadas aprobadas. CI y QA manual independiente pendientes. |
| Revisión QA | Pendiente |

El overlay conserva los IDs de nodos eliminados para que el control Diff detecte el cambio; la lista del Dashboard sigue limitada a nodos del grafo actual, por lo que los IDs ausentes no se convierten en destinos de navegación. Los nodos supervivientes conectados en cualquiera de las dos topologías sí se incluyen como afectados.


#### Evidencia de primera ejecución — §6.73 (#64–#66)

La primera ejecución local del commit `dd9c94437aa399659c2dee379767dc3d8349e99a` confirmó build del Viewer y las 4 pruebas del pipeline (incluida la regresión #64). Las pruebas Core fallaron 2/19 por fixtures de procedencia/caché; Viewer falló 1/20 porque la aserción ignoraba una generación válida preexistente. Los diagnósticos y correcciones de fixtures están registrados en UA-VAL-005 A.125. No se modifica el estado de aceptación: #65 y #66 permanecen pendientes de reejecución; #64 tiene regresión focalizada aprobada. La orden `pnpm lint:md` se ejecutó desde el workspace equivocado y debe repetirse desde la raíz.


### 6.74. Validación focalizada del bloque de generaciones (#64–#66)

| Campo | Registro |
| --- | --- |
| ID de remediación | UA-REM-064-066 |
| Evidencia | UA-VAL-005 A.126. Commit de corrección de fixture: `bc09794b3c59be7d5b318169d7ced08f450d00cb`. |
| Core | `remote.test.ts`: 19/19 aprobadas. |
| Viewer | `test_viewer.test.mjs`: 18 aprobadas, 2 omitidas, 0 fallidas. |
| Build | `build:with-deps` aprobado en la ejecución previa comunicada. |
| Pipeline | `generation-pipeline.test.mjs`: 4/4 aprobadas en la ejecución previa; no repetida porque el cambio posterior sólo afectó fixtures Core. |
| Markdown | 118/118 archivos validados, 0 incidencias, ejecutado desde la raíz del monorepo. |
| Estado por hallazgo | #64: [VALIDADO]; #65: [VALIDADO]; #66: [VALIDADO]. |
| Límite | Validación funcional focalizada. CI, QA manual independiente y validación integral del producto pendientes. |

La inicialización del fixture Core se corrigió usando el mismo SHA literal (`abc123`) que declara el manifiesto; la suite posterior aprobó 19/19.
