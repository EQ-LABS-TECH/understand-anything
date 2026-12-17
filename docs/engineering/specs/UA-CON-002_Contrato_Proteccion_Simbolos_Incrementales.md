---
id: UA-CON-002
title: Contrato de protección de símbolos en análisis incremental
version: 1.0.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Contrato de protección de símbolos en análisis incremental

## 1. Propósito y alcance

Este control protege funciones, clases y métodos que ya existen en el grafo publicado. No reconstruye omisiones históricas, no modifica el filtrado de relevancia de símbolos nuevos y no evalúa la ejecución arbitraria de programas.

## 2. Límites de publicación

El límite de publicación se encuentra centralizado: prepare conserva una instantánea del grafo original antes de podar; merge valida su candidato; finalize vuelve a validar de forma independiente antes de escribir grafo, fingerprints y metadatos; repair sustituye únicamente las contribuciones actuales afectadas y se limita a un intento por combinación base/head.

Estos límites y la reconciliación de propiedad de aristas actuales son cobertura de regresión obligatoria.

La capa de evidencia de código fuente no debe mezclar declaraciones estructurales, nombres instalados en tiempo de ejecución y texto arbitrario del AST en un conjunto o booleano de ámbito de archivo. Esa mezcla produjo tanto ausencias falsas como preservaciones falsas.

## 3. Reglas de decisión

1. Un descriptor del grafo que se conserva debe mantener su tipo de símbolo, nombre y propiedad explícita de clase. Las funciones sin propietario requieren verificar su identidad de código fuente entre commits.
2. Las identidades de código fuente son `(path, kind, owner, name)`. La propiedad procede de los metadatos del receptor del extractor o del ámbito AST; la coincidencia en una misma línea nunca se utiliza para adivinar un receptor. Las ubicaciones desambiguan dentro de una revisión, pero no constituyen identidad entre revisiones. Las identidades duplicadas y las correspondencias múltiples con el grafo permanecen como desconocidas.
3. Una declaración actual única y un binding único en el grafo actual conservan el símbolo anterior. Una declaración sin nodo de grafo coincidente se informa como `still-present`.
4. Las identidades ausentes pasan a `unknown` si no se puede verificar el análisis sintáctico, la identidad de referencia, la versión de evidencia o la propiedad del ID actual. Una extracción vacía nunca demuestra una eliminación.
5. La evidencia versión 2 separa las brechas de cobertura de declaraciones de los posibles efectos en tiempo de ejecución. Las entradas incluyen `kind`, `scope`, `name`, sufijo opcional del nombre, ubicación y motivo. `scope` es un valor etiquetado: `file`, `class` con nombre, `local` con ID de ámbito AST o `unknown`. El ámbito local nunca representa incertidumbre comodín; los IDs locales no se comparan entre revisiones ni se exponen como IDs del grafo. Solo la evidencia compatible con la identidad ausente impide su eliminación. Lecturas ordinarias, cadenas y nombres de parámetros no son declaraciones. Los nombres literales de símbolos no se normalizan como delimitadores de IDs del grafo; por ejemplo, `#run` es distinto de `.run`.
6. Los instaladores estándar reconocidos conservan los nombres y propietarios exactos, incluidos lectores y escritores Ruby. Las claves dinámicas tienen nombre desconocido; los receptores no resueltos, sombreados o reasignados tienen propietario desconocido; la evaluación arbitraria, los alias de instaladores o las APIs de instalación sombreadas pueden requerir incertidumbre para todo el archivo. Las expresiones de clase no vinculadas conservan un ámbito léxico interno distinto; las expresiones expuestas mediante asignaciones no resueltas conservan incertidumbre. El control no ejecuta código ni restaura datos semánticos antiguos.
7. Si la identidad antigua, mapeada de forma única, está ausente bajo un perfil reconocido de cobertura de declaraciones y no queda ninguna brecha de cobertura ni efecto en tiempo de ejecución compatible, se informa `deleted`. Validar solo el esquema de evidencia no demuestra cobertura. Una declaración con el mismo nombre en otra clase no representa esa identidad. Reutilizar el ID antiguo del grafo para otro propietario constituye un conflicto de identidad hasta que el analizador proporcione descriptores distintos.
8. Cualquier entrada no resuelta bloquea la publicación. Se permite una reparación dirigida para regenerar archivos afectados completos. Si la reparación falla, los tres archivos de referencia persistidos deben permanecer sin cambios.

## 4. Matriz de verificación

Cada transición de código fuente se comprueba de forma independiente de los mecanismos de publicación.

| Dimensión | Casos requeridos |
| --- | --- |
| Resultado | conservado, presente pero omitido, eliminado realmente, desconocido |
| Identidad | ID estable, ID alternativo, ID reutilizado, mismo nombre en distintos propietarios, función libre frente a método, identidades duplicadas o sobrecargadas, líneas movidas |
| Nombres suplementarios | mismo nombre exacto o distinto, nombre desconocido, sufijo lector/escritor, escritura entre comillas o símbolo, escapes e interpolación |
| Ámbito | misma clase, otra clase, ámbito libre, receptor no resuelto/sombreado/reasignado, alias local o importado no relacionado, alias de instalador vinculado, evaluación arbitraria |
| Sintaxis | métodos, propiedades, JSX/TSX, propiedades de parámetros TypeScript, expresiones y asignaciones de clase, APIs de propiedades JavaScript/TypeScript; accesores, alias e instaladores Ruby; atributos e instaladores Python; extracción de receptores Go/Rust/C++ |
| Evidencia negativa | cadena no relacionada, parámetro, lectura o llamada normal, instalador estático de otro símbolo, accesor de otro propietario |
| Evidencia inválida | parser o adaptador de cobertura no soportado, recuperación/error de parseo, extracción vacía, versión o perfil de cobertura ausente, mapeo antiguo ambiguo |
| Publicación | omisión 20-a-1, recuentos iguales, rechazo de merge/finalize, éxito/fallo de reintento, baseline estable de prepare, fragmentos obsoletos, archivos eliminados/excluidos, ambos directorios de datos, reutilización de extremos de aristas actuales |

Las pruebas deben afirmar resultados positivos y negativos para cada reconocedor, no limitarse a añadir el último fallo reportado. Las pruebas de publicación existentes continúan verificando los bytes persistidos reales y las identidades de aristas recientes.

## 5. Implementación de ámbitos y cobertura

`symbol-scopes.ts` construye la tabla compartida de ámbitos léxicos y regiones de valores. Los bindings se indexan antes de resolver referencias y destinos de asignación, de modo que el orden de las declaraciones no invente una identidad de clase externa. Los nombres internos de expresiones de clase solo vinculan dentro de esa clase. Los cuerpos de clases/funciones y los inicializadores de campos terminan la región de valores contenedora. Las referencias de clases locales no dependen del inventario de mejor esfuerzo del extractor.

`symbol-evidence.ts` conecta esa tabla con las declaraciones estructurales y los efectos de ejecución. `symbol-coverage.ts` registra superficies de declaración con nombre no gestionadas y construcciones opacas de expansión. Una función o clase no extraída constituye una brecha de cobertura incluso después de un análisis sintáctico correcto; una referencia o nombre de parámetro no lo es. La evidencia ausente o mal formada se rechaza. El comparador consume esta evidencia sin recorrer el AST.

Los adaptadores actuales de cobertura de declaraciones cubren JavaScript/JSX, TypeScript/TSX, Ruby, Python, Go, Rust y C++. Otras gramáticas pueden analizar y conservar descriptores conocidos del grafo, pero no pueden autorizar automáticamente la eliminación de un símbolo omitido hasta que exista un adaptador de cobertura. La expansión o cualificación no soportada permanece como incertidumbre; este control conservador no es un verificador de equivalencia de compilador ni de ejecución.

## 6. Límites de interpretación

La comparación utiliza identidades representadas por el mismo parser/extractor en ambas revisiones, no equivalencia de tipos de todo el compilador ni ejecución arbitraria. Las identidades antiguas no extraíbles, los nombres o propietarios opacos y la cualificación de receptores no soportada permanecen como desconocidos. Los campos suplementarios describen la posible capacidad de llamada cuando el extractor solo proporciona un inventario de propiedades.

Un cambio de identidad de código fuente puede constituir una eliminación confirmada aunque otro propietario use el mismo nombre. Reutilizar el ID antiguo del grafo para esa identidad diferente se rechaza por separado.

La matriz de ámbitos se encuentra en `tests/skill/understand/test_symbol_evidence_matrix.test.mjs`; las comprobaciones de publicación permanecen en `test_prepare_incremental.test.mjs`. Los fixtures simulan la salida del analizador y no miden la frecuencia de omisiones de modelos de lenguaje en ejecuciones reales.