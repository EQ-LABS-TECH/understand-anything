# Documentación de ingeniería

Este directorio contiene los planes de ingeniería y las especificaciones técnicas mantenidas para Understand Anything.

- `plans/`: planes de implementación y ejecución.
- `specs/`: especificaciones técnicas y de producto que definen el comportamiento y el diseño previstos.
- `rfcs/`: propuestas de cambios técnicos sujetas a revisión antes de su aprobación.

Los documentos identificados siguen la nomenclatura `UA-TIPO-NNN_Titulo_Descriptivo.md`.

Estos documentos conservan el historial de ingeniería y el contexto de diseño. No sustituyen la implementación vigente, los contratos de los paquetes ni la documentación operativa normativa de las demás secciones de `docs/`.

## Estándar documental

La norma documental del proyecto se define en [UA-STD-001 — Estándar documental de Understand Anything](UA-STD-001_Estandar_Documental.md). Esta norma gobierna idioma, nomenclatura, metadatos, clasificación, migración y conservación de documentación.

## Plan de migración documental

La auditoría y migración del material heredado se controla en [UA-IMP-002 — Plan de auditoría y migración de documentación heredada](plans/UA-IMP-002_Plan_Migracion_Documentacion_Heredada.md).

## Tipos documentales

Los identificadores siguientes clasifican documentos por su propósito. Se utilizan en el segmento `TIPO` de la nomenclatura `UA-TIPO-NNN_Titulo_Descriptivo.md`.

| Identificador | Tipo | Uso |
| --- | --- | --- |
| `ARC` | Arquitectura | Describe la estructura del sistema, sus componentes, responsabilidades, límites, interacciones y principios arquitectónicos. |
| `CON` | Contratos | Define interfaces, formatos, esquemas, protocolos y acuerdos de compatibilidad entre componentes o integraciones. |
| `ADR` | Registro de decisiones de arquitectura | Registra una decisión arquitectónica, su contexto, las alternativas consideradas y sus consecuencias. |
| `IMP` | Implementación | Describe planes, tareas, secuencias y seguimiento necesarios para implementar cambios técnicos. |
| `PROD` | Producción | Documenta la operación del producto en entornos de producción: despliegues, configuración operativa, disponibilidad, observabilidad, recuperación y gestión de versiones en producción. |
| `RFC` | Solicitud de comentarios | Propone cambios o iniciativas para revisión y discusión antes de tomar una decisión o iniciar su implementación. |
| `RUN` | Procedimientos operativos | Define procedimientos paso a paso para ejecutar tareas operativas recurrentes o responder a situaciones conocidas. |
| `SEC` | Seguridad | Establece requisitos, controles, análisis y prácticas de seguridad del proyecto y sus componentes. |
| `STD` | Estándares | Define reglas, convenciones y criterios normativos que deben seguir los documentos, procesos o componentes incluidos en su alcance. |
| `VAL` | Validación | Registra planes, resultados, informes y evidencias que demuestran la validación de requisitos, cambios o entregables. |

### Aplicabilidad en Understand Anything

Los diez tipos forman parte del catálogo disponible del proyecto. Su uso depende de que exista contenido con el propósito descrito; no implica que deban existir diez documentos iniciales ni diez directorios poblados.

| Tipo | Aplicación en el proyecto |
| --- | --- |
| `ARC` | Arquitectura de Core, dashboard, viewer, plugin, MCP, distribución e integración entre componentes. |
| `CON` | Contratos de APIs, herramientas MCP, esquemas de datos, formatos de grafo, paquetes e interfaces entre componentes. |
| `ADR` | Decisiones técnicas o arquitectónicas que condicionan la evolución, compatibilidad o distribución del proyecto. |
| `IMP` | Planificación y seguimiento de cambios, migraciones, refactorizaciones y entregas técnicas. |
| `PROD` | Operación de las versiones publicadas y de los despliegues mantenidos por el proyecto; no describe el diseño del producto. |
| `RFC` | Propuestas de funcionalidades, cambios de arquitectura, modificaciones de contratos o evolución de estándares que requieren revisión. |
| `RUN` | Instrucciones repetibles para publicar versiones, ejecutar tareas de mantenimiento, recuperar servicios o atender incidencias operativas. |
| `SEC` | Requisitos y controles relativos a permisos, credenciales, datos analizados, cadena de suministro y superficies de integración. |
| `STD` | Convenciones técnicas, de repositorio, desarrollo, calidad y documentación que deban aplicarse de forma consistente. |
| `VAL` | Evidencias y resultados de pruebas, verificaciones de compatibilidad, validaciones de distribución y criterios de aceptación. |

### Distinción entre tipos próximos

- **ARC / CON:** ARC explica la organización y las relaciones del sistema; CON fija las obligaciones observables de una interfaz o intercambio.
- **ADR / RFC:** ADR registra una decisión adoptada; RFC presenta una propuesta que todavía debe evaluarse.
- **IMP / RUN:** IMP organiza el trabajo necesario para producir un cambio; RUN indica cómo ejecutar una operación conocida.
- **PROD / RUN:** PROD documenta el estado, configuración y operación del producto desplegado o publicado; RUN contiene los pasos concretos para realizar una tarea.
- **STD / CON:** STD establece una regla general; CON define un acuerdo específico entre productores y consumidores.
- **VAL / IMP:** IMP describe lo que se va a implementar; VAL aporta evidencia de que el resultado satisface los criterios aplicables.

### Migración de identificadores anteriores al catálogo

La especificación de generación y publicación del grafo se reclasificó de `UA-DOC-001` a `UA-ARC-001`, porque su propósito principal es describir la arquitectura del sistema. La migración actualiza el identificador, la ruta y el índice documental; el identificador anterior queda retirado y no debe reutilizarse.

### Criterios de clasificación

- Se asigna el tipo según el propósito principal del documento, no según el equipo que lo redacta ni la tecnología que describe.
- `ADR` registra decisiones; `RFC` presenta propuestas todavía sujetas a revisión.
- `IMP` guía la ejecución de cambios; `VAL` conserva la evidencia de que esos cambios cumplen los criterios establecidos.
- `PROD` cubre el comportamiento y la gestión del producto en producción; `RUN` contiene instrucciones operativas ejecutables. Un procedimiento puede estar relacionado con producción sin convertirse por ello en un documento `PROD`.
- `CON` especifica contratos verificables entre componentes; `ARC` explica la arquitectura y sus relaciones.
- Los tipos se aplican cuando existe contenido que justifica su uso. No es obligatorio crear documentos de todos los tipos ni mantener directorios vacíos.
- Si un documento aborda varios temas, se utiliza el tipo que representa su objetivo principal y se enlazan los documentos complementarios cuando corresponda.

## Convenciones de portabilidad

Esta documentación pertenece al proyecto Understand Anything, no al repositorio que eventualmente lo contenga. Debe seguir siendo útil cuando el proyecto se traslade, se integre o se incorpore a otro repositorio.

- `{PROJECT_ROOT}` representa la raíz del código fuente del proyecto descargado.
- `{PLUGIN_ROOT}` representa la raíz del código fuente del plugin distribuible. Debe resolverse a partir de la estructura de destino; no se debe asumir una ruta fija de directorio padre ni una ruta fija de marketplace.
- `{PROJECT_REPOSITORY_URL}` es una URL opcional configurada para el repositorio fuente canónico del proyecto. No se debe codificar una organización, propietario, nombre de repositorio ni proveedor de alojamiento.
- `{PROJECT_RAW_CONTENT_BASE_URL}` es una base URL opcional para contenido raw. Solo debe utilizarse cuando un workflow necesite realmente descargar archivos del proyecto desde un origen remoto.
- `{PROJECT_REPOSITORY_SLUG}` es un identificador opcional owner/repositorio utilizado por comandos específicos del proveedor de alojamiento; nunca se debe codificar el propietario o repositorio original.
- `{PUBLIC_BASE_PATH}` es la ruta base pública configurada para el despliegue de un sitio web, incluida cualquier barra inicial que requiera el framework.
- `{DEFAULT_BRANCH}` es el nombre de la rama predeterminada configurada; `{BASE_BRANCH}` es la rama base de comparación para una rama de funcionalidad; `{DEPLOY_BRANCH}` es una rama opcional de salida para despliegues.
- `{WORKING_BRANCH}` es la rama seleccionada para la tarea de implementación actual.
- `{AGENT_PLUGIN_CACHE_ROOT}` es un directorio de caché opcional proporcionado por el agente de programación o el host del plugin; se deben omitir las operaciones de caché cuando el host no lo exponga.
- Las rutas sin un placeholder explícito son relativas a la raíz identificada por la tarea o sección correspondiente. Un plan debe indicar otro directorio de trabajo cuando sea necesario.
- Los nombres de paquetes, comandos del gestor de paquetes e invocaciones de herramientas describen el contrato de implementación del proyecto. No son requisitos del proveedor de repositorios ni del repositorio de destino.
- Los nombres de ramas, rutas locales de equipos, URL del proveedor de repositorios y referencias a incidencias conservadas para trazabilidad son contexto histórico. No deben ser requisitos para aplicar el diseño en un repositorio de destino. Cuando una operación necesite una rama o identificador de repositorio, debe utilizar el placeholder correspondiente.
- Las referencias a workflows de agentes y herramientas son orientativas. Los requisitos técnicos siguen siendo válidos independientemente de un agente de programación, plugin o extensión de workflow específicos.

## Documentos de implementación históricos

Los planes registran el contexto de implementación existente en el momento de su creación. Sus rutas y comandos pueden describir una estructura anterior del proyecto. Antes de ejecutar un plan histórico sobre un checkout posterior, se deben adaptar sus rutas a la estructura actual de paquetes y verificar los scripts y dependencias pertinentes. Una ruta histórica no debe tratarse como una estructura obligatoria del repositorio de destino.

## Registros operativos específicos de repositorio

Los manifiestos de migración, listas de verificación de ramas y registros de cierre que identifican un repositorio fuente o un destino de integración específico son registros operativos, no especificaciones de ingeniería portables. Deben mantenerse fuera de este directorio, en [Registros operativos](../operations/README.md), y no deben utilizarse como requisitos previos al integrar el proyecto en otro repositorio.

## Procedimientos operativos

- [UA-RUN-001 — Procedimiento de benchmark para monorepositorios grandes](../benchmarks/UA-RUN-001_Procedimiento_Benchmark_Monorepos_Grandes.md)

## Planes de implementación identificados

- [UA-IMP-001 — Plan de implementación de la exploración global de símbolos](plans/UA-IMP-001_Plan_Implementacion_Exploracion_Global_Simbolos.md)
- [UA-IMP-002 — Plan de auditoría y migración de documentación heredada](plans/UA-IMP-002_Plan_Migracion_Documentacion_Heredada.md)
- [UA-IMP-004 — Registro de migración de diseños y planes heredados](plans/UA-IMP-004_Registro_Migracion_Documentacion_Heredada.md)
- [UA-IMP-005 — Plan de remediación técnica y validación de calidad](plans/UA-IMP-005_Plan_Remediacion_Tecnica_Validacion_Calidad.md)

## Solicitudes de comentarios

- [UA-RFC-001 — Protección de ownership e integridad de enlaces en los instaladores](rfcs/UA-RFC-001_Proteccion_Ownership_Enlaces_Instaladores.md): propuesta para proteger enlaces de Skills y la raíz universal del plugin mediante ownership verificable; pendiente de revisión y validación experimental.

## Documentos identificados

- [UA-ARC-001 — Arquitectura de generación y publicación del grafo de repositorios](specs/UA-ARC-001_Arquitectura_Generacion_Publicacion_Grafo.md)
- [UA-ARC-003 — Arquitectura del inspector contextual de nodos del grafo](specs/UA-ARC-003_Arquitectura_Inspector_Contextual_Nodos.md)
- [UA-ARC-004 — Arquitectura del explorador de diferencias y navegación relacional](specs/UA-ARC-004_Arquitectura_Explorador_Diferencias_Navegacion_Relacional.md)
- [UA-ARC-005 — Arquitectura de distribución independiente](specs/UA-ARC-005_Arquitectura_Distribucion_Independiente.md)
- [UA-ARC-006 — Arquitectura de análisis multilenguaje](specs/UA-ARC-006_Arquitectura_Analisis_Multilenguaje.md)
- [UA-ARC-007 — Arquitectura del grafo de conocimiento de dominio](specs/UA-ARC-007_Arquitectura_Grafo_Dominio.md)
- [UA-ARC-008 — Arquitectura de análisis de bases de conocimiento](specs/UA-ARC-008_Arquitectura_Bases_Conocimiento.md)
- [UA-ARC-009 — Arquitectura de visualización, layout y temas](specs/UA-ARC-009_Arquitectura_Visualizacion_Layout_Temas.md)
- [UA-ARC-010 — Arquitectura de procesamiento semántico por lotes](specs/UA-ARC-010_Arquitectura_Procesamiento_Semantico_Lotes.md)
- [UA-ARC-011 — Arquitectura de integración con Figma](specs/UA-ARC-011_Arquitectura_Integracion_Figma.md)
- [UA-ARC-012 — Arquitectura de búsqueda semántica](specs/UA-ARC-012_Arquitectura_Busqueda_Semantica.md)
- [UA-CON-001 — Contrato de filtros y navegación del grafo](specs/UA-CON-001_Contrato_Filtros_Navegacion_Grafo.md)
- [UA-CON-002 — Contrato de protección de símbolos en análisis incremental](specs/UA-CON-002_Contrato_Proteccion_Simbolos_Incrementales.md)
- [UA-CON-003 — Contrato de exclusión de archivos del análisis](specs/UA-CON-003_Contrato_Exclusion_Archivos.md)
- [UA-CON-004 — Contrato de resultados de análisis no soportados](specs/UA-CON-004_Contrato_Resultados_Analisis_No_Soportados.md)
- [UA-CON-005 — Contrato del esquema del grafo de conocimiento](specs/UA-CON-005_Contrato_Esquema_Grafo_Conocimiento.md)
- [UA-CON-006 — Contrato de clasificación arquitectónica portable para grafos de repositorios](specs/UA-CON-006_Contrato_Clasificacion_Arquitectonica_Portable.md)
- [UA-VAL-001 — Informe de auditoría de evidencia de código fuente](../validation/UA-VAL-001_Informe_Auditoria_Evidencia_Fuente.md)
- [UA-VAL-002 — Informe de benchmark de Understand Anything en PR 587](../validation/UA-VAL-002_Informe_Benchmark_Understand_Anything_PR587.md)
- [UA-VAL-003 — Registro de compatibilidad de plataformas de IA](../validation/UA-VAL-003_Registro_Compatibilidad_Plataformas_IA.md)
- [UA-VAL-004 — Informe de diagnóstico de build en Windows con esbuild](../validation/UA-VAL-004_Informe_Diagnostico_Build_Windows_Esbuild.md)
- [UA-VAL-005 — Informe de auditoría técnica integral del repositorio](../validation/UA-VAL-005_Informe_Auditoria_Tecnica_Integral.md)
