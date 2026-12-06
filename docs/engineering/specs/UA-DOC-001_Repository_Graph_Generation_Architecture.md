---
id: UA-DOC-001
title: Arquitectura de generación y publicación del grafo de repositorios
version: 0.1.0
status: proposed
owner: Understand Anything maintainers
created: 2026-12-05
updated: 2026-12-05
review_due: 2027-03-05
---

# Arquitectura de generación y publicación del grafo de repositorios

**Estado:** Propuesta de arquitectura  
**Alcance:** Análisis portable de repositorios, generación del grafo y publicación  
**Decisión confirmada:** Cualquier usuario debe poder analizar su propio repositorio. La funcionalidad no debe limitarse al repositorio fuente de Understand Anything.

## 1. Contexto y problema

Understand Anything genera actualmente un grafo de conocimiento del código a partir de un proyecto local y lo conserva en el directorio de datos de ese proyecto (`.ua/`, o el directorio heredado `.understand-anything/` cuando ya existe). El dashboard y las capacidades orientadas a agentes consumen ese grafo.

Un grafo representa una instantánea de una revisión concreta del código fuente. Tratar un archivo JSON versionado o un grafo publicado anteriormente como si siempre estuviera actualizado genera un problema de obsolescencia: el grafo puede dejar de representar el estado más reciente analizado del repositorio.

La arquitectura debe convertir la generación del grafo en una operación explícita y repetible, y permitir verificar la procedencia de cada grafo publicado.

## 2. Objetivos

- Permitir que cualquier usuario genere un grafo para un repositorio al que tenga autorización de acceso.
- Admitir generación manual desde herramientas de programación con IA compatibles y entornos de desarrollo locales.
- Admitir generación manual y automática mediante GitHub Actions.
- Analizar una revisión exacta del código fuente, identificada por repositorio, rama y commit SHA.
- Reutilizar el mismo motor de análisis de Understand Anything en todos los modos de ejecución.
- Publicar un grafo nuevo sin dejar inaccesible el último grafo válido cuando el análisis o la validación fallen.
- Permitir que el dashboard y las integraciones de agentes localicen el último grafo publicado correctamente.
- Conservar la procedencia necesaria para identificar cómo y desde qué revisión del código se generó un grafo.
- Establecer una vía para conservar y comparar generaciones históricas.

## 3. Fuera de alcance

- Exigir que los usuarios alojen sus repositorios en el repositorio de Understand Anything.
- Exigir GitHub Actions para el análisis manual local o iniciado desde herramientas de IA.
- Hacer que el dashboard sea responsable de analizar código fuente o generar grafos.
- Introducir un servicio centralizado de Understand Anything que necesariamente reciba el código fuente o las credenciales de los repositorios de los usuarios.
- Reemplazar el directorio de datos local del proyecto o romper su compatibilidad.
- Analizar automáticamente todas las ramas o todos los commits de cada repositorio.

## 4. Visión general de la arquitectura

El sistema se divide en selección de fuente, ejecución, análisis, validación, publicación y consumo. El analizador es independiente del disparador y del proveedor de almacenamiento.

```text
Usuario / herramienta de programación con IA       GitHub Actions
                 |                                       |
                 | solicitud manual                      | push / workflow_dispatch
                 |                                       | (schedule opcional)
                 +-------------------+-------------------+
                                     |
                           Solicitud de análisis
                    repositorio + ref + commit seleccionado
                                     |
                            Adquisición de fuente
                      workspace local o checkout Git
                                     |
                         Understand Anything Core
                                     |
                           Generación del grafo
                  nodos, aristas, capas, recorridos, metadatos
                                     |
                          Validación del grafo
                                     |
                         Generación inmutable
                                     |
                         Adaptador de publicación
                         /                       \
              Datos del proyecto local       Almacenamiento remoto
                    (.ua/)                    generaciones versionadas
                         \                       /
                          +----------+----------+
                                     |
                              Puntero latest
                                     |
                         Dashboard / MCP / IA
                         consumidores de solo lectura
```

El diagrama describe componentes lógicos. No exige un servicio alojado ni una estructura específica de repositorio GitHub.

## 5. Selección de fuente y solicitud de análisis

Cada solicitud de análisis debe resolverse a una revisión inmutable del código fuente antes de iniciar el análisis.

### 5.1 Identidad de fuente requerida

Cada generación registra, como mínimo:

- Identidad canónica del repositorio (proveedor y owner/repositorio, o una identidad de repositorio local cuando no exista un remoto).
- Rama o ref solicitada.
- Commit SHA resuelto que realmente se analizó.
- Marcas de tiempo de inicio y finalización del análisis.
- Versión del analizador Understand Anything.
- Versión del esquema del grafo.
- Identificador de generación.
- Modo de ejecución y origen del disparador.

El nombre de una rama es mutable. El commit SHA es la identidad autoritativa del código fuente analizado. Si la rama avanza mientras se ejecuta un trabajo, la generación sigue asociada al SHA que se obtuvo al iniciar el trabajo.

### 5.2 Adquisición de fuente

El analizador trabaja sobre una instantánea del sistema de archivos. El adaptador de fuente proporciona esa instantánea:

- **Modo local/manual:** utiliza el repositorio o workspace local seleccionado. Si se solicita otro repositorio de GitHub, obtiene un checkout autenticado mediante credenciales que ya estén disponibles en el entorno del usuario.
- **Modo GitHub Actions:** obtiene el repositorio configurado y la revisión exacta del evento o del despacho antes de invocar el analizador.

El adaptador de fuente no debe entregar credenciales al analizador ni persistirlas en el grafo. Los tokens no deben aparecer en la salida de comandos, logs, metadatos del grafo ni artefactos generados.

Los repositorios privados solo se admiten cuando el usuario o el workflow que invoca el proceso tiene los permisos correspondientes. El plugin no debe elevar esos permisos.

## 6. Modos de ejecución

Ambos modos invocan el mismo motor de análisis y las mismas reglas de validación del grafo.

### 6.1 Generación manual

El usuario inicia la generación manual, por ejemplo, mediante una skill, comando, herramienta MCP o herramienta de programación con IA compatible de Understand Anything.

La solicitud debe permitir identificar:

- Repositorio o workspace local de destino.
- Rama, etiqueta o commit que se analizará; cuando corresponda, se utilizará por defecto la revisión actualmente seleccionada.
- Análisis completo o análisis incremental compatible.
- Destino de salida: datos locales del proyecto o un destino de publicación configurado.

La herramienta de IA actúa como interfaz y orquestador. No debe implementar un segundo motor de generación de grafos. El analizador debe informar el progreso, devolver el resultado de la generación y exponer los errores de validación en un formato legible por máquinas cuando sea posible.

La generación manual también puede iniciarse mediante GitHub Actions con `workflow_dispatch`. Esta es una vía de ejecución remota, no un requisito para el análisis manual local.

### 6.2 Generación automática

Un repositorio puede habilitar un workflow de automatización. El workflow debe configurarse para cada repositorio de destino y no debe asumir que el repositorio fuente es el de Understand Anything.

Disparadores admitidos:

1. `push` a la rama oficial configurada.
2. `workflow_dispatch` para una ejecución solicitada explícitamente.
3. `schedule` opcional para repositorios que necesiten reconciliación periódica.

Por defecto, el workflow no debe analizar todas las ramas. La rama oficial configurada representa la versión que el propietario del repositorio desea publicar como grafo vigente.

Para eventos `push`, el workflow analiza el commit SHA exacto del evento. Para el despacho manual, resuelve el ref seleccionado a un SHA y registra ambos valores.

### 6.3 Comportamiento actual de actualización automática local

La opción actual `/understand --auto-update` configura actualizaciones automáticas locales del grafo al realizar commits. Es distinta de la automatización remota mediante GitHub Actions:

- La actualización automática local se limita al checkout local y sus hooks.
- La automatización con GitHub Actions se limita a un repositorio remoto y una rama configurados.

Ambos mecanismos pueden coexistir, pero sus configuraciones y estados de ejecución no deben confundirse.

## 7. Generación y validación del grafo

Understand Anything Core existente sigue siendo el único motor de generación del grafo.

El resultado del análisis contiene los nodos, aristas, capas, recorridos y metadatos del proyecto. Antes de publicar, el sistema debe validar como mínimo:

- Esquema del grafo y metadatos obligatorios.
- Estructura de nodos y aristas, así como sus referencias.
- Consistencia interna de capas y recorridos.
- Identidad del repositorio y commit SHA analizado.
- Versiones del analizador y del esquema del grafo.
- Integridad del resultado generado.

Un fallo de análisis o validación debe producir un registro de generación fallida o un resultado de diagnóstico, nunca un nuevo grafo vigente.

## 8. Publicación y almacenamiento

La publicación se separa del análisis mediante un adaptador de almacenamiento. El analizador no debe conocer si el resultado se escribe en el directorio local del proyecto, en un almacén respaldado por Git o en otro backend compatible.

### 8.1 Publicación local

Para la ejecución local/manual, se conserva la convención actual de datos del proyecto:

- `.ua/knowledge-graph.json` es la ubicación del grafo vigente para proyectos nuevos.
- `.understand-anything/knowledge-graph.json` continúa admitiéndose cuando un proyecto ya utiliza el directorio heredado.

La escritura debe realizarse en un archivo temporal; el resultado completo se valida antes de reemplazar el grafo vigente. Si ocurre un fallo, se conserva el último grafo válido.

### 8.2 Publicación remota

La publicación remota debe ofrecer una forma estable de recuperar el último grafo sin exigir que el dashboard ejecute el análisis.

La implementación inicial recomendada, priorizando GitHub, utiliza un ref de almacenamiento dedicado y configurable (por ejemplo, una rama separada), distinto de la rama fuente. Este ref almacena:

- Una generación inmutable identificada por repositorio y commit SHA (o por un identificador de generación único).
- Un manifiesto o puntero pequeño `latest` que identifica la generación publicada correctamente más reciente.
- Metadatos de procedencia de cada generación.

El nombre y la estructura del ref de almacenamiento son configuración, no supuestos codificados. La rama fuente no debe contaminarse con commits de grafos generados, salvo que el propietario del repositorio elija explícitamente ese modo.

Los artefactos de GitHub Actions también pueden generarse para descarga y diagnóstico. No deben ser el único mecanismo de almacenamiento durable cuando el dashboard necesita recuperar de forma confiable el último grafo: las políticas de retención y acceso de los artefactos pueden variar.

Un adaptador de almacenamiento futuro puede apuntar a almacenamiento de objetos u otro servicio de artefactos sin cambiar el analizador ni el esquema del grafo.

### 8.3 Regla de actualización atómica

La publicación sigue un proceso de dos fases:

1. Escribir el grafo candidato y sus metadatos bajo un identificador de generación nuevo e inmutable.
2. Validar que la generación esté completa y pueda leerse.
3. Actualizar el puntero `latest` como última operación de publicación.

La actualización del puntero debe condicionarse al valor anterior esperado o protegerse mediante un mecanismo equivalente de concurrencia. Si falla el análisis, la validación o la carga de la generación, el puntero permanece sin cambios y el grafo válido anterior continúa disponible.

Las ejecuciones concurrentes para el mismo repositorio y rama oficial deben serializarse o utilizar semántica compare-and-swap. Una ejecución más lenta correspondiente a un commit antiguo no debe reemplazar una generación exitosa más reciente. Antes de actualizar `latest`, se compara el commit candidato con el HEAD de la rama configurada y se aplica una política documentada para ejecuciones obsoletas.

## 9. Consumidores del dashboard y de agentes

El dashboard es un consumidor de solo lectura de los datos publicados del grafo.

No debe:

- Clonar ni analizar el repositorio fuente.
- Invocar el motor de análisis.
- Mantener credenciales de escritura del repositorio.
- Actualizar el puntero `latest`.

Un resolvedor de grafos obtiene el manifiesto `latest` y carga la generación inmutable a la que apunta. Debe exponer a la interfaz la procedencia (repositorio, rama, commit SHA, fecha de generación y versión del analizador).

El mismo contrato de lectura puede utilizarse en herramientas MCP e integraciones de IA. Un consumidor puede leer un grafo local o publicado remotamente, pero no debe tratar silenciosamente una copia local obsoleta como si fuera la última generación remota.

Si no puede recuperarse la última generación, los consumidores deben informar el fallo de recuperación y, cuando exista, identificar la última generación almacenada localmente en caché y su commit SHA.

## 10. Modelo de seguridad

- El propietario del repositorio concede el acceso mediante la autenticación GitHub existente del usuario o los permisos del workflow.
- GitHub Actions utiliza los permisos mínimos necesarios. El checkout de la fuente generalmente requiere acceso de lectura; publicar en un ref de almacenamiento de grafos requiere acceso de escritura a contenidos, limitado a ese destino.
- No se debe solicitar acceso de escritura a la rama fuente cuando se publica en un ref de almacenamiento separado.
- No se deben guardar personal access tokens, claves privadas de GitHub Apps ni otras credenciales en archivos del grafo, artefactos, logs o configuración versionada.
- El contenido y los grafos de repositorios privados heredan las restricciones de acceso definidas por el propietario. Por defecto, no se debe publicar el grafo de un repositorio privado en un destino público.
- El contenido del repositorio y los textos del grafo generado deben tratarse como entradas no confiables al mostrarse en dashboards o enviarse a herramientas de IA.
- Se debe evitar ejecutar scripts del repositorio no confiable durante la adquisición de fuente o la generación del grafo, salvo que una funcionalidad revisada por separado lo requiera explícitamente.
- Se deben aplicar controles de concurrencia y restringir quién puede invocar workflows que publiquen grafos.
- Se debe documentar que el propietario del repositorio configura los permisos y secretos del workflow; la instalación no debe crear credenciales de forma silenciosa.

## 11. Trazabilidad e historial

Cada generación exitosa es inmutable y registra:

| Campo | Propósito |
|---|---|
| Identidad del repositorio | Identifica la fuente analizada |
| Ref solicitado | Registra la rama, etiqueta o ref seleccionado |
| Commit SHA | Identifica la instantánea exacta de código fuente |
| ID de generación | Identifica de forma única el resultado del grafo |
| Fecha de generación | Registra cuándo terminó el análisis |
| Versión del analizador | Identifica la implementación que generó el grafo |
| Versión del esquema del grafo | Identifica el contrato de serialización |
| Disparador / modo de ejecución | Distingue ejecución manual, push, dispatch y schedule |
| Estado del resultado | Distingue generaciones exitosas y fallidas |

El puntero `latest` referencia una generación exitosa. Las generaciones históricas siguen siendo accesibles de forma independiente de ese puntero.

La retención es configurable y no debe eliminar la generación a la que apunta actualmente `latest`. Las generaciones fallidas pueden conservar diagnósticos sin exponerse como grafos vigentes.

## 12. Etapas de entrega

### Etapa 1 — Generación manual y publicación local segura

- Formalizar la solicitud de análisis y los metadatos de revisión de fuente.
- Reutilizar el pipeline actual de análisis de Core.
- Hacer atómico el reemplazo del grafo local: validar primero y reemplazar después.
- Exponer un punto de entrada manual mediante la skill existente y las interfaces de agentes compatibles.
- Asegurar que el dashboard lea el grafo resultante sin realizar análisis.

### Etapa 2 — Automatización con GitHub Actions

- Proporcionar un workflow reutilizable o una plantilla de workflow que los propietarios puedan incorporar a sus propios repositorios.
- Admitir push a la rama oficial configurada y `workflow_dispatch`.
- Añadir ejecución programada opcional.
- Obtener y analizar el commit exacto solicitado.
- Publicar en un ref de almacenamiento de grafos separado y configurable.
- Añadir permisos mínimos, control de concurrencia y actualizaciones seguras del puntero `latest`.

### Etapa 3 — Historial y comparación de grafos

- Conservar generaciones inmutables de grafos.
- Añadir descubrimiento del historial y configuración de retención.
- Comparar dos generaciones mediante su esquema y procedencia de commits.
- Exponer nodos/aristas agregados, eliminados y modificados, así como metadatos relevantes, en el dashboard y las herramientas de agentes.

## 13. Criterios de aceptación

- Un usuario puede generar un grafo para un repositorio distinto del repositorio de Understand Anything.
- Una herramienta de IA compatible puede invocar el análisis manual sobre el workspace actual sin requerir GitHub Actions.
- La misma implementación del analizador se utiliza en la ejecución local/manual y en GitHub Actions.
- Un workflow puede configurarse para la rama oficial seleccionada por el propietario del repositorio.
- Los eventos push analizan el commit SHA del evento; el despacho manual registra el commit SHA resuelto.
- El grafo registra repositorio, rama/ref, commit SHA, fecha de generación, versión del analizador y versión del esquema.
- Un fallo de análisis o validación nunca reemplaza el último grafo válido.
- Las ejecuciones concurrentes o fuera de orden no pueden retroceder `latest` a un commit fuente anterior.
- El dashboard consume el último grafo publicado y no analiza código fuente.
- Las credenciales de repositorios privados nunca se escriben en el resultado del grafo ni en los logs.
- Las generaciones históricas pueden recuperarse independientemente del puntero `latest` actual.

## 14. Decisiones pendientes antes de la implementación

Estos puntos no impiden documentar la arquitectura, pero deben resolverse antes de implementar la etapa correspondiente:

1. **Modalidad de integración GitHub:** workflow reutilizable, plantilla de workflow copiable o ambos. La vía inicial recomendada es una plantilla copiable, con un workflow reutilizable cuando el modelo de permisos de GitHub lo permita.
2. **Almacenamiento remoto del grafo:** confirmar una rama Git dedicada como backend durable inicial, incluidos su nombre, modelo de acceso y política de retención.
3. **Selección de destino remoto manual:** decidir si la primera interfaz manual de herramientas de IA acepta únicamente un workspace local o también un repositorio/ref GitHub y realiza un checkout autenticado.
4. **Recuperación desde el dashboard:** decidir cómo obtiene el dashboard un grafo privado (archivo local, acceso autenticado a GitHub u otro mecanismo de entrega autorizado). Los grafos públicos pueden utilizar un endpoint de lectura público.
5. **Política ante cambios de HEAD:** definir si una ejecución exitosa se rechaza por obsoleta o si el workflow programa automáticamente una nueva ejecución cuando la rama oficial avanza durante el análisis.
6. **Retención del historial:** definir la retención predeterminada y si el historial se conserva indefinidamente o se depura por cantidad o antigüedad.

Estas son decisiones de implementación, no motivos para restringir la funcionalidad a un único repositorio o plataforma de IA.

## 15. Compatibilidad con la implementación actual

La arquitectura amplía el flujo de análisis local actual en lugar de reemplazarlo:

- La skill `/understand` actual ya resuelve un directorio de proyecto de destino, lee su commit Git y escribe el grafo en el directorio de datos del proyecto.
- La opción actual `--auto-update` configura actualizaciones locales activadas por commits; no sustituye a GitHub Actions.
- El dashboard actual consume los datos del grafo generado y permanece separado del análisis del repositorio.
- El paquete MCP actual expone capacidades orientadas al grafo para agentes compatibles con MCP; el punto de entrada de análisis manual y el resolvedor de grafos remotos deben añadirse mediante contratos explícitos, sin duplicar la lógica de análisis.

La implementación debe verificar las API actuales de los paquetes y los contratos de los workflows antes de seleccionar módulos, rutas de archivos o nombres de comandos exactos. Esta especificación define el comportamiento objetivo; no afirma que la publicación remota o el almacenamiento histórico de grafos ya existan.
