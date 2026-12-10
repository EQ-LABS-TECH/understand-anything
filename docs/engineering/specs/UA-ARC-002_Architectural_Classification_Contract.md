---
id: UA-ARC-002
title: Contrato de clasificación arquitectónica portable para grafos de repositorios
version: 0.1.0
status: proposed
owner: Mantenedores de Understand Anything
created: 2026-12-10
updated: 2026-12-10
review_due: 2027-03-10
---

# Contrato de clasificación arquitectónica portable para grafos de repositorios

**Estado:** Propuesto; pendiente de revisión y aprobación  
**Alcance:** Modelo portable de clasificación para cualquier repositorio analizado  
**Principio rector:** La clasificación describe la responsabilidad arquitectónica, no el lenguaje, la extensión, el nombre ni la ubicación de un artefacto.

## 1. Contexto y problema

Un grafo de repositorio contiene nodos de distinta naturaleza técnica: archivos, funciones, clases, pruebas, configuraciones, servicios, tablas, endpoints, documentos y conceptos semánticos, entre otros.

La naturaleza técnica de un nodo no determina por sí sola su responsabilidad arquitectónica. Por ejemplo, un archivo de pruebas puede validar infraestructura, reglas de dominio, contratos de datos o documentación. Del mismo modo, una función puede pertenecer arquitectónicamente a infraestructura aunque su tipo técnico sea `function`.

El modelo debe funcionar en repositorios distintos, con lenguajes, frameworks, convenciones de nombres, estructuras de carpetas y estrategias de pruebas diferentes. No debe depender de las convenciones particulares del repositorio donde se implementa Understand Anything.

La clasificación arquitectónica también debe permanecer separada de las capas o agrupaciones internas detectadas en cada repositorio.

## 2. Objetivos

- Definir un vocabulario arquitectónico estable y portable entre repositorios.
- Separar responsabilidad arquitectónica, tipo técnico, contexto de pruebas y agrupación lógica.
- Clasificar archivos y nodos internos por su responsabilidad principal.
- Permitir que funciones y clases hereden la clasificación de su contenedor, con excepciones explícitas y trazables.
- Clasificar nodos semánticos sin contenedor mediante evidencia propia.
- Representar explícitamente los casos no clasificables sin asignaciones arbitrarias.
- Mantener reglas deterministas, explicables y verificables.
- Permitir que las convenciones locales de cada repositorio aporten evidencia sin convertirse en reglas universales.

## 3. Fuera de alcance

- Definir una estructura de carpetas obligatoria para todos los repositorios.
- Exigir nombres de archivos, prefijos, extensiones o lenguajes específicos.
- Sustituir los tipos técnicos de nodos.
- Sustituir las layers o agrupaciones lógicas detectadas por el analizador.
- Inferir la arquitectura completa de un sistema exclusivamente desde nombres de archivos.
- Obligar a que todo nodo tenga una categoría conocida cuando la evidencia sea insuficiente.
- Establecer aquí la implementación concreta de clasificadores por lenguaje o framework.

## 4. Modelo conceptual

El modelo separa cuatro dimensiones independientes:

| Dimensión | Pregunta que responde | Ejemplos |
| --- | --- | --- |
| Categoría arquitectónica | ¿Qué responsabilidad representa? | Code, Config, Docs, Infra, Data, Domain, Knowledge |
| Tipo técnico | ¿Qué clase de elemento es? | file, function, class, test, service, table, endpoint |
| Contexto de prueba | ¿Qué estrategia de prueba utiliza? | unit, integration, e2e |
| Layer | ¿En qué agrupación lógica del repositorio se encuentra? | packages, infrastructure, api, frontend |

Estas dimensiones pueden coexistir en un mismo nodo. No deben derivarse unas de otras mediante equivalencias rígidas.

### 4.1 Categoría arquitectónica

Cada nodo clasificable tendrá una categoría arquitectónica principal:

- `code`: implementación ejecutable y componentes cuya responsabilidad principal es implementar comportamiento técnico.
- `config`: configuración declarativa o parametrización que gobierna el comportamiento de herramientas, aplicaciones, entornos o procesos.
- `docs`: documentación cuyo propósito principal es explicar, especificar, registrar o guiar el uso y mantenimiento del sistema.
- `infra`: infraestructura técnica, automatización operativa, despliegue, CI/CD, aprovisionamiento, observabilidad y soporte de ejecución.
- `data`: estructuras, almacenamiento, persistencia, esquemas, modelos de datos físicos, transformaciones y contratos cuyo foco principal es representar o transportar datos.
- `domain`: conceptos, reglas, políticas, procesos y comportamiento propios del problema de negocio o dominio funcional.
- `knowledge`: conocimiento semántico extraído o representado, como entidades, conceptos, afirmaciones, fuentes y relaciones de conocimiento.

El estado `unknown` indica que no existe evidencia suficiente para asignar una de las siete categorías. No es una octava categoría arquitectónica ni debe presentarse como tal en la taxonomía.

La categoría principal es singular. Si un artefacto contiene responsabilidades distintas, el clasificador debe utilizar la responsabilidad dominante para el nodo contenedor y permitir clasificaciones justificadas en nodos internos cuando el grafo represente esas unidades por separado.

### 4.2 Tipo técnico

El tipo técnico identifica la forma del nodo y conserva su semántica propia. La categoría arquitectónica no debe reemplazarlo ni alterar su significado.

Por ejemplo, un mismo archivo puede contener nodos de tipo `file`, `function` y `class`; esos nodos pueden compartir la categoría arquitectónica sin compartir el tipo técnico.

El catálogo de tipos técnicos puede evolucionar según los analizadores y lenguajes soportados. No debe utilizarse como una tabla universal de categorías arquitectónicas.

### 4.3 Contexto de prueba

Cuando un nodo representa una prueba, el contexto de prueba se registra como una dimensión independiente:

- `unit`: valida una unidad acotada de comportamiento.
- `integration`: valida la interacción entre componentes, servicios, subsistemas o límites.
- `e2e`: valida un flujo completo desde una perspectiva de usuario, sistema o proceso.
- `other`: prueba identificada cuyo contexto no encaja en los anteriores.
- `unknown`: contexto de prueba no determinado.

Los prefijos y patrones locales, como `unit-`, `int-` y `e2e-`, son señales para inferir el contexto de prueba. No son categorías arquitectónicas ni convenciones obligatorias.

Ejemplos:

| Artefacto | Tipo técnico | Contexto de prueba | Categoría arquitectónica |
| --- | --- | --- | --- |
| `unit-price-calculation.test.mjs` | test/file | unit | domain o code, según la responsabilidad validada |
| `int-database-migration.test.mjs` | test/file | integration | data |
| `e2e-checkout.test.mjs` | test/file | e2e | domain, si valida el flujo funcional de compra |
| `unit-platform-table-consistency.test.mjs` | test/file | unit | infra, si valida una regla de consistencia de plataforma |
| `e2e-deployment.test.mjs` | test/file | e2e | infra, si valida el proceso operativo de despliegue |

La estrategia de prueba no determina la categoría. Dos pruebas `unit` pueden pertenecer a categorías diferentes; una prueba `e2e` no pertenece automáticamente a `domain`.

## 5. Reglas de clasificación

### 5.1 Responsabilidad principal

La categoría se asigna según la responsabilidad arquitectónica principal que el artefacto cumple en el sistema.

El clasificador debe considerar, en conjunto:

1. El propósito observable del artefacto.
2. Su contenido y comportamiento.
3. Los elementos que implementa, configura, documenta, valida o representa.
4. Sus relaciones con otros nodos.
5. Su ubicación y convenciones de nombres, como evidencia contextual.
6. La clasificación explícita mantenida por el repositorio, si existe y está validada.

La extensión, el nombre, el prefijo o la ruta pueden aportar evidencia, pero ninguno debe decidir la categoría de forma aislada.

### 5.2 Precedencia de evidencias

La clasificación debe seguir esta precedencia:

1. Override explícito, válido y trazable para el nodo.
2. Clasificación explícita validada del artefacto contenedor, cuando aplique la regla de herencia.
3. Evidencia semántica y funcional obtenida del contenido y las relaciones.
4. Convenciones locales de rutas, nombres, extensiones y herramientas.
5. `unknown` cuando la evidencia restante no permita una decisión confiable.

Una regla de menor precedencia no puede reemplazar silenciosamente una decisión válida de mayor precedencia.

### 5.3 Ambigüedad

Cuando un artefacto tenga responsabilidades múltiples o evidencia contradictoria:

- Se asigna la categoría de su responsabilidad dominante si puede justificarse.
- Se clasifican por separado las unidades internas cuando el grafo permita identificarlas.
- Se utiliza `unknown` cuando no pueda determinarse una responsabilidad dominante.
- Se conserva la evidencia y la razón de la decisión.
- No se debe forzar una categoría para completar artificialmente la cobertura.

La ambigüedad no se resuelve creando categorías específicas por lenguaje, framework, repositorio o convención de nombres.

### 5.4 Convenciones locales

Cada repositorio puede definir reglas adicionales para reconocer sus convenciones, por ejemplo:

- Prefijos de pruebas como `unit-`, `int-` y `e2e-`.
- Sufijos como `.test`, `.spec` o convenciones equivalentes.
- Directorios como `tests/unit`, `tests/integration` o `e2e`.
- Directorios operativos como `infrastructure`, `deploy` o `terraform`.

Estas reglas son adaptadores locales de evidencia. Deben mapearse al contrato común y no modificar su taxonomía. Una convención local nunca debe asumirse universal para otros repositorios.

## 6. Herencia y contenedores

### 6.1 Regla predeterminada

Los nodos que representan unidades internas de un artefacto contenedor heredan su categoría arquitectónica cuando exista una relación semántica de contención válida.

Ejemplos habituales:

- Funciones y clases heredan la categoría del archivo que las contiene.
- Secciones y bloques documentales heredan la categoría del documento que los contiene.
- Elementos internos de una definición de esquema heredan la categoría del artefacto de datos que los contiene.

La herencia se aplica por relación de contención, no por proximidad visual, dependencia o pertenencia a una misma layer.

### 6.2 Excepciones

Un nodo interno puede diferir de su contenedor únicamente cuando:

- Su responsabilidad arquitectónica sea identificable de forma independiente.
- La diferencia esté respaldada por evidencia explícita.
- El override registre una justificación y su procedencia.

No se permite cambiar la categoría de un nodo solo por su nombre técnico o por una inferencia débil.

### 6.3 Archivos con responsabilidades mixtas

Cuando un archivo contiene responsabilidades distintas:

- El nodo archivo recibe la categoría de su responsabilidad dominante.
- Las funciones, clases u otras unidades internas pueden tener overrides justificados.
- Si la responsabilidad dominante no puede determinarse, el archivo se marca como `unknown`.
- El clasificador no debe duplicar artificialmente el archivo para simular múltiples categorías.

## 7. Nodos sin contenedor

Los nodos sin un archivo o artefacto contenedor deben clasificarse mediante evidencia semántica propia.

Ejemplos: entidades, conceptos, temas, afirmaciones, fuentes, dominios, procesos o relaciones de conocimiento.

Reglas:

- Se utiliza el significado y la función del nodo, no una categoría técnica por defecto.
- Puede heredarse una categoría desde un nodo relacionado únicamente si la relación expresa una dependencia semántica equivalente a contención o especialización y la regla está definida.
- Una relación genérica como `depends_on`, `calls`, `references` o `connects_to` no transmite categoría por sí sola.
- Si no existe evidencia suficiente, se asigna `unknown`.
- Nunca se asigna `code` por defecto a un nodo sin contenedor.

## 8. Metadatos de clasificación

El contrato lógico mínimo por nodo es:

| Campo | Requerido | Descripción |
| --- | --- | --- |
| `architectureCategory` | Sí en grafos normalizados | Categoría principal o `unknown` |
| `classificationSource` | Sí | Origen de la decisión |
| `classificationConfidence` | Sí | Confianza de la clasificación, normalizada entre 0 y 1 |
| `classificationReason` | Condicional | Explicación breve de la evidencia o decisión |
| `classificationRuleId` | Condicional | Identificador estable de la regla aplicada |
| `inheritedFromNodeId` | Condicional | Nodo contenedor del que se heredó la categoría |
| `classificationOverride` | Condicional | Indica que se aplicó una excepción explícita |
| `testContext` | Solo para pruebas | unit, integration, e2e, other o unknown |

Valores recomendados para `classificationSource`:

- `explicit`: decisión declarada y validada.
- `inherited`: categoría heredada de un contenedor.
- `semantic`: inferida por contenido, propósito y relaciones.
- `repository_rule`: inferida mediante una convención local del repositorio.
- `unknown`: no existe evidencia suficiente.

La confianza expresa la calidad de la evidencia, no la importancia del nodo. Un override explícito no debe considerarse automáticamente correcto si carece de validación.

Los nombres anteriores definen el contrato lógico. La representación serializada concreta debe respetar el esquema de grafo vigente y su estrategia de versionado.

## 9. Layers y agrupaciones lógicas

Las layers permanecen independientes de la categoría arquitectónica.

- Una layer agrupa elementos según la estructura o arquitectura detectada en un repositorio.
- Una categoría agrupa elementos por responsabilidad arquitectónica.
- Un nodo puede pertenecer a una layer y tener una categoría distinta de otros nodos de esa misma layer.
- Una categoría puede contener nodos procedentes de múltiples layers.
- La pertenencia a una layer no implica herencia de categoría.
- La clasificación arquitectónica no reemplaza los identificadores de layer, sus relaciones ni sus etiquetas de contenedor.

La estructura de layers puede variar entre repositorios sin afectar la portabilidad de este contrato.

## 10. Composición de filtros y relaciones del grafo

Los filtros por categoría arquitectónica, tipo técnico, contexto de prueba y layer son dimensiones independientes.

Cuando se combinan, su semántica es AND: un nodo debe satisfacer todos los filtros activos. Una selección vacía en una dimensión no restringe el resultado.

Al filtrar el grafo:

- Se muestran los nodos que satisfacen todas las dimensiones activas.
- Las aristas visibles deben conectar nodos visibles.
- Las relaciones de contención deben conservarse cuando ambos extremos estén presentes.
- No se deben incorporar nodos de otra categoría únicamente porque estén conectados a un nodo visible.
- Las conexiones entre grupos o layers pueden representarse como portales o relaciones resumidas, sin romper el aislamiento del conjunto filtrado.
- La expansión de un archivo debe respetar la categoría efectiva de cada nodo interno y sus excepciones explícitas.

## 11. Compatibilidad y normalización

Los grafos históricos pueden carecer de metadatos de clasificación arquitectónica.

La migración debe realizarse mediante una normalización determinista:

1. Detectar la versión del esquema de entrada.
2. Recuperar evidencia disponible del nodo, su contenedor y sus relaciones.
3. Aplicar las reglas de clasificación y herencia de este contrato.
4. Registrar procedencia, confianza y justificación.
5. Asignar `unknown` cuando no exista evidencia suficiente.
6. Conservar los tipos técnicos, edges, layers y demás metadatos existentes.
7. Emitir un grafo que cumpla el esquema normalizado vigente.

La normalización no debe sobrescribir información explícita válida ni reinterpretar una categoría técnica heredada como si fuera una decisión arquitectónica confirmada.

Los grafos nuevos deben incorporar la clasificación durante la generación, no depender exclusivamente de una conversión posterior en el dashboard.

## 12. Criterios de aceptación

La implementación cumple este contrato cuando:

- [ ] La categoría arquitectónica no se deriva exclusivamente del tipo técnico.
- [ ] El mismo contrato funciona en repositorios con distintos lenguajes y estructuras.
- [ ] Los prefijos y patrones locales de pruebas se interpretan como evidencia del contexto de prueba, no como categoría.
- [ ] Pruebas unitarias, de integración y end-to-end pueden pertenecer a distintas categorías según su responsabilidad.
- [ ] Los nodos internos heredan la categoría por contención válida.
- [ ] Los overrides son explícitos, justificables y trazables.
- [ ] Los nodos sin contenedor se clasifican semánticamente o quedan como `unknown`.
- [ ] Los casos ambiguos no reciben categorías arbitrarias.
- [ ] Las layers permanecen independientes.
- [ ] Los filtros se componen de forma independiente y no muestran nodos ajenos por sus conexiones.
- [ ] La normalización de grafos antiguos es determinista y conserva la información existente.
- [ ] Los metadatos permiten explicar por qué cada nodo recibió su categoría.

## 13. Casos de validación portables

| Caso | Evidencia | Resultado esperado |
| --- | --- | --- |
| Archivo de pruebas `unit-*.test.mjs` | Prefijo y contenido de prueba unitaria | `testContext=unit`; categoría según el comportamiento validado |
| Archivo de pruebas `int-*.test.mjs` | Prefijo y contenido de integración | `testContext=integration`; categoría según los componentes o responsabilidad validados |
| Archivo de pruebas `e2e-*.test.mjs` | Prefijo y flujo completo | `testContext=e2e`; categoría según el proceso o sistema validado |
| Prueba de consistencia de plataforma | Valida contratos o invariantes operativas de plataforma | `infra` |
| Prueba de reglas de negocio | Valida políticas o cálculos del dominio | `domain` o `code`, según si representa la regla o su implementación |
| Función dentro de un archivo de infraestructura | Relación de contención | Hereda `infra` |
| Función con responsabilidad distinta demostrable | Evidencia explícita y override | Categoría propia con justificación |
| Nodo semántico sin archivo | Significado y relaciones semánticas | Categoría sustentada o `unknown` |
| Archivo con señales contradictorias | Evidencia insuficiente para una responsabilidad dominante | `unknown` o clasificación de unidades internas independientes |
| Nodo con contenedores de categorías incompatibles | Relaciones `contains` apuntan a contenedores clasificados de forma distinta | `unknown`, salvo override explícito y trazable |

Estos casos son ejemplos de comportamiento del contrato; no constituyen una lista cerrada de nombres de archivo ni reglas específicas de un repositorio.

## 14. Decisiones arquitectónicas

1. La responsabilidad arquitectónica es independiente de la forma técnica del nodo.
2. La taxonomía común se limita a siete categorías; `unknown` es un estado de clasificación.
3. El contexto de pruebas es una dimensión independiente y no determina la categoría.
4. Los patrones de nombres y rutas son evidencia local, nunca requisitos universales.
5. La herencia se basa en contención semántica válida.
6. Las excepciones de herencia requieren evidencia y trazabilidad.
7. Los nodos sin contenedor se clasifican por semántica, sin categoría por defecto.
8. Las layers se conservan como dimensión independiente.
9. Los grafos antiguos se normalizan de forma determinista y conservadora.

## 15. Estado de implementación y pendientes

### Implementado en el modelo de referencia

- Metadatos de clasificación incorporados al esquema de nodos y validados de forma compatible con grafos anteriores.
- Clasificador portable integrado en la construcción y normalización de grafos.
- Herencia por relaciones `contains`, detección de conflictos entre contenedores y overrides explícitos.
- Reglas locales configurables mediante opciones de validación, sin alterar la taxonomía común.
- Detección independiente de contexto `unit`, `integration`, `e2e`, `other` y `unknown`.
- Filtros independientes por categoría arquitectónica, tipo técnico, contexto de prueba y layer.
- Pruebas automatizadas añadidas para clasificación, herencia, overrides, reglas locales, normalización y filtros.

### Pendientes de cierre

- Formalizar el versionado del esquema cuando se estabilice el contrato.
- Definir umbrales operativos de confianza y un flujo de revisión para nodos `unknown`.
- Ejecutar lint, pruebas y builds completos; los casos añadidos deben pasar antes de considerar aceptados los criterios de la sección 12.
- Verificar compatibilidad con todos los consumidores y formatos de grafo soportados.

La implementación en Understand Anything debe ser una aplicación de este contrato, no una fuente de reglas exclusivas del producto. Cualquier otro repositorio debe poder adoptar el mismo modelo sin replicar las convenciones internas de Understand Anything.
