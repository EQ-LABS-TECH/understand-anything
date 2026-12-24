---
id: UA-VAL-003
title: Registro de compatibilidad de plataformas de IA
version: 1.3.10
status: in-progress
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-18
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
| Google | Gemini CLI | Gemini CLI 0.74.0 instalado en Windows y autenticado mediante Gemini API key. `/skills list` confirmó el descubrimiento de las 10 Skills del plugin. Se activaron `repository-guide`, `understand-chat` y `understand-explain`; `repository-guide` se ejecutó funcionalmente y produjo la explicación solicitada de la arquitectura, workspaces y validación. `understand-chat` localizó y leyó el grafo empaquetado, ejecutó `git rev-parse HEAD` y trató de comparar el hash registrado, pero `git diff` devolvió `fatal: bad object` porque ese objeto no está en el repositorio local. Con `gemini-3.8-flash` la cuota bloqueó la respuesta; al cambiar a `gemini-3.5-flash-lite`, `understand-chat` y `understand-explain` completaron respuestas y consultas de lectura. Además, se auditó en modo de solo lectura la generación CI identificada en la sección 10: 1.588 nodos y 1.882 relaciones; 16 nodos de tipo archivo sin relaciones; sin relaciones inválidas, referencias a nodos inexistentes ni identificadores duplicados. La auditoría estructural no equivale a validar la exactitud semántica de todas las explicaciones. No se ejecutó `/understand` ni se regeneró el grafo. | Parcial: descubrimiento 10/10, ejecución funcional de `repository-guide`, invocación de otras Skills y auditoría estructural del grafo CI comprobados; consulta funcional sobre un grafo local y validación semántica exhaustiva pendientes. |
| Google | Antigravity CLI | Antigravity CLI 1.5.32 en Windows. Se configuró `.agents/skills.json` sin BOM UTF-8 para descubrir directamente `marketplace/plugins/understand-anything/skills`; al retirar `include_only`, el catálogo mostró las 10 Skills del plugin (10/10). Se invocaron mediante sus referencias `source:..:marketplace:plugins:understand-anything:skills:<skill>`. `repository-guide` quedó activa como contexto. `understand-chat`, `understand-explain`, `understand-diff` y `understand-dashboard` ejecutaron su comprobación inicial, pero se detuvieron porque no existe `.ua/knowledge-graph.json` ni el grafo heredado `.understand-anything/knowledge-graph.json`. No se ejecutó `/understand`, no se generó el grafo y no se inició el Dashboard. No se probó Antigravity App ni IDE. | Parcial: descubrimiento 10/10 e invocación de cinco Skills comprobados; ejecución funcional de las Skills dependientes del grafo pendiente. |
| xAI | Grok Build — Agents Window | Reconoce el manifiesto .cursor-plugin/plugin.json y descubre Skills desde .agents/skills/ y .cursor/skills/, incluidas las ubicaciones globales. | Documentado; prueba de instalación pendiente. |
| xAI | Grok Build — Terminal UI | Descubre Skills globales en ~/.agents/skills/ y ~/.grok/skills/, además de Skills del proyecto y de plugins habilitados. | Documentado; prueba de instalación pendiente. |
| xAI | Grok CLI | Grok CLI 1.0.112 instalado en Windows. En el repositorio se descubrieron las 10 Skills y `repository-guide` se ejecutó funcionalmente. `understand-onboard` identificó la ausencia del grafo local `.ua/knowledge-graph.json`; `understand-figma` no pudo continuar por falta de `FIGMA_TOKEN` y referencia Figma. `understand-domain` y `understand-dashboard` quedaron bloqueadas por HTTP 429 (`subscription:free-usage-exhausted`); `understand-explain` no se invocó. | Parcial: descubrimiento 10/10 y `repository-guide` validados; otras pruebas pendientes por grafo, configuración Figma y cuota. |
| DeepSeek | DeepSeek Harness | DeepSeek Harness `@deepseek-ai/dsh@0.3.0-rc.3` ejecutado en Windows mediante `npx`; interfaz web local en `http://127.0.0.1:3080`. Tras seleccionar explícitamente el workspace `C:\Users\Edus\AppData\Local\Temp\understand-anything-poc\source`, el runtime cargó `repository-guide` mediante la herramienta `skill`. El agente informó la ruta canónica `marketplace/plugins/understand-anything/skills/repository-guide/SKILL.md`, accesible en esa máquina mediante `.agents/skills` (junction hacia el directorio canónico), y citó instrucciones concretas sobre manifiestos, validación del plugin y exports browser-safe de Dashboard. La respuesta de arquitectura correspondió al repositorio Understand Anything. La prueba no modificó archivos. El arranque emitió `EBADENGINE`: el paquete requiere Node `^24.22.3 || >=26.13.1`, mientras el entorno observado tenía Node 24.21.0 y npm 11.19.0. También se observaron respuestas HTTP 403 en `/auth-api/v0/users/current`, aunque la consulta de modelos cargó dos modelos y la sesión pudo ejecutar la Skill. La versión probada es release candidate; la junction `.agents/skills` y el workspace son configuración local, no evidencia de instalación portable en otros equipos. | Parcial: interfaz, workspace correcto y ejecución reportada de `repository-guide` comprobados; requisito de Node no satisfecho y autenticación/capacidades adicionales pendientes. |\n| Anthropic | Claude Code | Claude Code 2.1.348 instalado y plugin implementado. La prueba de ejecución funcional quedó bloqueada por el mensaje `Your organization is out of usage credits`; no se atribuye a un fallo del plugin. | Parcial: instalación confirmada; ejecución funcional pendiente por cuota de organización. |
| Microsoft | GitHub Copilot CLI | Marketplace registrado, plugin descubierto e instalación desde understand-anything@understand-anything completada. plugin list --json mostró marketplace understand-anything, versión 2.9.8 y estado habilitado. skill list --json reconoció 10 Skills del plugin. | Parcial: instalación y descubrimiento validados; invocación funcional pendiente por cuota mensual agotada. |
| Microsoft | Visual Studio Code con GitHub Copilot | VS Code 1.151.0 y Copilot Chat integrado 0.79.0. Se abrió el modo Agent, pero la prueba de la Skill quedó bloqueada por créditos mensuales agotados (restablecimiento indicado: 2026-12-31 19:00). El intento de instalar `GitHub.copilot` por separado no se completó por conflicto de versión con Copilot Chat integrado; no se repitió la instalación. | Parcial: entorno disponible; ejecución funcional pendiente por créditos. |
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


## 11. Evidencia de Grok CLI

La prueba se realizó en Windows con Grok CLI 1.0.112, desde el repositorio Understand Anything.

1. Grok reconoció las 10 Skills disponibles en el workspace.
2. Se invocó `repository-guide`, que produjo una explicación funcional de la arquitectura y estructura del repositorio.
3. Se invocó `understand-onboard`; la Skill identificó que no existía el grafo local `.ua/knowledge-graph.json` y no lo generó.
4. `understand-figma` detectó que no estaban configurados `FIGMA_TOKEN` ni una referencia Figma; no pudo completar esa capacidad.
5. `understand-domain` y `understand-dashboard` quedaron bloqueadas por HTTP 429 con `subscription:free-usage-exhausted`.
6. `understand-explain` no se invocó.

Conclusión: descubrimiento 10/10 y ejecución funcional de `repository-guide` comprobados. Las demás pruebas se clasifican como pendientes por prerrequisitos de datos/configuración o cuota; no se interpreta el bloqueo de cuota como incompatibilidad del plugin.

## 12. Evidencia de DeepSeek Harness

La prueba se realizó en Windows con `@deepseek-ai/dsh@0.3.0-rc.3`, iniciando la interfaz mediante:

```powershell
npx --yes @deepseek-ai/dsh@0.3.0-rc.3 web --no-open
```

El servidor local expuso la interfaz en `http://127.0.0.1:3080`. Inicialmente se seleccionó un workspace ajeno al repositorio objetivo; esa primera respuesta no se aceptó como evidencia de Understand Anything. Después se seleccionó explícitamente la raíz correcta:

`C:\Users\Edus\AppData\Local\Temp\understand-anything-poc\source`

Con el workspace corregido:

1. El usuario invocó `repository-guide` y Harness informó que la Skill se cargó mediante su herramienta `skill`.
2. Harness identificó la ruta canónica `marketplace/plugins/understand-anything/skills/repository-guide/SKILL.md`.
3. Identificó la ruta de acceso local `.agents/skills/repository-guide/SKILL.md`, que resuelve mediante junction al archivo canónico. Esta junction es configuración local y no debe confundirse con un archivo versionado o una instalación portable.
4. La respuesta posterior identificó correctamente la arquitectura de Understand Anything, el plugin distribuible, los dos workspaces pnpm independientes y los comandos de validación de raíz y plugin.
5. Al solicitar evidencia adicional, Harness informó tres instrucciones concretas de `SKILL.md`: no intercambiar manifiestos; ejecutar la validación del workspace del plugin cuando corresponda; y limitar Dashboard a los subpath exports browser-safe de Core.
6. No se reportaron modificaciones de archivos.

Incidencias y límites observados durante el arranque:

- El paquete requiere Node `^24.22.3 || >=26.13.1`; el entorno observado tenía Node `24.21.0` y npm `11.19.0`, por lo que npm emitió `EBADENGINE`. La prueba funcional se completó pese a esa advertencia, pero el entorno no cumple el requisito declarado.
- El endpoint `/auth-api/v0/users/current` respondió HTTP 403 (`errorCode: network`) en dos intentos. La consulta `https://api.deepseek.com/models` cargó dos modelos. La respuesta funcional de la Skill se obtuvo pese a esos mensajes; no se considera validada la autenticación de cuenta ni el resto de capacidades del proveedor.
- La versión `0.3.0-rc.3` es una release candidate; no se afirma compatibilidad con una versión estable.
- La interfaz web local requiere que el proceso Harness permanezca activo. La selección explícita del workspace es necesaria para evitar ejecutar tareas contra otro repositorio.

Conclusión: prueba funcional reportada de `repository-guide` en DeepSeek Harness, con workspace correcto y lectura de la Skill canónica. La prueba no acredita las demás Skills, MCP, hooks, agentes adicionales ni operación estable con una versión final del paquete.

## 13. Estado consolidado de los siete entornos implementados

La siguiente tabla resume el alcance efectivamente probado, sin equiparar instalación o descubrimiento con ejecución funcional:

| Entorno | Evidencia confirmada | Pendiente / limitación |
| --- | --- | --- |
| Gemini CLI | Descubrimiento 10/10 y ejecución funcional de `repository-guide`; otras consultas y auditoría de grafo documentadas. | Pruebas completas sobre grafo local y validación semántica exhaustiva. |
| Antigravity CLI | Descubrimiento 10/10 e invocación de cinco Skills. | Cuatro Skills dependientes del grafo se detuvieron por ausencia del grafo local; no se generó. |
| Codex CLI | Marketplace, instalación y descubrimiento 10/10. | Ejecución funcional bloqueada por cuota Free agotada. |
| Grok CLI | Descubrimiento 10/10 y ejecución funcional de `repository-guide`. | Otras Skills limitadas por cuota, grafo local o configuración Figma. |
| GitHub Copilot CLI / VS Code | Copilot CLI instalado, 10 Skills reconocidas; VS Code/Copilot Chat disponible. | Invocación funcional bloqueada por créditos agotados; la prueba VS Code tampoco se completó. |
| Claude Code | Instalación confirmada. | Ejecución funcional bloqueada por créditos de organización. |
| DeepSeek Harness | Interfaz local, workspace correcto y ejecución reportada de `repository-guide`. | Node fuera del rango requerido, respuestas 403 de cuenta y capacidades adicionales sin probar. |

El estado consolidado no significa que todas las plataformas estén funcionalmente validadas en todas sus capacidades. Las pruebas bloqueadas por cuotas deben reanudarse cuando vuelva a existir disponibilidad; no se deben repetir antes de ese momento. Las limitaciones de grafo o configuración deben resolverse como prerrequisitos separados, sin regenerar artefactos ni modificar archivos durante una prueba de solo lectura.


## 14. Plan de evaluación comparativa de grafos generados por plataformas de IA

### 14.1. Objetivo y alcance

Evaluar de forma reproducible la capacidad de cada host de IA para generar un grafo de conocimiento de Understand Anything a partir del mismo estado del repositorio, y comparar cada resultado con una generación de referencia producida por GitHub Actions (CI).

La evaluación cubre dos capacidades independientes:

- **Generación:** el host puede invocar la Skill `understand`, ejecutar el analizador y producir un grafo válido a partir del código fuente.
- **Consumo:** el host puede leer, interpretar y utilizar un grafo existente mediante las Skills dependientes del grafo, como `understand-chat`, `understand-explain`, `understand-diff` y `understand-dashboard`.

Una plataforma puede superar una capacidad y no la otra. La instalación o el descubrimiento de Skills no constituye evidencia de generación ni de consumo funcional.

### 14.2. Principios de validez

1. **Mismo código fuente:** todas las ejecuciones deben analizar exactamente el mismo commit SHA.
2. **Mismo contrato:** se deben fijar la versión del plugin, del analizador/Core, el esquema del grafo y las opciones de generación.
3. **Aislamiento:** cada host debe trabajar en un checkout o workspace independiente. Ninguna ejecución puede sobrescribir el grafo de otra plataforma ni el baseline CI.
4. **Referencia inmutable:** el artefacto CI utilizado como baseline se identifica por generación, commit fuente, manifiesto y checksum; no se sustituye durante la campaña.
5. **Trazabilidad:** cada resultado debe incluir host, versión, modelo cuando esté disponible, sistema operativo, runtime, versión de Understand Anything, commit fuente, comando invocado y resultado.
6. **No atribución indebida:** cuotas agotadas, falta de credenciales, límites del plan, incompatibilidades del runtime o fallos del host se registran como bloqueos del entorno, no como defectos del generador.
7. **Comparación semántica:** no se exige igualdad byte a byte ni igualdad de identificadores internos si el contrato no garantiza su determinismo. Se comparan identidades semánticas normalizadas y contenido relevante.

### 14.3. Baseline CI

El baseline debe generarse mediante el workflow [Understand Anything Graph](https://github.com/EQ-LABS-TECH/understand-anything/blob/main/.github/workflows/ua-graph-generation.yml), usando el mismo commit SHA que analizarán las plataformas.

Antes de iniciar la campaña se debe registrar:

- Commit SHA fuente y rama.
- Identificador y URL de la ejecución CI.
- Identificador de generación y fecha.
- Versión/ref del analizador y configuración efectiva.
- Ruta del artefacto en `ua-graphs`.
- SHA256 del archivo `knowledge-graph.json` y del manifiesto.
- Recuentos de nodos y relaciones informados por el manifiesto y comprobados sobre el artefacto.

No se utilizará automáticamente la generación histórica de la sección 10 como baseline de una campaña nueva. La generación histórica sirve como evidencia estructural; el baseline comparativo debe corresponder al commit exacto de la campaña. Si no existe una generación CI para ese commit, debe ejecutarse primero el workflow correspondiente y verificar que finalice correctamente.

### 14.4. Plataformas candidatas

La campaña considerará los hosts que tienen evidencia de instalación, descubrimiento o documentación en las secciones anteriores:

- Gemini CLI.
- Antigravity CLI.
- Grok CLI.
- DeepSeek Harness.
- Codex CLI.
- GitHub Copilot CLI.
- Visual Studio Code con GitHub Copilot.
- Claude Code.

La inclusión en esta lista no implica que la generación sea actualmente ejecutable. Antes de asignar una ejecución se comprobarán cuota, autenticación, versión, runtime, workspace y disponibilidad de la Skill `understand`. Los hosts bloqueados conservarán estado pendiente o bloqueado, con la causa observada.

### 14.5. Protocolo por plataforma

1. Preparar un workspace aislado desde el commit SHA de campaña. Verificar `git rev-parse HEAD` y que no existan modificaciones locales.
2. Instalar o seleccionar la misma versión de Understand Anything y del analizador utilizada para el baseline. Registrar las diferencias inevitables del runtime del host.
3. Comprobar que el host descubre la Skill `understand` y que puede invocarla.
4. Ejecutar la generación solicitada por la Skill sin cambiar el código fuente ni las opciones acordadas.
5. Capturar el grafo resultante en un directorio de evidencias separado, sin reemplazar el baseline CI ni compartir un archivo de salida mutable entre hosts.
6. Validar JSON, esquema, metadatos, referencias y consistencia estructural.
7. Calcular checksum y métricas; conservar salida, errores y logs pertinentes, eliminando secretos y datos sensibles.
8. Repetir la generación al menos una segunda vez cuando la cuota y el entorno lo permitan, para evaluar determinismo. Una sola ejecución no permite concluir estabilidad entre ejecuciones.
9. Ejecutar por separado las pruebas de consumo sobre una copia del grafo de referencia y, cuando corresponda, sobre el grafo generado por el propio host.

Si la Skill no puede iniciarse por cuota, autenticación, runtime o configuración, no se debe sustituir silenciosamente por una ejecución manual del generador. La ejecución alternativa debe registrarse como un método distinto y no como generación realizada por la IA.

### 14.6. Validaciones y métricas

La comparación debe incluir, como mínimo, las siguientes dimensiones:

| Dimensión | Comprobación |
| --- | --- |
| Validez | JSON parseable y esquema compatible con la versión fijada. |
| Integridad | Identificadores únicos, referencias a nodos existentes y relaciones válidas. |
| Cobertura | Archivos, nodos por tipo/capa y relaciones por tipo. |
| Precisión | Elementos generados por la IA que también existen en CI. |
| Exhaustividad | Elementos del CI recuperados por la IA. |
| Atributos | Coincidencia de propiedades semánticas relevantes de nodos y relaciones. |
| Topología | Coincidencia de extremos y tipos de relación. |
| Determinismo | Variación de contenido y métricas entre ejecuciones repetidas. |
| Consumo | Capacidad de las Skills para consultar y explicar el grafo sin errores ni referencias inventadas. |

Para nodos y relaciones se calcularán por separado:

- **Precisión:** elementos coincidentes divididos entre elementos generados por la IA.
- **Exhaustividad (recall):** elementos coincidentes divididos entre elementos del baseline CI.
- **F1:** media armónica de precisión y exhaustividad.
- **Diferencia de cardinalidad:** cantidad de elementos de IA menos cantidad de elementos CI, desglosada por tipo.

La coincidencia debe basarse en una clave semántica construida con los campos que el esquema vigente defina como identidad estable. Para relaciones se comparará, como mínimo, la identidad semántica del origen, el tipo de relación y el destino. No se asumirá que el ID interno del nodo es comparable entre generadores. La estrategia exacta de normalización debe documentarse junto con la versión del esquema; no se eliminarán atributos del cálculo sin justificarlo.

Las diferencias se clasificarán como:

- **Omisión:** elemento del baseline ausente en el grafo de IA.
- **Adición:** elemento presente en IA y ausente en el baseline.
- **Divergencia:** identidad coincidente con atributos o relaciones distintos.
- **Variación legítima:** diferencia explicada y aceptada por el contrato, la configuración o el comportamiento documentado del analizador.
- **Defecto estructural:** JSON, esquema, referencias o invariantes inválidos.

Los recuentos globales son indicadores auxiliares: no sustituyen la comparación por identidad, tipo, atributos y topología.

### 14.7. Criterios de resultado

Cada plataforma tendrá resultados independientes para generación y consumo:

- **Aprobado:** ejecución completada, artefacto válido y umbrales de calidad previamente acordados satisfechos.
- **Aprobado con diferencias:** artefacto válido, con divergencias explicadas y aceptadas, sin defectos críticos.
- **Fallido:** ejecución atribuible al producto que produce un artefacto inválido o incumple un criterio obligatorio.
- **Bloqueado:** no se pudo ejecutar por cuota, autenticación, disponibilidad del host, runtime o configuración externa.
- **No evaluado:** prueba no iniciada o evidencia insuficiente.

Los umbrales numéricos de aceptación no se fijan en este plan: deben acordarse antes de ejecutar la campaña, a partir del contrato del grafo y de una muestra de diferencias revisada. No se debe declarar equivalencia solo porque los recuentos coincidan.

### 14.8. Evidencias y reporte

Por cada ejecución se conservará un registro con:

- Identificador de campaña y host.
- Versiones de host, modelo, plugin, analizador, runtime y esquema.
- Commit SHA fuente y referencia CI utilizada.
- Comando o invocación exacta y configuración no secreta.
- Estado de ejecución y logs relevantes.
- Checksum del grafo generado.
- Recuentos por tipo y resultados de validación estructural.
- Métricas de nodos, relaciones y atributos.
- Diferencias clasificadas y justificación de las variaciones legítimas.
- Resultado de repetición/determinismo y de consumo, si se ejecutaron.

Los grafos generados por cada IA deben conservarse como artefactos de evidencia separados del grafo de CI y del grafo empaquetado en Dashboard. No se deben publicar como `latest.json`, reemplazar el baseline ni integrarse en la rama fuente como parte de la evaluación.

### 14.9. Secuencia de ejecución

1. Fijar el commit de campaña y generar/verificar el baseline CI correspondiente.
2. Definir la normalización semántica y los umbrales de aceptación antes de observar los resultados de las plataformas.
3. Preparar workspaces aislados y registrar prerrequisitos de cada host.
4. Ejecutar la generación independiente en cada plataforma habilitada.
5. Validar y comparar los artefactos mediante el mismo comparador y configuración.
6. Repetir las ejecuciones cuando sea posible y medir determinismo.
7. Ejecutar las pruebas de consumo por separado.
8. Consolidar resultados y actualizar la matriz de compatibilidad sin convertir bloqueos externos en fallos del producto.

La primera campaña debe ser observacional: no modificará el código fuente, el baseline CI, el grafo empaquetado ni la configuración de producción. Cualquier corrección identificada durante la campaña se tratará en un cambio independiente.


### 14.10. Comparador semántico inicial

Se incorpora el ejecutable `scripts/compare-knowledge-graphs.mjs` para producir un reporte JSON entre un grafo baseline y un candidato:

```powershell
node scripts/compare-knowledge-graphs.mjs --baseline .\evidence\ci\knowledge-graph.json --candidate .\evidence\gemini\knowledge-graph.json --output .\evidence\reports\gemini-vs-ci.json
```

El comparador:

- Lee ambos archivos sin modificarlos y calcula SHA256 del contenido original.
- Comprueba que la raíz sea un objeto y que existan `project`, `nodes`, `edges`, `layers` y `tour` con tipos básicos correctos.
- Compara nodos por identidad semántica: `type + filePath + qualifiedName`; utiliza `type + filePath + name` y finalmente `type + name` como alternativas explícitas.
- Compara relaciones por identidad semántica de origen, tipo y destino, resolviendo los extremos a partir de la identidad de los nodos.
- Calcula precisión, exhaustividad, F1, omisiones y adiciones para nodos y relaciones.
- Informa diferencias en atributos seleccionados de nodos, identidades duplicadas y referencias colgantes en aristas, capas y recorridos.
- Informa si el commit fuente coincide y si el tipo de grafo es comparable.

El reporte usa el esquema `ua-graph-comparison/v1`. Las métricas son diagnósticas, no una certificación de conformidad: el comparador no reemplaza `validateGraph` de Core. La validación completa de esquema debe ejecutarse con el validador de Core sobre cada artefacto, preservando el original para que la normalización o autocorrección no oculte defectos del generador.

**Limitaciones de esta primera versión:** no compara todavía `direction`, `weight` ni `description` de las relaciones; tampoco calcula diferencias de atributos para capas/recorridos ni aplica umbrales de aceptación. Los nodos sin identidad semántica y las claves duplicadas se reportan, por lo que sus métricas deben interpretarse con cautela. La identidad fallback `type + name` puede colisionar entre elementos homónimos; la revisión de duplicados es obligatoria.

Pruebas automatizadas del comparador: `infrastructure/qa/graph-comparison.test.mjs`. La ejecución local de las pruebas y de Markdownlint queda pendiente de sincronizar esta rama y validar en Windows. No se declara aún el comparador como aprobado.



### 14.11. Estado de la campaña comparativa (2026-12-18)

**Estado: suspendida temporalmente por límites de cuota.** Esta situación es un bloqueo externo de ejecución, no una conclusión de compatibilidad ni una evaluación aprobada o fallida.

#### Baseline CI fijado

La campaña utiliza como referencia inmutable la generación del workflow **Understand Anything Graph**:

| Campo | Valor |
| --- | --- |
| Ejecución CI | [Run #16 — 50223574059](https://github.com/EQ-LABS-TECH/understand-anything/actions/runs/50223574059) |
| Commit fuente | `4360e6ec2f6ddabd284f8f59344f2c5d613490c2` |
| Generación | `2026-12-18T04-18-18-744Z-501c4720a6c2` |
| Rama de publicación | `ua-graphs` |
| Artefacto | `generations/2026-12-18T04-18-18-744Z-501c4720a6c2/knowledge-graph.json` |
| SHA del manifiesto | `8ae1c149a4546e53ebf2b2cabf10f2d56b058cb2` |
| SHA256 del grafo | `501c4720a6c2c423da901388cf79b8a7b83ecc68ee684edda6cdd1c987a6afe6` |
| Cardinalidad | 1.610 nodos y 1.901 relaciones |

Artefactos: [manifiesto](https://github.com/EQ-LABS-TECH/understand-anything/blob/ua-graphs/generations/2026-12-18T04-18-18-744Z-501c4720a6c2/manifest.json) y [grafo](https://github.com/EQ-LABS-TECH/understand-anything/blob/ua-graphs/generations/2026-12-18T04-18-18-744Z-501c4720a6c2/knowledge-graph.json). El baseline no se reemplaza por resultados parciales, fixtures ni por el grafo estático de la demo.

#### Resultado de la campaña

Se intentó ejecutar `/understand --full` en los siguientes hosts. **Ninguno produjo un grafo candidato final validado**:

| Host | Evidencia observada | Resultado |
| --- | --- | --- |
| Gemini CLI | La ejecución quedó bloqueada por cuota de la cuenta. | Bloqueado; sin grafo final. |
| Antigravity CLI | Modelo Gemini 4 Hydrogen High; inventario de 1.327 archivos, 579 relaciones de importación y 82 lotes; alcanzó fase 2/7. | Bloqueado por cuota Starter; sin grafo final. |
| Claude Code | Versión 2.1.352; la organización informó que agotó los créditos de Claude Code. | Bloqueado por cuota; sin grafo final. |
| GitHub Copilot CLI | Seleccionó MAI Code 2 Flash e informó que se excedió la cuota mensual. | Bloqueado por cuota; sin grafo final. |
| Codex CLI | Cuenta ChatGPT Free con 0 % de uso mensual; restablecimiento indicado para 2026-12-27 09:56. | Bloqueado por cuota; sin grafo final. |
| Grok Build / Grok CLI | Grok CLI 1.0.112; inventario de 1.327 archivos y 82 lotes; subagentes devolvieron HTTP 429 / `free-usage-exhausted` y se informó 643.672/600.000 tokens en ventana móvil de 24 horas. | Bloqueado por cuota; sin grafo final. |
| DeepSeek Harness | Inventario de 1.257 archivos y 76 lotes; la ejecución devolvió `ACCOUNT_QUOTA`. | Bloqueado por cuota; sin grafo final. |

Los inventarios y lotes solo acreditan avance preparatorio; no son resultados semánticos ni artefactos comparables.

- Evaluaciones de generación completadas: **0**.
- Grafos candidatos finales validados: **ninguno**.
- Defectos del generador demostrados por estos bloqueos: **ninguno**.
- Estado de campaña: **suspendida temporalmente** hasta que los hosts dispongan de cuota.

Las pruebas previas de instalación, descubrimiento y ejecución individual de Skills registradas en este documento conservan sus resultados; no equivalen a completar la generación.

#### Validación independiente y limpieza

El comparador descrito en 14.10 puede validarse independientemente de la disponibilidad de cuotas, utilizando fixtures identificados expresamente como tales. Esa validación acredita el mecanismo de comparación, no el rendimiento de un proveedor. Las pruebas automatizadas y Markdownlint aún deben ejecutarse en el entorno local sincronizado; el comparador no se declara aprobado hasta registrar esos resultados.

Los artefactos parciales de Grok se limpiaron en `.ua/intermediate/` y `.ua/tmp/`, conservando `.ua/.understandignore` y `.ua/config.json`. La limpieza de DeepSeek permanece **pendiente de inspección y ejecución local**. Si se realiza, debe limitarse a sus temporales atribuibles en esas dos rutas y preservar `.agents/`, `.dsh-temp/`, `.ua/.understandignore` y `.ua/config.json`. No se eliminará el directorio `.ua/` completo.

#### Condiciones para reanudar

1. Confirmar cuota, autenticación y acceso al modelo antes de iniciar.
2. Preparar un workspace aislado en el commit fuente fijado y comprobar su SHA.
3. Registrar versiones de host, modelo, plugin y runtime.
4. Ejecutar `/understand --full` y conservar evidencia de las siete fases.
5. Aceptar un candidato solo si existe un grafo final que supera la validación de Core.
6. Comparar el candidato con el baseline inmutable mediante el comparador común.

No se repetirán ejecuciones bloqueadas mientras persista la misma condición de cuota. La reanudación no requiere cambiar el baseline ni los criterios definidos en esta sección.
