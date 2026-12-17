---
id: UA-IMP-004
title: Registro de migración de diseños y planes heredados
version: 1.9.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Registro de migración de diseños y planes heredados

## 1. Propósito

Registrar la evaluación y disposición de los planes de implementación y especificaciones heredados de la etapa inicial del proyecto. Su contenido útil se consolidó en documentos UA vigentes en español; los planes operativos antiguos se retiraron del árbol de trabajo cuando sus rutas, estructura y secuencias dejaron de describir la implementación actual.

Los archivos originales permanecen recuperables en el historial Git. Este registro no afirma que cada tarea propuesta en aquellos planes se haya implementado; la presencia de una tarea en un plan histórico nunca constituye evidencia de implementación o validación.

## 2. Criterios de disposición

- Se conserva el conocimiento arquitectónico que sigue describiendo capacidades o contratos presentes en el código actual.
- Se actualizan rutas, nombres de paquetes, artefactos y procedimientos a la estructura distribuible vigente.
- Se separan las capacidades implementadas de las propuestas históricas o de las que no tienen evidencia actual.
- Se retiran los planes paso a paso cuya secuencia ya se ejecutó o cuya estructura de repositorio quedó obsoleta.
- La trazabilidad de los planes retirados se conserva en Git; no se mantienen copias en inglés como documentación normativa.

## 3. Documentos consolidados y destino

| Tema de origen | Documentos heredados evaluados | Destino del conocimiento útil | Disposición |
| --- | --- | --- | --- |
| Documentación UA inicial | `UA-ARC-001_Repository_Graph_Generation_Architecture.md`; `UA-ARC-002_Architectural_Classification_Contract.md`; `UA-ARC-003_Contextual_Graph_Node_Inspector_Architecture.md`; `UA-ARC-004_Diff_Explorer_Architecture.md`; `UA-CON-001_Filter_And_Navigation_Contract.md` | `UA-ARC-001`, `UA-ARC-003`, `UA-ARC-004`, `UA-CON-001`, `UA-CON-005` y `UA-CON-006`. | Se normalizaron nombres y estructura. El antiguo `UA-ARC-002` se reclasificó como `UA-CON-006` porque su propósito principal es definir un contrato portable. `UA-CON-005` se añadió a partir del esquema real de Core; no se atribuye al documento heredado. |
| Plan de exploración global de símbolos | `UA-IMP-001_Global_Symbol_Exploration_Implementation_Plan.md` | `UA-IMP-001_Plan_Implementacion_Exploracion_Global_Simbolos.md`. | El contenido ya estaba en español; se normalizó el nombre al estándar UA. Mantiene estado `proposed`: es un plan pendiente, no evidencia de implementación. |
| Distribución independiente y manifiesto de cierre | `docs/implementacion/distribution-independence.md`; `docs/implementacion/manifiesto-cierre.md`. | `UA-ARC-005` y `UA-IMP-003`. | Se normalizaron nombres y metadatos, y se actualizaron rutas, manifiestos, plataformas y estado de distribución. Se conservaron las fases de cierre y la migración futura a TP-MONOREPO; las referencias de commits de la línea base siguen identificadas como históricas. |
| Evidencia de análisis incremental | `docs/incremental/source-evidence-audit.md`; `docs/incremental/symbol-loss-validation.md`. | `UA-VAL-001` y `UA-CON-002`. | Se tradujeron y consolidaron los defectos reproducidos, la identidad de símbolos y los ámbitos `file`, `class`, `local` y `unknown`. La auditoría conserva evidencia y límites; el contrato define las reglas de publicación y protección contra falsos borrados. |
| Benchmark de monorepositorios grandes | `docs/benchmarks/large-monorepo.md`; `docs/benchmarks/samples/understand-anything-pr587-full-sample.md`. | `UA-RUN-001` y `UA-VAL-002`. | Se tradujeron el procedimiento y el informe de muestra. Se conservaron el ID de ejecución, los commits del sujeto y de la herramienta, el estado `degraded`, las métricas y las advertencias; el informe es histórico y no representa un benchmark actual. |
| Diseño fundacional y fases 1–4 | `2026-03-14-understand-anything-design.md`; `2026-03-14-phase1-implementation.md`; `2026-03-14-phase2-implementation.md`; `2026-03-14-phase3-implementation.md`; `2026-03-14-phase4-implementation.md` | `UA-CON-001`, `UA-CON-002`, `UA-CON-005`, `UA-CON-006`, `UA-ARC-001`, `UA-ARC-003`, `UA-ARC-004`, `UA-ARC-006`, `UA-ARC-009`, `UA-ARC-010`, `UA-ARC-012`, README y documentación portable del plugin. | Retirados como planes operativos: describían el antiguo workspace `packages/*` en la raíz y tareas de scaffolding ya superadas. El modelo inicial del grafo se contrastó con Core y se actualizó en `UA-CON-005`; las decisiones vigentes se distribuyen entre los contratos de grafo, navegación, clasificación, actualización incremental y las arquitecturas de generación, inspección, diferencias, aprendizaje, lotes y búsqueda semántica. El Dashboard Chat Panel descrito en fase 2 no se trasladó como capacidad vigente: el árbol actual no contiene un componente ChatPanel y la Skill `understand-chat` no demuestra que exista ese panel. El plan también proponía Dagre; el layout vigente usa ELK y se documenta en `UA-ARC-009`. |
| README principal y traducciones heredadas | `README.md`; `READMEs/README.es-ES.md`; `READMEs/README.ja-JP.md`; `READMEs/README.ko-KR.md`; `READMEs/README.ru-RU.md`; `READMEs/README.tr-TR.md`; `READMEs/README.vi-VN.md`; `READMEs/README.zh-CN.md`; `READMEs/README.zh-TW.md`. | README principal propio en español; `CONTRIBUTING.md`, `UA-VAL-003` y `marketplace/plugins/understand-anything/packages/viewer/README.md`. | Se conservaron y actualizaron el inicio rápido, la matriz de plataformas, la arquitectura y las instrucciones de contribución. El procedimiento del Viewer, la actualización incremental y Git LFS se migraron a los documentos vigentes. Las instrucciones de ChatGPT Desktop, Work y Codex se corrigieron para usar el marketplace JSON y los comandos oficiales de Codex CLI; se retiró la configuración obsoleta `[marketplaces]` de `~/.codex/config.toml`. La guía de VS Code usa el editor Agent Customizations, exige `chat.plugins.enabled=true` y documenta el descubrimiento de plugins instalados desde Copilot CLI. La revisión del esquema OpenAI detectó que `.agents/plugins/marketplace.json` carece de `policy.installation`, `policy.authentication` y `category`; por ello, la instalación OpenAI permanece pendiente y no se declara validada. Las ocho traducciones se compararon por secciones, referencias y comandos; no se identificó contenido funcional exclusivo. Se retiraron los enlaces promocionales a dominios heredados y el vídeo comunitario se conserva en la homepage actual y no se duplica en el README; el gráfico Star History se omitió por ser contenido promocional sin valor normativo. El README del Viewer indica que el tarball de GitHub Release es planificado, ya que el repositorio todavía no tiene releases publicados. La atribución legal original permanece en `LICENSE`. |
| Sitio web y homepage | `2026-03-15-homepage-design.md`; `2026-03-15-homepage-implementation.md`; `2026-03-29-homepage-update-design.md`; `2026-03-29-homepage-update-impl.md` | `homepage/README.md` actualizado, README principal y workflow de publicación actual. | Los planes de scaffolding y actualización se retiraron como instrucciones operativas. El diseño oscuro/dorado, la tipografía y la composición inicial quedaron obsoletos; `homepage/README.md` documenta la composición, los tokens y la tipografía actuales a partir de `global.css` e `index.astro`. |
| Instalación multiplataforma | `2026-03-18-multi-platform-simple-design.md`; `2026-03-18-multi-platform-simple-implementation.md` | `UA-ARC-005`, `UA-CON-005`, README principal y contratos/manifiestos actuales del plugin. | Retirados: el diseño simple fue reemplazado por los destinos de instalación y formatos de plugin actuales. |
| Lenguajes y extractores | `2026-03-21-language-agnostic-design.md`; `2026-03-21-language-agnostic-plan.md`; `2026-04-15-language-extractors-impl.md`; `2026-06-03-language-auto-detection-design.md`; `2026-06-03-language-auto-detection.md` | `UA-ARC-006`, `UA-CON-005`, README principal y `skills/understand/SKILL.md`. | Retirados tras consolidar el registro de lenguajes, frameworks, idioma de salida, detección inicial del idioma de conversación, extractores específicos, parsers no-code, tipos de nodo/arista y límites de cobertura. La implementación actual evolucionó respecto de la interfaz y el conjunto de extractores descritos en los planes históricos. |
| Robustez del dashboard, temas y layout | `2026-03-25-dashboard-robustness-plan.md`; `2026-03-25-dashboard-robustness-impl.md`; `2026-03-26-theme-system-design.md`; `2026-03-26-theme-system-implementation.md`; `2026-05-03-graph-layout-scaling-design.md`; `2026-05-03-graph-layout-scaling.md` | `UA-ARC-009`. | Retirados tras consolidar layout por etapas, vigencia de resultados asíncronos, reparación ELK, preferencias de tema y modos de persona. |
| Reducción de tokens, extensión y lotes | `2026-03-27-token-reduction-design.md`; `2026-03-27-token-reduction-impl.md`; `2026-03-28-understand-anything-extension-design.md`; `2026-03-28-understand-anything-extension-impl.md`; `2026-05-24-semantic-batching-and-output-chunking-design.md`; `2026-05-24-semantic-batching-and-output-chunking-impl.md` | `UA-ARC-006`, `UA-ARC-010`, `UA-CON-003`, `UA-CON-005` y `skills/understand/SKILL.md`. | Retirados tras consolidar registro de formatos, esquema de grafo, exclusiones, agrupación, contexto entre lotes y revisión opcional mediante `--review`. Las estimaciones de ahorro y tamaños de lote del plan histórico dependían de una muestra concreta y no se trasladan como garantías universales. |
| Conocimiento de dominio | `2026-04-01-business-domain-knowledge-design.md`; `2026-04-01-business-domain-knowledge-impl.md` | `UA-ARC-007` y `UA-CON-005`. | Retirados tras consolidar el modelo domain/flow/step, sus relaciones y su pipeline. |
| Bases de conocimiento | `2026-04-09-understand-knowledge-design.md`; `2026-04-09-understand-knowledge.md` | `UA-ARC-008` y `UA-CON-005`. | Retirados tras consolidar el modelo article/entity/topic/claim/source, sus relaciones y el pipeline Markdown. |
| Exclusión de archivos | `2026-04-10-understandignore-design.md`; `2026-04-10-understandignore-impl.md` | `UA-CON-003`. | Retirados tras consolidar precedencia, sintaxis y generación de sugerencias. |
| Integración con Figma | `2026-06-24-understand-figma-foundation-design.md`; `2026-06-24-understand-figma-foundation.md`; `2026-06-24-understand-figma-foundation-design.ko.md` | `UA-ARC-011` y `UA-CON-005`. | Retirados tras consolidar autenticación, modelo design, tipos de nodo/arista, pipeline y visualización. La traducción coreana era duplicada y no aportaba una decisión distinta. |
| Resultados de benchmark no soportados | `2026-07-17-benchmark-unsupported-outcomes-design.md`; `2026-07-17-benchmark-unsupported-outcomes.md` | `UA-CON-004`, `UA-RUN-001` y `UA-VAL-002`. | Retirados tras consolidar la distinción entre no soportado, omitido, correcto y fallido, además de la guía y la muestra de benchmark. |

## 4. Evaluación específica del plan de fase 1

El archivo `2026-03-14-phase1-implementation.md` tenía 2.470 líneas y describía diez tareas para construir el MVP original. La evaluación distingue el conocimiento reutilizable de las instrucciones que ya no corresponden al repositorio:

- **Modelo del grafo:** el plan inicial definía cinco tipos de nodo y un conjunto reducido de relaciones. El contrato vigente amplió el modelo a 27 tipos de nodo y 38 tipos de relación. La estructura actual, sus campos y sus restricciones quedan descritos en `UA-CON-005`, a partir de `packages/core/src/types.ts` y `packages/core/src/schema.ts`.
- **Persistencia:** la idea de separar el grafo de los datos de análisis permanece; las ubicaciones actuales son `.ua/` y, por compatibilidad, `.understand-anything/`. El comportamiento vigente se documenta en `UA-ARC-001` y en la documentación de operación del plugin.
- **Análisis estructural y semántico:** la combinación de extracción estructural y análisis con modelos de lenguaje sigue siendo un principio del producto. El registro actual de lenguajes y frameworks, así como sus límites, se describe en `UA-ARC-006`.
- **Dashboard:** la responsabilidad de visualizar y navegar el grafo permanece, pero el scaffolding y las rutas de los componentes del plan inicial no son instrucciones vigentes. La arquitectura actual se describe en `UA-ARC-009` y en la documentación portable del plugin.
- **Scaffolding y comandos:** los pasos que crean `packages/core`, `packages/skill` y `packages/dashboard` en la raíz, junto con los comandos de instalación y commits del plan, se consideran históricos y no deben repetirse.

- **Navegación:** los filtros, las vistas globales Files/Classes/FN/All y la navegación de capas se consolidaron en `UA-CON-001`; el inspector contextual se especifica en `UA-ARC-003`.
- **Diferencias:** el contrato del Diff Explorer se conserva en `UA-ARC-004`, pero su navegación relacional específica sigue pendiente de implementación y no se declara como capacidad cerrada.
- **Chat del dashboard:** el Dashboard Chat Panel descrito en fase 2 no se trasladó como capacidad vigente; el árbol actual no contiene un componente `ChatPanel`. La Skill `understand-chat` es una interfaz distinta y no prueba la existencia de ese panel.
- **Layout:** la propuesta histórica de Dagre fue sustituida por ELK; la documentación vigente está en `UA-ARC-009`.

No se afirma que cada tarea del plan inicial se haya implementado. La implementación actual y sus pruebas son la evidencia; el plan original se conserva en el historial Git.

## 5. Límites de lo migrado

La migración conserva decisiones, contratos y procedimientos que siguen siendo útiles. No conserva literalmente los bloques de código de los planes históricos ni sus instrucciones dirigidas a agentes del repositorio de origen. Los ejemplos que describían rutas `packages/core`, `packages/skill` o `packages/dashboard` en la raíz fueron reemplazados por las rutas actuales bajo `marketplace/plugins/understand-anything/`.

Las propuestas históricas de generación automática de embeddings no se presentan como implementadas. `UA-ARC-012` documenta el motor que consume vectores ya proporcionados. Del mismo modo, los estados de validación de plataformas se mantienen diferenciados en el README y no se deducen de los planes de instalación.

## 6. Documentación UA vigente relacionada

- `UA-STD-001`: norma documental y de migración.
- `UA-ARC-001` y `UA-ARC-003` a `UA-ARC-012`: arquitectura vigente y capacidades del producto.
- `UA-CON-001` a `UA-CON-006`: contratos de navegación, símbolos, exclusiones, resultados no soportados, esquema del grafo y clasificación arquitectónica portable.
- `UA-IMP-001`: plan de implementación de exploración global de símbolos.
- `UA-IMP-002`: auditoría y migración documental.
- `UA-IMP-003`: cierre y migración prevista a TP-MONOREPO.
- `UA-RUN-001`: procedimiento de benchmark.
- `UA-VAL-001` y `UA-VAL-002`: evidencias de auditoría y benchmark.

## 7. Trazabilidad

Los archivos retirados pueden recuperarse desde el historial Git anterior a este cambio. No se reescribió el historial ni se alteraron commits anteriores. La eliminación del árbol de trabajo no equivale a purgar los objetos del repositorio.