---
id: UA-ARC-006
title: Arquitectura de análisis multilenguaje
version: 1.1.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Arquitectura de análisis multilenguaje

## 1. Propósito

Definir cómo Understand Anything identifica lenguajes y frameworks, selecciona capacidades de análisis estructural y genera explicaciones adaptadas al lenguaje del código y al idioma de salida elegido por la persona usuaria.

## 2. Dos dimensiones independientes

La arquitectura distingue:

- **Lenguaje del proyecto:** lenguaje o formato de cada archivo analizado. Se determina a partir del nombre de archivo y su extensión, y permite seleccionar reglas, parsers, conceptos y referencias de lenguaje/framework.
- **Idioma de salida:** idioma utilizado por el modelo para generar resúmenes, descripciones, etiquetas, títulos, notas de lenguaje y recorridos. Se configura mediante --language o una preferencia persistida en el directorio de datos del proyecto.

No debe inferirse el idioma de salida a partir de la extensión de los archivos.

## 3. Registro de lenguajes

Core implementa LanguageRegistry, que registra LanguageConfig y permite consultar configuraciones por identificador, extensión o nombre de archivo.

Una configuración incluye:

- id y displayName;
- extensiones y nombres de archivo reconocidos;
- configuración opcional de Tree-sitter (paquete y archivo WASM);
- conceptos propios del lenguaje;
- patrones de archivos, como entry points, barrels, tests y configuración.

La resolución de archivos prioriza el nombre exacto (por ejemplo, Makefile o docker-compose.yml) y luego utiliza la extensión. Las configuraciones se validan mediante esquemas Zod. La configuración estricta para nuevas entradas exige al menos una extensión o un nombre de archivo detectable.

El registro contiene configuraciones integradas para lenguajes de programación y formatos no-code. La lista exacta se define en packages/core/src/languages/configs/index.ts; no debe duplicarse en esta arquitectura como una lista independiente que pueda quedar desactualizada.

## 4. Registro de frameworks

FrameworkRegistry agrupa configuraciones por identificador y lenguaje, y detecta frameworks examinando el contenido de los archivos de manifiesto declarados por cada configuración.

Cada FrameworkConfig define lenguajes compatibles, palabras clave de detección, archivos de manifiesto, ruta del fragmento de instrucciones y, opcionalmente, entry points y sugerencias de capas.

La detección de framework complementa la detección de lenguaje; no la sustituye.

## 5. Análisis estructural y degradación

El despacho estructural se separa del registro de lenguaje. `PluginRegistry` selecciona extractores específicos desde `packages/core/src/plugins/extractors/` y parsers deterministas para formatos no-code desde `packages/core/src/plugins/parsers/`. El registro de lenguaje aporta la configuración y el contexto; no implica que exista un extractor completo.

La implementación vigente contiene extractores específicos para TypeScript, Python, Go, Rust, Java, Ruby, PHP, C++, C#, Dart, Kotlin, Scala y Swift. Los parsers no-code cubren, entre otros, Dockerfile, ENV, GraphQL, JSON, Makefile, Markdown, Protobuf, shell, SQL, Terraform, TOML y YAML. Las listas ejecutables se mantienen en los índices de cada directorio y no deben duplicarse como catálogos cerrados en este documento.

Tree-sitter se utiliza cuando la configuración del lenguaje declara una gramática compatible. La propiedad treeSitter es opcional; por tanto, disponer de LanguageConfig no implica disponer de parser estructural.

Cuando no existe una configuración o parser estructural aplicable, el flujo puede conservar el análisis semántico y la representación del archivo, pero debe indicar la limitación correspondiente. La ausencia de parser no debe presentarse como análisis estructural completo.

La carga de gramáticas WASM se resuelve desde los paquetes instalados, no mediante rutas del checkout de desarrollo. Las gramáticas Dart y Swift se distribuyen en paquetes WASM propios mientras sus paquetes upstream no proporcionen artefactos compatibles.

## 6. Contexto de lenguaje y conceptos

Las Skills de análisis incorporan fragmentos de contexto específicos del lenguaje y del framework detectados. Estos recursos complementan las instrucciones base y permiten describir patrones propios sin duplicar el flujo general.

Core proporciona LanguageConfig y funciones para:

- detectar conceptos en tags, resúmenes y notas de lenguaje de cada nodo;
- combinar patrones generales con conceptos específicos;
- obtener el nombre de presentación del lenguaje;
- construir y analizar la respuesta de una lección de lenguaje.

Los fragmentos de lenguajes y frameworks son recursos funcionales de las Skills. Sus nombres, rutas e identificadores deben permanecer alineados con las configuraciones registradas.

## 7. Resolución del idioma de salida

La Skill understand resuelve el idioma de salida con este orden:

1. Si se proporciona --language, normaliza el valor, lo utiliza y actualiza outputLanguage en el archivo config.json del directorio de datos.
2. Si no se proporciona, prevalece una preferencia outputLanguage ya guardada.
3. Si no existe preferencia, en la primera ejecución se infiere el idioma predominante de la conversación.
4. Si el idioma detectado es inglés o no puede determinarse con confianza, se utiliza inglés sin interrumpir el flujo.
5. Si se detecta un idioma distinto del inglés, se solicita confirmación antes de iniciar el análisis. En ejecuciones no interactivas se utiliza el idioma detectado y se informa sin bloquear.
6. La decisión se persiste para evitar nuevas preguntas en análisis posteriores.

El idioma afecta a resúmenes, descripciones, tags, títulos, languageNotes, languageLesson y contenido textual de recorridos. Se mantienen en inglés los términos técnicos que no tengan una traducción estándar o cuya traducción reduzca precisión.

## 8. Límite de evidencia para eliminaciones incrementales

La capacidad de analizar un archivo y la capacidad de demostrar que un símbolo desapareció son contratos distintos.

La Skill documenta que la confirmación automática de eliminaciones requiere tanto un parser determinista como un adaptador de cobertura de declaraciones. Los adaptadores de cobertura declarados actualmente cubren JavaScript/JSX, TypeScript/TSX, Ruby, Python, Go, Rust y C++.

Otros lenguajes o formatos pueden analizarse y aportar nodos al grafo, pero la ausencia de símbolos no se considera una eliminación confirmada cuando falta el adaptador de cobertura correspondiente. En esos casos la decisión permanece unknown y bloquea la publicación hasta su revisión o soporte explícito.

No se debe ampliar la lista de cobertura por la sola existencia de una gramática Tree-sitter o de una configuración de lenguaje.

## 9. Fuentes de implementación y pruebas

- Configuraciones y registros: packages/core/src/languages/.
- Despacho de extractores: packages/core/src/plugins/registry.ts y packages/core/src/plugins/extractors/.
- Parsers no-code: packages/core/src/plugins/parsers/.
- Lecciones de lenguaje: packages/core/src/analyzer/language-lesson.ts.
- Resolución de idioma de salida: skills/understand/SKILL.md.
- Pruebas de registro: packages/core/src/__tests__/language-registry.test.ts.
- Pruebas de conceptos y lecciones: packages/core/src/__tests__/language-lesson.test.ts.
- Contrato de protección de símbolos: UA-CON-002.

La presencia de pruebas en el repositorio no equivale a afirmar que se hayan ejecutado en esta migración.
