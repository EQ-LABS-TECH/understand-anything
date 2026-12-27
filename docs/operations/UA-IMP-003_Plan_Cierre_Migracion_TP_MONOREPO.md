---
id: UA-IMP-003
title: Plan de cierre y migración a TP-MONOREPO
version: 1.0.0
status: in-progress
owner: Mantenedores de Understand Anything
created: 2026-12-05
updated: 2026-12-16
review_due: 2027-03-16
---

# Plan de cierre y migración a TP-MONOREPO

**Destino de integración previsto:** TP-MONOREPO.
**Carácter:** plan de implementación, aceptación y cierre. La línea base registrada el 2026-12-07 es histórica y debe contrastarse con la rama y la evidencia actuales antes de ejecutar o cerrar tareas.

## 1. Propósito

Este manifiesto establece el trabajo necesario para cerrar Understand Anything de forma verificable y, como última etapa, migrarlo e integrarlo en TP-MONOREPO.

El proyecto no se considerará cerrado por tener builds o pruebas unitarias aprobadas. El cierre exige demostrar paridad funcional, independencia respecto del repositorio de desarrollo, distribución instalable, compatibilidad declarada, documentación y migración final.

El plan se ejecutará en el orden definido. Ninguna fase posterior sustituye ni omite los criterios de cierre de una fase anterior.

## 2. Reglas obligatorias de ejecución

1. **Fuente de verdad:** la rama remota `main` es la SSOT del repositorio.
2. **Trabajo aislado:** los cambios se preparan en una rama de trabajo; no se trabaja directamente sobre `main`.
3. **Evidencia:** cada validación debe registrar comando, entorno, resultado y evidencia reproducible.
4. **Trazabilidad:** cada tarea tendrá identificador, fase, responsable, evidencia, commit y estado.
5. **No anticipar cierres:** una tarea solo pasa a `APROBADO` después de revisar su evidencia.
6. **No eliminar por intuición:** backups, temporales, fixtures, binarios y archivos sospechosos se inventarían y clasifican antes de cualquier eliminación.
7. **No publicar antes de tiempo:** ningún paquete se publica en producción hasta completar las fases y obtener aprobación explícita.
8. **No crear PR ni hacer merge por iniciativa propia:** la creación de PR requiere autorización explícita. El merge, incluido Squash and Merge, requiere una autorización explícita independiente.
9. **No modificar el destino durante la auditoría:** la migración a TP-MONOREPO se ejecutará únicamente en la Fase 10, después del cierre de Understand Anything.
10. **Cambios reversibles y acotados:** cada cambio debe tener alcance identificable y validaciones proporcionales.

## 3. Estados de seguimiento

| Estado | Significado |
| --- | --- |
| `PENDIENTE` | No iniciado o sin evidencia suficiente. |
| `EN_CURSO` | Trabajo iniciado, todavía sin criterio de cierre satisfecho. |
| `BLOQUEADO` | No puede continuar por una dependencia o decisión pendiente. |
| `VALIDADO` | La evidencia técnica fue generada y revisada. |
| `APROBADO` | El responsable de aceptación confirma el cumplimiento del criterio. |

`VALIDADO` no equivale a `APROBADO`. No se marcará una fase como cerrada mientras conserve tareas pendientes, bloqueadas o sin evidencia.

## 4. Plan maestro obligatorio

### Fase 0. Congelar y establecer la línea base

**Objetivo:** conocer con precisión el estado inicial antes de modificar o limpiar el repositorio.

Actividades:

1. Confirmar rama, commit, estado del árbol de trabajo y diferencias respecto de `main`.
2. Inventariar la estructura completa del repositorio.
3. Identificar paquetes, módulos, aplicaciones, scripts, workflows, dependencias y herramientas.
4. Clasificar archivos de código, pruebas, fixtures, documentación, recursos, binarios, backups, cachés y temporales.
5. Registrar las validaciones ya ejecutadas, diferenciando resultados observados de resultados reportados.
6. Construir el mapa inicial de dependencias y puntos de entrada.

**Entregables:** inventario trazable, mapa de dependencias y registro de línea base.

**Criterio de cierre:** inventario completo y verificable; ningún archivo se elimina ni reorganiza durante esta fase.

### Fase 1. Identificar el original y establecer paridad

**Objetivo:** definir contra qué implementación y comportamiento se medirá la equivalencia.

Actividades:

1. Identificar repositorio original, versión, tag o commit de referencia.
2. Inventariar funcionalidades y plataformas soportadas por el original.
3. Comparar implementación original y actual.
4. Registrar funcionalidades faltantes, alteradas, incompatibles o no verificadas.
5. Definir pruebas de referencia reproducibles para los comportamientos relevantes.

**Entregable:** matriz de paridad con diferencias, brechas, pruebas y evidencias.

**Criterio de cierre:** no quedan funcionalidades relevantes sin identificar ni diferencias desconocidas.

### Fase 2. Limpieza y clasificación

**Objetivo:** separar contenido necesario para desarrollo, ejecución y distribución, sin perder material de recuperación.

Actividades:

1. Clasificar archivos `.backup-*`, `.bak`, `.before-*`, `probe_*.test.mjs` y otros archivos sospechosos.
2. Identificar dependencias instaladas, cachés, temporales y artefactos generados, incluidos `node_modules`, `.vite`, `__pycache__`, `.pyc` y directorios de cobertura.
3. Revisar tests, fixtures, fuentes, recursos y binarios/WASM.
4. Revisar `package.json`, `files`, `exports`, `bin`, dependencias y scripts de cada paquete.
5. Definir qué contenido pertenece al repositorio y qué contenido debe formar parte de cada paquete distribuible.
6. Documentar la decisión para cada grupo de archivos antes de ejecutar eliminaciones.

**Entregable:** inventario clasificado y política de contenido del repositorio y de los paquetes.

**Criterio de cierre:** cada archivo relevante tiene una decisión documentada; se conserva lo necesario para recuperación y desarrollo.

### Fase 3. Arquitectura y contratos

**Objetivo:** establecer límites claros y contratos comprobables entre componentes.

Componentes que deben revisarse:

- Core.
- Analizadores y adaptadores de lenguajes.
- MCP.
- Viewer.
- Dashboard.
- Skills.
- Binarios y recursos WASM.

Actividades:

1. Definir responsabilidades y límites de cada componente.
2. Definir API pública, exports y puntos de entrada.
3. Establecer dependencias permitidas y prohibidas.
4. Definir versionado y compatibilidad entre paquetes.
5. Especificar instalación, configuración, actualización y desinstalación.
6. Documentar contratos y mecanismos de diagnóstico.

**Entregable:** arquitectura objetivo y contratos públicos verificables.

**Criterio de cierre:** los límites, dependencias y contratos de cada componente están documentados y pueden validarse automáticamente o mediante pruebas.

### Fase 4. Grafo, visualización y navegación

**Objetivo:** verificar que el análisis, el grafo y la navegación cumplen la funcionalidad esperada.

Actividades:

1. Verificar detección de archivos, clases, funciones, imports y demás símbolos soportados.
2. Verificar nodos, relaciones, referencias y enlaces del grafo.
3. Verificar capas, filtros, selección y navegación.
4. Verificar apertura de archivos y localización del código correspondiente.
5. Probar repositorios pequeños, medianos y grandes.
6. Comparar los resultados con las referencias establecidas en la Fase 1.

**Entregable:** matriz de pruebas funcionales del grafo y de navegación, con resultados y evidencias.

**Criterio de cierre:** el grafo y la navegación satisfacen la paridad definida y sus limitaciones quedan documentadas.

### Fase 5. Independencia real del consumidor

**Objetivo:** demostrar que el producto funciona desde sus artefactos instalados, sin depender del checkout de desarrollo.

Actividades:

1. Eliminar dependencias de rutas que escapen de los paquetes.
2. Eliminar imports accidentales desde el workspace o desde fuentes no distribuidas.
3. Eliminar dependencias de archivos no incluidos en los paquetes.
4. Evitar supuestos de herramientas globales y del directorio de trabajo actual.
5. Resolver explícitamente la raíz del repositorio consumidor.
6. Instalar los componentes desde los artefactos distribuibles en un entorno externo limpio.
7. Analizar un repositorio externo real y obtener y validar su grafo.

**Entregable:** informe reproducible de instalación y análisis externo.

**Criterio de cierre:** Understand Anything analiza correctamente un repositorio externo sin checkout, fuentes ni dependencias privadas del repositorio de desarrollo.

### Fase 6. Distribución y empaquetado

**Objetivo:** demostrar que cada paquete publicado contiene lo necesario y puede instalarse y ejecutarse fuera del monorepo.

Actividades:

1. Ejecutar `pnpm pack` para cada paquete distribuible.
2. Inspeccionar el contenido de cada tarball.
3. Verificar que no existan referencias `workspace:` ni archivos de backup, caché o temporales.
4. Verificar `files`, `exports`, `bin`, dependencias, versiones y recursos WASM.
5. Probar Core, Skill, MCP y Viewer fuera del workspace.
6. Verificar que MCP resuelva Viewer desde el paquete instalado.
7. Probar el tarball alternativo del Viewer, si corresponde al diseño de distribución.
8. Probar instalación, actualización y desinstalación de los instaladores.
9. Separar staging de publicación productiva y documentar los permisos requeridos.

Paquetes identificados en el flujo de staging que deben verificarse:

- `@understand-anything/tree-sitter-dart-wasm`
- `@understand-anything/tree-sitter-swift-wasm`
- `@understand-anything/core`
- `@understand-anything/skill`
- `understand-anything-viewer`
- `@understand-anything/mcp`

**Entregable:** tarballs, informes de inspección y registros de instalación y ejecución.

**Criterio de cierre:** cada artefacto previsto para distribución se instala y ejecuta en un entorno limpio, sin dependencias implícitas del workspace.

### Fase 7. Compatibilidad y pruebas integrales

**Objetivo:** respaldar con evidencia todas las plataformas, integraciones y escenarios declarados.

Actividades:

1. Validar los lenguajes y analizadores declarados.
2. Validar los sistemas operativos y plataformas declarados.
3. Validar manifiestos e integraciones de Claude, Cursor, Copilot, Devin, Kiro y otros que estén dentro del alcance.
4. Validar MCP, Skills, binarios, recursos y permisos.
5. Revisar licencias y procedencia de dependencias y binarios.
6. Probar instalaciones limpias y actualizaciones.
7. Ejecutar tests, lint, builds y workflows aplicables.
8. Registrar explícitamente cualquier plataforma o integración no soportada.

**Entregable:** matriz de compatibilidad con evidencia por plataforma, integración y escenario.

**Criterio de cierre:** ninguna plataforma o integración se declara compatible sin evidencia; las limitaciones conocidas están documentadas.

### Fase 8. Documentación y aceptación

**Objetivo:** consolidar el conocimiento necesario para instalar, operar, mantener y verificar el producto.

Actividades:

1. Completar documentación de arquitectura y contratos; mantener los planes y las especificaciones de ingeniería en `docs/engineering/plans/` y `docs/engineering/specs/`, respectivamente.
2. Documentar instalación, configuración, actualización y desinstalación.
3. Documentar plataformas, versiones y limitaciones.
4. Documentar APIs, dependencias y compatibilidad.
5. Documentar recuperación, diagnóstico y solución de problemas.
6. Consolidar evidencias de los diez criterios de aceptación.
7. Revisar consistencia entre documentación, implementación y paquetes reales.

**Entregable:** documentación final y expediente de aceptación.

**Criterio de cierre:** los diez criterios de aceptación están demostrados y aprobados; no hay contradicciones materiales entre documentación y producto.

### Fase 9. Revisión, PR y cierre de Understand Anything

**Objetivo:** integrar la versión aprobada en `main` con trazabilidad y autorización.

Actividades:

1. Revisar el diff completo contra `main`.
2. Confirmar que el diff contiene únicamente cambios aprobados.
3. Revisar workflows, checks y resultados de validación.
4. Preparar la descripción del PR con alcance, evidencias, riesgos y limitaciones.
5. Crear el PR únicamente después de autorización explícita.
6. Resolver observaciones y repetir las validaciones afectadas.
7. Esperar autorización explícita del usuario para Squash and Merge.
8. Tras el merge autorizado, verificar el commit resultante en `main`.
9. Sincronizar la copia local desde `main` siguiendo el flujo acordado.

**Entregable:** PR revisado, evidencias de checks y confirmación del commit integrado.

**Criterio de cierre:** la versión aprobada está en `main`, con trazabilidad y validaciones reproducibles.

### Fase 10. Migración final a TP-MONOREPO

**Objetivo:** integrar Understand Anything en TP-MONOREPO sin perder su independencia de distribución ni romper consumidores existentes.

Esta fase comienza únicamente después del cierre de la Fase 9.

Actividades:

1. Auditar la arquitectura, estructura, documentación normativa y convenciones vigentes de TP-MONOREPO.
2. Determinar el destino correcto dentro de TP-MONOREPO; no asumir ni inventar rutas.
3. Diseñar la integración de código, paquetes, documentación, workflows y dependencias.
4. Decidir qué componentes se integran y cuáles deben conservar su distribución independiente.
5. Resolver nombres, versiones, dependencias, scripts y workflows.
6. Preservar historial y trazabilidad de los cambios.
7. Preparar la migración en una rama específica.
8. Validar la migración con las reglas y pruebas de TP-MONOREPO.
9. Revalidar Understand Anything después de la integración.
10. Verificar que los consumidores externos continúan instalando y ejecutando los paquetes.
11. Evitar duplicidad de SSOT y roturas de contratos.
12. Documentar ubicación, responsabilidades, operación y mantenimiento resultantes.
13. Revisar el PR de migración y resolver observaciones.
14. Esperar autorización explícita del usuario antes de cualquier merge.
15. Verificar la integración en `main` de TP-MONOREPO.

**Entregable:** integración validada, documentación actualizada y evidencia de compatibilidad de ambos proyectos.

**Criterio de cierre:** Understand Anything funciona dentro de TP-MONOREPO, conserva su distribución independiente y supera las validaciones de ambos proyectos.

## 5. Criterios globales de aceptación

Los siguientes diez criterios son obligatorios. Ninguno se considera aprobado por inferencia o por el éxito de una validación distinta.

| ID | Criterio | Evidencia mínima exigida |
| --- | --- | --- |
| AC-01 | Los paquetes no contienen backups, cachés ni temporales. | Inspección de cada tarball. |
| AC-02 | Los binarios y recursos están presentes y funcionan. | Pruebas funcionales por plataforma declarada. |
| AC-03 | Dependencias y versiones están declaradas correctamente. | Manifiestos y contenido de tarballs, sin dependencias de workspace. |
| AC-04 | Los contratos públicos están definidos. | APIs, exports y documentación contrastados con la implementación. |
| AC-05 | Las pruebas aplicables pasan. | Logs de tests, lint, builds y workflows. |
| AC-06 | El empaquetado es reproducible y correcto. | Tarballs de `pnpm pack` e informes de inspección. |
| AC-07 | La instalación externa funciona. | Logs de instalación limpia, actualización y ejecución. |
| AC-08 | El análisis de un repositorio externo funciona. | Informe reproducible con el grafo generado y validado. |
| AC-09 | Grafo y navegación cumplen la paridad acordada. | Pruebas funcionales y comparación con referencias. |
| AC-10 | Plataformas y limitaciones están verificadas. | Matriz de compatibilidad y evidencia por plataforma e integración. |

## 6. Registro obligatorio de seguimiento

Cada actividad deberá registrarse con estos campos:

| Campo | Descripción |
| --- | --- |
| ID | Identificador único de la tarea. |
| Fase | Fase del plan maestro. |
| Actividad | Trabajo concreto que se debe realizar. |
| Responsable | Persona responsable de ejecutarla. |
| Estado | Uno de los cinco estados definidos en este manifiesto. |
| Evidencia | Ruta, enlace, log o artefacto verificable. |
| Commit | Commit que contiene el cambio, cuando corresponda. |
| Observaciones | Bloqueos, decisiones, riesgos o limitaciones. |

No se cerrará una actividad sin evidencia. Los bloqueos y decisiones pendientes deben quedar registrados, no ocultarse mediante cambios de estado.

## 7. Hitos de cierre

El proyecto tiene tres hitos consecutivos:

1. **Understand Anything cerrado:** las diez condiciones de aceptación están aprobadas, los cinco frentes de trabajo están cerrados y la versión aprobada está integrada en `main`.
2. **Migración cerrada:** Understand Anything está integrado y validado en TP-MONOREPO, mantiene su distribución independiente y no introduce duplicidad de SSOT.
3. **Proyecto completamente cerrado:** documentación, trazabilidad, pruebas, integración y responsabilidades de mantenimiento están actualizadas y aprobadas.

El proyecto no puede declararse completamente cerrado antes de cumplir el tercer hito.

## 8. Línea base conocida al emitir este manifiesto

Esta sección registra únicamente hechos conocidos al momento de crear el documento. No sustituye la auditoría de la Fase 0.

- Rama de trabajo al emitir el manifiesto: `feat/distribution-independence`.
- Commit remoto observado: `8136b4cd358fc2e75212327e61960f037e767fbe`.
- La prueba específica de consistencia de plataformas fue reportada con 21/21 pruebas aprobadas.
- La suite raíz fue reportada con 118 pruebas aprobadas, 1 omitida y 0 fallidas.
- `pnpm lint`, `pnpm build`, la validación del plugin y `build:demo` fueron reportados por el usuario como exitosos.
- La comparación remota previamente consultada indicó que la rama estaba por delante de `main`; el alcance completo del diff debe volver a verificarse en la Fase 0.
- No se considera demostrado todavía el empaquetado e inspección de todos los tarballs, la instalación externa limpia, el análisis de un repositorio externo, la paridad completa del grafo y la navegación ni la compatibilidad de todas las plataformas declaradas.

**Estado inicial al emitir el manifiesto:** Fase 0 pendiente de auditoría integral. Los resultados de pruebas mencionados son antecedentes reportados, no sustituyen la evidencia y el inventario exigidos por este manifiesto.

### 8.1 Registro de ejecución actualizado (2026-12-07)

- **Rama actual:** `fix/mcp-remote-dashboard-history-newline`.
- **Commit de referencia al iniciar esta revisión:** `bdbd635a64bd815cfa74488a6e825553e2c01fa3` (la rama parte de `main` en `bdb1b350452ab791e72a7983fe8a4f11f90d1c64`).
- **Comparación con `main` al iniciar:** 4 commits por delante, 0 por detrás; el diff de código contenía la corrección MCP y su prueba. Los cambios documentales y el ajuste del instalador se incorporan después en esta misma rama.
- **Fase 0 — EN_CURSO:** se verificaron la rama, su base, el diff remoto y la documentación de distribución y arquitectura. Falta completar el inventario integral exigido por la fase.
- **Fases 1 a 5 — PENDIENTE:** este registro no aporta evidencia nueva suficiente para declarar cerradas la paridad, limpieza, arquitectura/contratos, grafo/paridad ni independencia del consumidor.
- **Fase 6 — EN_CURSO:** `pnpm validate` del workspace del plugin pasó; MCP pasó 18 pruebas. Faltan el dry-run de release, inspección de los seis tarballs e instalaciones externas.
- **Fase 7 — EN_CURSO:** las suites del plugin pasaron localmente en Windows. Faltan CI Linux/Windows, pruebas de instaladores y evidencia por plataforma e integración.
- **Fase 8 — EN_CURSO:** se revisaron y actualizaron el índice documental, la especificación de arquitectura, el diagnóstico de distribución, este manifiesto y la plantilla de PR. La revisión legal y la matriz de compatibilidad siguen pendientes.
- **Fase 9 — PENDIENTE:** no se creó PR. La creación requiere autorización explícita independiente.
- **Fase 10 — PENDIENTE:** fuera del alcance actual; solo comienza tras cerrar la Fase 9 y auditar TP-MONOREPO.

**Criterios AC-01 a AC-10:** ninguno se declara aprobado en este registro. La validación del plugin no demuestra por sí sola empaquetado, instalación externa, análisis externo, paridad completa ni compatibilidad integral.

## 9. Control de cambios del manifiesto

Este documento es la referencia normativa del plan de cierre. Cualquier modificación al alcance, orden de fases, criterios de aceptación o hitos debe quedar registrada y contar con aprobación explícita del usuario antes de aplicarse.

Ninguna interpretación operativa puede rebajar los criterios de aceptación ni autorizar PR, merge, publicación o eliminación de archivos sin la autorización correspondiente.

---

**Regla final:** no se declara cerrado lo que no esté demostrado, documentado y aprobado.
