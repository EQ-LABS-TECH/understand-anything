---
id: UA-VAL-003
title: Registro de compatibilidad de plataformas de IA
version: 1.3.6
status: in-progress
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-17
---

# Registro de compatibilidad de plataformas de IA

## 1. Propósito

Conservar los resultados de la primera pasada de compatibilidad de Understand Anything con hosts de IA. Distingue compatibilidad documental, integridad del manifiesto, instalación comprobada y ejecución funcional. La presencia de un manifiesto o destino en un instalador no demuestra por sí sola que una plataforma funcione correctamente.

## 2. Criterios de estado

- **Validado en CLI:** se ejecutó la instalación o el flujo indicado y se observó el resultado.
- **Documentado:** la documentación oficial del host describe el formato o la ubicación utilizada; todavía no hay prueba funcional de instalación.
- **Parcial:** existe evidencia de instalación o descubrimiento, pero falta comprobar la invocación o alguna capacidad.
- **Pendiente:** todavía no se completó la verificación específica de esa plataforma.
- **Limitación conocida:** hay una diferencia de capacidad que debe quedar explícita en la documentación.

## 3. Matriz de compatibilidad

| Proveedor | Plataforma / entorno | Resultado de la primera pasada | Estado |
| --- | --- | --- | --- |
| OpenAI | ChatGPT Desktop / Work | Agent Plugins permite distribuir Skills y, opcionalmente, servidores MCP. Este plugin incluye Skills, pero no MCP, hooks ni subagentes. El catálogo `.agents/plugins/marketplace.json` declara `policy.installation`, `policy.authentication: ON_INSTALL` y `category`. El usuario confirmó que utiliza el plan Free; no se pudo verificar el acceso a Work en su cuenta. | No verificable por limitación de acceso del plan; no clasificar como incompatibilidad del plugin. |
| OpenAI | Codex CLI | Codex CLI 0.178.0 instalado en Windows. Se registró el marketplace `EQ-LABS-TECH/understand-anything` en la rama `feat/diff-explorer-filters`; tras corregir la ruta del plugin a `./marketplace/plugins/understand-anything`, Codex actualizó el marketplace sin errores y descubrió `understand-anything@understand-anything` v2.9.8. La instalación terminó correctamente y `plugin list --json` confirmó `installed: true` y `enabled: true`. Se comprobaron las 10 Skills del plugin en la caché instalada. El plugin no contiene `mcp.json` ni se encontró configuración MCP propia; los servidores mostrados por `codex mcp list` pertenecen al entorno Codex y no se atribuyen al plugin. Se intentó invocar `$understand-anything:understand`; el modelo inicial `gpt-6.1-sol` no era compatible con autenticación mediante cuenta ChatGPT. Codex cambió a `gpt-6-luna medium`, pero bloqueó la ejecución por cuota mensual Free agotada (0 % restante; restablecimiento indicado: 2026-12-27 09:56). La Skill no llegó a ejecutarse. | Parcial: marketplace, descubrimiento, instalación y Skills validados; ejecución funcional pendiente por límite de uso de la cuenta, no por fallo demostrado del plugin. |
| Google | Gemini CLI | Gemini CLI 0.74.0 instalado en Windows y autenticado mediante Gemini API key. Se enlazaron individualmente las 10 Skills del plugin con `gemini skills link <ruta> --scope workspace`; `/skills list` confirmó las 10 Skills. Se activaron `repository-guide`, `understand-chat` y `understand-explain`. `repository-guide` cargó `SKILL.md`; `understand-chat` localizó y leyó el grafo empaquetado, ejecutó `git rev-parse HEAD` y trató de comparar el hash registrado, pero `git diff` devolvió `fatal: bad object` porque ese objeto no está en el repositorio local. Con `gemini-3.8-flash` la cuota bloqueó la respuesta; al cambiar a `gemini-3.5-flash-lite`, `understand-chat` y `understand-explain` completaron respuestas y consultas de lectura. Además, se auditó en modo de solo lectura la generación CI identificada en la sección 10: 1.588 nodos y 1.882 relaciones; 16 nodos de tipo archivo sin relaciones; sin relaciones inválidas, referencias a nodos inexistentes ni identificadores duplicados. La auditoría estructural no equivale a validar la exactitud semántica de todas las explicaciones. No se ejecutó `/understand` ni se regeneró el grafo. | Parcial: descubrimiento 10/10, invocación de tres Skills y auditoría estructural del grafo CI comprobados; consulta funcional sobre un grafo local y validación semántica exhaustiva pendientes. |
| Google | Antigravity CLI | Antigravity CLI 1.5.32 en Windows. Se configuró `.agents/skills.json` sin BOM UTF-8 para descubrir directamente `marketplace/plugins/understand-anything/skills`; al retirar `include_only`, el catálogo mostró las 10 Skills del plugin (10/10). Se invocaron mediante sus referencias `source:..:marketplace:plugins:understand-anything:skills:<skill>`. `repository-guide` quedó activa como contexto. `understand-chat`, `understand-explain`, `understand-diff` y `understand-dashboard` ejecutaron su comprobación inicial, pero se detuvieron porque no existe `.ua/knowledge-graph.json` ni el grafo heredado `.understand-anything/knowledge-graph.json`. No se ejecutó `/understand`, no se generó el grafo y no se inició el Dashboard. No se probó Antigravity App ni IDE. | Parcial: descubrimiento 10/10 e invocación de cinco Skills comprobados; ejecución funcional de las Skills dependientes del grafo pendiente. |
| xAI | Grok Build — Agents Window | Reconoce el manifiesto .cursor-plugin/plugin.json y descubre Skills desde .agents/skills/ y .cursor/skills/, incluidas las ubicaciones globales. | Documentado; prueba de instalación pendiente. |
| xAI | Grok Build — Terminal UI | Descubre Skills globales en ~/.agents/skills/ y ~/.grok/skills/, además de Skills del proyecto y de plugins habilitados. | Documentado; prueba de instalación pendiente. |
| Anthropic | Claude Code | La instalación y validación CLI fueron confirmadas por la persona responsable del proyecto, sin advertencias. | Validado en CLI. |
| Microsoft | GitHub Copilot CLI | Marketplace registrado, plugin descubierto e instalación desde understand-anything@understand-anything completada. plugin list --json mostró marketplace understand-anything, versión 2.9.8 y estado habilitado. skill list --json reconoció 10 Skills del plugin. | Parcial: instalación y descubrimiento validados; invocación funcional pendiente por cuota mensual agotada. |
| Microsoft | Visual Studio Code con GitHub Copilot | Admite instalación desde marketplace o repositorio, reconoce formatos Agent Plugins y Claude, y descubre plugins instalados mediante Copilot CLI. El soporte de plugins debe habilitarse con chat.plugins.enabled. | Documentado; instalación funcional pendiente. |
| Devin | Plugin nativo y Skills portables | El plugin se carga en CLI, Desktop y cloud. Los subagentes personalizados solo se cargan en CLI/Desktop; las sesiones cloud ejecutan hooks de comando, pero omiten hooks de prompt y SessionEnd. Las Skills portables son una modalidad separada. | Documentado; prueba de instalación y capacidades pendiente. |
| Otros | Cursor | El manifiesto/destino correspondiente está declarado. | Pendiente de verificación específica. |
| Otros | OpenCode | Destino declarado por el instalador. | Pendiente de verificación específica. |
| Otros | OpenClaw | Destino declarado por el instalador. | Pendiente de verificación específica. |
| Otros | Pi | Destino declarado por el instalador. | Pendiente de verificación específica. |
| Otros | Vibe | Destino declarado por el instalador. | Pendiente de verificación específica. |
| Otros | Hermes | Destino declarado por el instalador. | Pendiente de verificación específica. |
| Otros | Cline | Destino declarado por el instalador. | Pendiente de verificación específica. |
| Otros | KIMI | Destino declarado por el instalador; admite la configuración específica KIMI_CODE_HOME. | Pendiente de verificación específica. |
| Otros | Trae (ID `trae`) | Destino global `~/.trae/skills/` declarado por los instaladores; la comunidad oficial documenta la ubicación global `.trae/skills`. | Pendiente de verificación específica. |
| Otros | Trae CN (ID `trae-cn`) | Destino global `~/.trae-cn/skills/` declarado por los instaladores. Es una variante de instalación del mismo producto Trae, no un proveedor distinto. | Pendiente de verificación específica. |
| Otros | Nanobot | Destino declarado por el instalador; la ruta efectiva depende de la configuración del entorno/workspace. | Pendiente de verificación específica. |
| Otros | Kiro | Destino declarado por el instalador. | Pendiente de verificación específica. |

## 4. Evidencia de Copilot CLI

La prueba se realizó con GitHub Copilot CLI 1.0.127 y Understand Anything 2.9.8:

1. Se registró el marketplace EQ-LABS-TECH/understand-anything#feat/diff-explorer-filters.
2. copilot plugin marketplace browse understand-anything descubrió understand-anything.
3. Se retiró la instalación directa anterior y se instaló understand-anything@understand-anything.
4. Copilot informó que el plugin se instaló correctamente y que se instalaron 10 Skills.
5. copilot plugin list --json mostró enabled: true, marketplace: understand-anything y version: 2.9.8.
6. copilot skill list --json mostró las 10 Skills del plugin habilitadas.

La invocación funcional de /understand no pudo completarse: Copilot informó que la cuota mensual del plan Free estaba agotada. Por tanto, la instalación desde marketplace está validada, pero no la ejecución de la Skill.

La actualización posterior quedó comprobada desde la instalación existente, sin desinstalar el plugin ni limpiar cachés:

1. `copilot plugin marketplace update understand-anything` terminó con `Marketplace "understand-anything" updated successfully`.
2. `copilot plugin update understand-anything@understand-anything` terminó con `Plugin "understand-anything@understand-anything" updated successfully (v2.9.8; version unchanged)`.
3. Se comparó el SHA256 del `skills/understand/SKILL.md` del repositorio y del archivo instalado. Ambos devolvieron `99F88C26133DBB17926318F659BA922673954C733C62A597172AF268D386421F`.
4. `copilot plugin list --json` confirmó `enabled: true`, `marketplace: understand-anything` y `version: 2.9.8`.
5. `copilot skill list --json` reconoció las 10 Skills del plugin y las mostró habilitadas.
6. Al iniciar la sesión, Copilot informó `MCP Servers reloaded: 2 servers connected` y reconoció `/understand-anything:repository-guide`.
7. La invocación de `/understand` quedó bloqueada por `You have exceeded your monthly quota`. También apareció el aviso de que se agotaron las solicitudes mensuales de Copilot Free. El mensaje `No Copilot instructions found for this repository` es independiente de la instalación del plugin; no se ejecutó `/init` porque no es necesario para resolver la cuota ni validar la instalación.

Conclusión: actualización, integridad del archivo, descubrimiento de las 10 Skills y conexión de los 2 servidores MCP comprobados. La ejecución funcional de `/understand` permanece pendiente hasta disponer de cuota. No se identifica un fallo de instalación.

La prueba corresponde a la rama feat/diff-explorer-filters. No implica que el marketplace de main ya contenga esos cambios.

## 5. Verificación de acceso a ChatGPT Work y Codex CLI

### ChatGPT Desktop / Work

El usuario confirmó que su cuenta utiliza el plan Free y que no ha actualizado el plan durante el mes. No se pudo comprobar la importación, habilitación ni ejecución del plugin en Work. Este resultado se registra como una limitación de acceso/no verificable en la cuenta actual, no como incompatibilidad del plugin.

### Codex CLI

La prueba se realizó en Windows PowerShell con Codex CLI 0.178.0. El instalador oficial dejó el ejecutable en `%LOCALAPPDATA%\Programs\OpenAI\Codex\bin\codex.exe`; se utilizó la ruta absoluta porque la sesión de PowerShell no había incorporado el directorio al `PATH`.

Evidencia observada:

1. `codex plugin marketplace add EQ-LABS-TECH/understand-anything --ref feat/diff-explorer-filters --sparse .claude-plugin --sparse marketplace/plugins/understand-anything` registró el marketplace en la caché local de Codex.
2. La primera inspección confirmó que el marketplace contenía `.claude-plugin/marketplace.json` y que su entrada apuntaba a `marketplace/plugins/understand-anything`, pero el plugin no aparecía en `available`.
3. Se actualizó el origen de la entrada a `./marketplace/plugins/understand-anything` en el commit `83baf1103d4f14e16a87aa8138997867eeed2cb6`.
4. Tras sincronizar el checkout local y ejecutar `codex plugin marketplace upgrade understand-anything --json`, Codex informó `errors: []`.
5. `codex plugin list --json --available` descubrió `understand-anything@understand-anything`, versión `2.9.8`, con origen Git `https://github.com/EQ-LABS-TECH/understand-anything.git`.
6. `codex plugin add understand-anything@understand-anything` terminó con `Added plugin` y mostró la ruta instalada bajo `%USERPROFILE%\.codex\plugins\cache\understand-anything\understand-anything\2.9.8`.
7. `codex plugin list --json` confirmó `installed: true` y `enabled: true`.
8. La carpeta `skills` de la instalación contiene las 10 Skills: `repository-guide`, `understand`, `understand-chat`, `understand-dashboard`, `understand-diff`, `understand-domain`, `understand-explain`, `understand-figma`, `understand-knowledge` y `understand-onboard`.
9. No se encontró `mcp.json` ni `config.toml` dentro del plugin instalado. La salida de `codex mcp list` mostró servidores propios del entorno Codex; no se consideran evidencia de servidores MCP aportados por Understand Anything.

Conclusión: marketplace, descubrimiento, instalación y presencia de las 10 Skills comprobados en Codex CLI 0.178.0 sobre Windows. Se inició la invocación de `$understand-anything:understand`, pero no llegó a ejecutarse: el modelo `gpt-6.1-sol` fue rechazado por incompatibilidad con la autenticación mediante cuenta ChatGPT; Codex cambió a `gpt-6-luna medium` y después informó que la cuota mensual Free estaba agotada (0 % restante), con restablecimiento el 2026-12-27 a las 09:56. Se clasifica como pendiente por limitación de cuota, sin evidencia de fallo de la Skill. No se atribuye al plugin la configuración MCP integrada de Codex.

## 6. Evidencia de Antigravity CLI

La prueba se realizó en Windows con Antigravity CLI 1.5.32, desde la raíz del repositorio.

1. El catálogo inicial no mostraba las Skills del proyecto. La inspección de logs identificó que .agents/skills.json tenía BOM UTF-8 y no podía analizarse como JSON.
2. Se reescribió .agents/skills.json en UTF-8 sin BOM y se declaró la ruta relativa al repositorio marketplace/plugins/understand-anything/skills, sin include_only.
3. Tras reiniciar Antigravity, el catálogo mostró las 10 Skills de Understand Anything (10/10), bajo la ubicación Workspace del repositorio.
4. Antigravity resolvió los nombres cortos a referencias de origen con el patrón source:..:marketplace:plugins:understand-anything:skills:<skill>.
5. Se invocó repository-guide; Antigravity confirmó que la guía seguía activa como contexto de trabajo.
6. Se invocaron understand-chat, understand-explain, understand-diff y understand-dashboard. Las cuatro ejecutaron su comprobación inicial y detectaron que no existe un grafo local en .ua/knowledge-graph.json ni en .understand-anything/knowledge-graph.json; por diseño, solicitaron ejecutar /understand antes de continuar.
7. No se ejecutó /understand, no se generó ni modificó ningún grafo y no se inició el Dashboard. Las otras cinco Skills se descubrieron, pero no se invocaron individualmente. La prueba cubre Antigravity CLI; no acredita instalación o ejecución en App ni IDE.

Conclusión: descubrimiento de las 10 Skills e invocación de cinco comprobados. La ejecución funcional de las cuatro Skills que requieren un grafo local queda pendiente hasta disponer de uno existente; no se considera un fallo de descubrimiento ni de instalación.

## 7. Evidencia documental y fuentes oficiales

Fuentes oficiales consultadas el **2026-12-16**. Los enlaces sustentan compatibilidad documental; no sustituyen pruebas funcionales de instalación o ejecución.

### OpenAI

- [Construir Skills para ChatGPT y Codex](https://developers.openai.com/codex/skills): formato, descubrimiento y ubicaciones de Skills, incluida `~/.agents/skills/`.
- [Plugins de ChatGPT y Codex](https://developers.openai.com/codex/plugins): superficies compatibles, instalación y límites por cliente.
- [Empaquetar plugins](https://developers.openai.com/plugins/build/plugins): Agent Plugins, manifiestos, marketplaces locales y distribución.
- [Skills en plugins](https://developers.openai.com/plugins/concepts/skills): contrato entre Skills y servidores MCP.
- [Plugins en ChatGPT](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt): disponibilidad en Chat, Work y Codex.

### Google

- [Agent Skills de Gemini CLI](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/using-agent-skills.md): ubicaciones globales y de workspace.
- [Skills de Antigravity](https://antigravity.google/docs/skills/): rutas globales y compatibilidad entre superficies.
- [Descubrimiento de personalizaciones de Antigravity](https://antigravity.google/docs/customization-discovery/): rutas de Skills, agentes y plugins para App y CLI.

### xAI — Grok Build

- [Plugins para Agents Window](https://docs.grok.com/build/agents-window/reference/plugins): manifiestos Agent Plugins y `.cursor-plugin/plugin.json`.
- [Skills de Agents Window](https://docs.grok.com/build/agents-window/skills): rutas de proyecto y globales.
- [Skills, plugins y marketplaces de Terminal UI](https://docs.grok.com/build/features/skills-plugins-marketplaces): rutas, configuración y descubrimiento del TUI.

### Anthropic — Claude Code

- [Descripción general de plugins](https://code.claude.com/docs/en/plugins/overview): manifiesto, componentes, marketplaces y superficies.
- [Skills de Claude Code](https://code.claude.com/docs/en/skills): formato, descubrimiento y capacidades específicas del host.

### Microsoft — GitHub Copilot

- [Buscar e instalar plugins en Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/plugins-finding-installing): marketplaces e instalación.
- [Referencia de plugins de Copilot CLI](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-plugin-reference): comandos, manifiestos y ubicaciones.
- [Plugins para GitHub Copilot](https://docs.github.com/en/copilot/concepts/customizations/plugins): compatibilidad y gestión.
- [Plugins de agentes en VS Code](https://code.visualstudio.com/docs/agent-customization/agent-plugins): instalación desde marketplace o repositorio y formatos compatibles.

### Cognition — Devin

- [Devin CLI](https://docs.devin.ai/cli): superficies local y cloud.
- [Plugins de Devin CLI](https://docs.devin.ai/cli/extensibility/plugins/overview): formatos, instalación, subagentes y límites de hooks en cloud.
- [Skills de Devin CLI](https://docs.devin.ai/cli/extensibility/skills/overview): formato y ubicaciones globales y de proyecto.

Las plataformas clasificadas como pendientes en la matriz todavía requieren fuentes oficiales específicas y pruebas de instalación. No se extrapola compatibilidad desde el estándar Agent Skills a funciones que dependen de cada host.

## 8. Alcance de los instaladores

La coherencia entre los identificadores de install.sh e install.ps1 se comprueba mediante la prueba de consistencia de la tabla de plataformas. Esa prueba estática verifica que ambos instaladores declaren los mismos destinos; no sustituye pruebas reales de instalación, actualización y desinstalación en cada host.

La matriz debe distinguir:

- soporte declarado por un instalador;
- formato de manifiesto reconocido por la documentación del host;
- instalación efectivamente realizada;
- Skills descubiertas y habilitadas;
- invocación funcional de las Skills;
- capacidades adicionales, como hooks, subagentes y MCP.

## 9. Próximas validaciones

Para cambiar un estado pendiente:

1. Registrar producto, versión, sistema operativo y modalidad (CLI, IDE, desktop o cloud).
2. Registrar el comando o procedimiento exacto.
3. Comprobar instalación, actualización y desinstalación cuando corresponda.
4. Verificar las Skills descubiertas y habilitadas.
5. Invocar al menos una Skill sin cambios destructivos y comprobar su resultado.
6. Documentar limitaciones de hooks, subagentes, MCP y acceso a archivos.
7. Adjuntar salida reproducible o referencia oficial exacta.

No marques una plataforma como validada basándote únicamente en que el instalador contiene su identificador.

## 10. Evidencia de generación del grafo mediante GitHub Actions

La generación del grafo no depende exclusivamente de una ejecución local de `/understand`. El repositorio contiene el workflow [Understand Anything Graph](https://github.com/EQ-LABS-TECH/understand-anything/blob/main/.github/workflows/ua-graph-generation.yml), que se ejecuta ante `push` a `main` y permite ejecución manual mediante `workflow_dispatch` con `source_ref`.

El workflow comprobado realiza lo siguiente:

1. Hace checkout de la revisión fuente exacta del evento (o de `source_ref` en ejecución manual) y resuelve `git rev-parse HEAD`.
2. Compara el SHA analizado con el HEAD remoto de la rama solicitada y rechaza una ejecución obsoleta.
3. Obtiene el analizador desde `EQ-LABS-TECH/understand-anything`, usando `vars.UA_ANALYZER_REF` o `main` por defecto; instala dependencias y construye Understand Anything Core.
4. Ejecuta `scripts/generation/generate-graph.mjs` con `--commit` y `--ref`, generando `knowledge-graph.json` en `.ua/` o en `.understand-anything/` si existe el directorio heredado.
5. Publica generaciones inmutables, `latest.json` y `diff-overlay.json` en la rama de almacenamiento `ua-graphs` (configurable mediante `vars.UA_GRAPH_STORAGE_BRANCH`, por defecto `ua-graphs`). No escribe el grafo generado en la rama fuente.
6. Vuelve a comprobar que la rama fuente no avanzó antes de publicar el puntero y el historial.

### Ejecución CI observada

- Workflow run: [Understand Anything Graph #14](https://github.com/EQ-LABS-TECH/understand-anything/actions/runs/49606189794).
- Evento / rama: `push` / `main`.
- Estado: `completed / success`; todos los pasos del job `generate-and-publish` finalizaron correctamente.
- Commit fuente analizado: `2ac0e3ea9ff14e963f0d5da422a22a99b141b3d3`.
- Generación: `2026-12-15T17-45-13-858Z-55bcd9e70a38`.
- Manifiesto: [manifest.json](https://github.com/EQ-LABS-TECH/understand-anything/blob/ua-graphs/generations/2026-12-15T17-45-13-858Z-55bcd9e70a38/manifest.json); modo `full`, estado `success`, 1.588 nodos y 1.882 relaciones.
- Grafo generado: [knowledge-graph.json](https://github.com/EQ-LABS-TECH/understand-anything/blob/ua-graphs/generations/2026-12-15T17-45-13-858Z-55bcd9e70a38/knowledge-graph.json). Su `project.gitCommitHash` coincide con el commit fuente anterior.
- Puntero vigente al terminar esa ejecución: [latest.json](https://github.com/EQ-LABS-TECH/understand-anything/blob/ua-graphs/latest.json), con `commitSha` igual a `2ac0e3ea9ff14e963f0d5da422a22a99b141b3d3`.

### Auditoría estructural realizada con Gemini CLI

Se auditó en modo de solo lectura la generación CI indicada arriba, sin ejecutar el generador ni modificar los artefactos:

- Nodos: 1.588.
- Relaciones: 1.882.
- Nodos de tipo archivo sin relaciones: 16.
- Relaciones inválidas: ninguna detectada.
- Referencias a nodos inexistentes: ninguna detectada.
- Identificadores de nodo duplicados: ninguno detectado.

El resultado acredita consistencia estructural en las comprobaciones realizadas; no demuestra por sí solo la exactitud semántica de todas las relaciones ni de las explicaciones generadas por una IA.

### Regla para auditar vigencia y procedencia

No se debe comparar un grafo únicamente contra el HEAD del checkout local ni concluir que está obsoleto porque su commit no exista en el almacén Git local. La verificación debe identificar primero qué artefacto se está leyendo y contrastar su `project.gitCommitHash` con el commit registrado en el manifiesto de su generación y con el `commitSha` de `ua-graphs/latest.json`. Después debe comprobarse si la generación corresponde a la rama fuente esperada y si el workflow terminó correctamente.

Deben distinguirse, como mínimo:

- Grafo local: `.ua/knowledge-graph.json` o la ruta heredada `.understand-anything/knowledge-graph.json`.
- Grafo empaquetado en Dashboard: `marketplace/plugins/understand-anything/packages/dashboard/public/knowledge-graph.json`; es una copia estática incluida en el paquete y no debe asumirse que se actualiza automáticamente con el workflow.
- Grafo CI: `generations/<generationId>/knowledge-graph.json` en la rama `ua-graphs`, identificado por su manifiesto y por `latest.json`.

En la inspección de esta rama, el grafo empaquetado en Dashboard registró `project.gitCommitHash=58cfb20ac8f3f98cd7dede428d147dbe9cdc94b2`, mientras que la generación CI observada registró `2ac0e3ea9ff14e963f0d5da422a22a99b141b3d3`. Son artefactos distintos; la diferencia debe investigarse como sincronización/actualización de la copia empaquetada, no atribuirse automáticamente a un fallo del workflow CI. El error local `fatal: bad object` solo indica que el checkout local no contiene ese objeto.

### Próxima validación del grafo

1. Auditar en modo de solo lectura el grafo empaquetado y la generación CI vigente, incluyendo recuentos, tipos de nodos, tipos de relaciones, capas, referencias y consistencia estructural.
2. Comparar los metadatos del grafo con su manifiesto y `latest.json`.
3. Determinar si el grafo empaquetado debe sincronizarse desde la generación CI y localizar el mecanismo responsable de esa sincronización.
4. No ejecutar `/understand` ni regenerar el grafo local como parte de esta auditoría.
