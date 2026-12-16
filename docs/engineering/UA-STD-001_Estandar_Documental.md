---
id: UA-STD-001
title: Estándar documental de Understand Anything
version: 1.0.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Estándar documental de Understand Anything

## 1. Propósito

Establecer las reglas obligatorias para identificar, redactar, clasificar, mantener, migrar y retirar la documentación propia de Understand Anything, propiedad de EQ-LABS-TECH.

## 2. Alcance

Esta norma aplica a la documentación normativa, técnica, arquitectónica, contractual, de implementación, producción, propuestas, operación, seguridad, estándares y validación del proyecto. Incluye la documentación distribuida dentro de `marketplace/plugins/understand-anything/` cuando describe el producto, sus interfaces, instalación, operación o desarrollo.

Los archivos de instrucciones ejecutables para agentes y Skills se consideran artefactos funcionales: sus metadatos, instrucciones y ejemplos deben estar en español, salvo tokens, nombres de herramientas, identificadores, sintaxis o fragmentos cuya forma original sea necesaria para su ejecución. Los recursos de localización destinados explícitamente a producir contenido en otros idiomas no se traducen ni eliminan; se documentan como recursos de localización.

## 3. Idioma

- El español es el idioma normativo de la documentación propia.
- Los títulos, encabezados, descripciones, explicaciones, tablas y comentarios documentales se redactan en español.
- Se conservan en su forma original los nombres propios, marcas, identificadores, nombres de paquetes, APIs, comandos, rutas, campos de esquema, fragmentos de código y términos técnicos cuya traducción altere su significado.
- Una referencia heredada en otro idioma no se considera normativa por el hecho de estar versionada.
- No se traducen los datos de localización cuyo propósito sea representar un idioma distinto del español.

## 4. Nomenclatura

Los documentos normativos y técnicos identificados utilizan el patrón:

`UA-TIPO-NNN_Titulo_Descriptivo.md`

Donde:

- `UA` identifica Understand Anything.
- `TIPO` es uno de los identificadores definidos en el catálogo documental.
- `NNN` es un consecutivo de tres dígitos, único dentro de cada tipo.
- `Titulo_Descriptivo` es un título breve en español, con palabras separadas por guion bajo y sin fechas antepuestas.
- La extensión es `.md`, salvo que el formato técnico requiera otra extensión.

Los archivos de entrada y gobierno exigidos por plataformas o convenciones del ecosistema conservan sus nombres reservados, por ejemplo `README.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md` y `.github/PULL_REQUEST_TEMPLATE.md`. Esta excepción afecta al nombre, no al idioma: su contenido propio debe estar en español y cumplir los demás criterios de esta norma.

El título del archivo y el campo `title` del encabezado deben describir el mismo documento en español. El campo `id` debe coincidir con el identificador del nombre de archivo.

Los consecutivos existentes y aprobados se conservan. No se renumeran documentos por razones cosméticas ni se reutilizan identificadores retirados. Antes de asignar uno nuevo se inspeccionan los documentos existentes del mismo tipo.

## 5. Metadatos

Los documentos identificados deben incluir un bloque YAML con, como mínimo:

```yaml
---
id: UA-TIPO-NNN
title: Título descriptivo en español
version: 1.0.0
status: proposed
owner: Mantenedores de Understand Anything
created: AAAA-MM-DD
updated: AAAA-MM-DD
---
```

Cuando aplique, pueden añadirse `review_due`, `supersedes`, `superseded_by`, `source` y otros campos definidos por la plantilla del tipo documental. Los estados deben utilizar un vocabulario consistente: `proposed`, `accepted`, `in-progress`, `implemented`, `validated`, `deprecated` o `retired`. El texto explicativo del estado se redacta en español.

## 6. Catálogo de tipos

| Identificador | Tipo | Propósito |
| --- | --- | --- |
| `ARC` | Arquitectura | Describe componentes, responsabilidades, límites, relaciones y principios arquitectónicos. |
| `CON` | Contratos | Define interfaces, formatos, esquemas, protocolos y compatibilidad observable. |
| `ADR` | Decisiones de arquitectura | Registra decisiones adoptadas, contexto, alternativas y consecuencias. |
| `IMP` | Implementación | Planifica y registra tareas, secuencias y ejecución de cambios técnicos. |
| `PROD` | Producción | Documenta despliegues, configuración, disponibilidad, observabilidad, recuperación y versiones publicadas. |
| `RFC` | Solicitudes de comentarios | Propone cambios sujetos a revisión antes de su aprobación. |
| `RUN` | Procedimientos operativos | Define pasos reproducibles para operaciones y respuesta a incidencias. |
| `SEC` | Seguridad | Define requisitos, controles, riesgos y prácticas de seguridad. |
| `STD` | Estándares | Establece reglas y convenciones obligatorias dentro de un alcance. |
| `VAL` | Validación | Conserva criterios, métodos, resultados y evidencias de verificación. |

La selección del tipo depende del propósito principal del documento, no de su ubicación ni de la tecnología que describe.

## 7. Estructura y ubicación

- La documentación propia del proyecto se organiza en las áreas documentales existentes y justificadas por su función.
- La documentación normativa del repositorio se mantiene separada de la documentación portable que forma parte del plugin distribuible.
- La documentación portable del plugin debe seguir siendo utilizable cuando el plugin se copie, instale o integre en otro repositorio.
- Los índices deben enlazar los documentos vigentes y distinguir los documentos normativos de las referencias históricas.
- No se crean directorios vacíos ni documentos de tipos sin contenido que lo justifique.
- Las rutas se expresan relativas a la raíz correspondiente y no deben depender de rutas locales de una persona.

## 8. Documentación heredada y migración

La documentación procedente del repositorio de origen se conserva inicialmente como material de referencia. No se considera normativa ni se elimina antes de evaluar su contenido.

Para cada documento heredado:

1. Identificar su origen, propósito y alcance.
2. Contrastar sus afirmaciones con el código, contratos y arquitectura actuales.
3. Clasificar el contenido como vigente, adaptable, histórico, duplicado, obsoleto o no aplicable.
4. Extraer el conocimiento que aporte valor al proyecto actual.
5. Migrar el contenido válido a uno o más documentos UA en español, con nomenclatura y metadatos conformes a esta norma.
6. Actualizar enlaces, índices y referencias cruzadas.
7. Validar que el contenido migrado no contradiga la implementación.
8. Eliminar el original únicamente cuando no aporte valor residual y no sea necesario para conservar trazabilidad; si conserva valor histórico, mantenerlo identificado como no normativo.

La migración no consiste en traducir literalmente planes antiguos. Los pasos, rutas, dependencias, comandos y criterios se actualizan o se marcan como históricos según la realidad del proyecto actual.

## 9. Calidad y validación documental

Antes de aceptar una migración se comprueba:

- idioma español en el contenido propio;
- identificador único y correspondencia entre archivo, metadatos e índice;
- clasificación documental correcta;
- exactitud de rutas, comandos, versiones y contratos;
- enlaces internos válidos;
- ausencia de contenido duplicado o contradictorio;
- distinción explícita entre hechos implementados, decisiones aprobadas, propuestas y validaciones ejecutadas;
- cumplimiento de las reglas Markdown del repositorio.

La documentación no debe afirmar que una capacidad está implementada o validada sin evidencia verificable.

## 10. Propiedad y mantenimiento

Los mantenedores de Understand Anything son responsables de mantener esta norma y revisar sus cambios. Toda modificación de nomenclatura, catálogo, idioma o estructura documental debe actualizar esta norma y sus índices en el mismo cambio.
