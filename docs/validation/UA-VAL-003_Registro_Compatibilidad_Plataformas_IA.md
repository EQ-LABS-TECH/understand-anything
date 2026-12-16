---
id: UA-VAL-003
title: Registro de compatibilidad de plataformas de IA
version: 1.0.0
status: in-progress
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Registro de compatibilidad de plataformas de IA

## 1. Propósito

Conservar los resultados de la primera pasada de compatibilidad de Understand Anything con hosts de IA. Distingue compatibilidad documental, instalación comprobada y ejecución funcional. La presencia de un manifiesto o destino en un instalador no demuestra por sí sola que una plataforma funcione correctamente.

## 2. Criterios de estado

- **Validado en CLI:** se ejecutó la instalación o el flujo indicado y se observó el resultado.
- **Documentado:** la documentación oficial del host describe el formato o la ubicación utilizada; todavía no hay prueba funcional de instalación.
- **Parcial:** existe evidencia de instalación o descubrimiento, pero falta comprobar la invocación o alguna capacidad.
- **Pendiente:** todavía no se completó la verificación específica de esa plataforma.
- **Limitación conocida:** hay una diferencia de capacidad que debe quedar explícita en la documentación.

## 3. Matriz de compatibilidad

| Proveedor | Plataforma / entorno | Resultado de la primera pasada | Estado |
| --- | --- | --- | --- |
| OpenAI | ChatGPT Desktop / Work | El paquete Agent Plugins y las Skills portables son coherentes. La documentación distingue las capacidades que el formato de ChatGPT no recibe, como hooks y subagentes específicos de otros hosts. | Documentado; instalación funcional pendiente. |
| OpenAI | Codex CLI | El destino global ~/.agents/skills/ está declarado para instalar las Skills. | Pendiente de prueba específica. |
| Google | Gemini CLI | La ruta global ~/.agents/skills/ está admitida oficialmente. | Documentado; prueba de instalación pendiente. |
| Google | Antigravity App, CLI e IDE | ~/.gemini/config/skills/ es una ruta global válida para las superficies indicadas por la documentación oficial. | Documentado; prueba de instalación pendiente. |
| xAI | Grok Build — Agents Window | El manifiesto .cursor-plugin/plugin.json es reconocido. La integración de escritorio se mantiene separada de la instalación de Skills del TUI. | Documentado; prueba de instalación pendiente. |
| xAI | Grok Build — Terminal UI | El TUI admite Skills en ~/.agents/skills/. | Documentado; prueba de instalación pendiente. |
| Anthropic | Claude Code | La instalación y validación CLI fueron confirmadas por la persona responsable del proyecto, sin advertencias. | Validado en CLI. |
| Microsoft | GitHub Copilot CLI | Marketplace registrado, plugin descubierto e instalación desde understand-anything@understand-anything completada. plugin list --json mostró marketplace understand-anything, versión 2.9.8 y estado habilitado. skill list --json reconoció 10 Skills del plugin. | Parcial: instalación y descubrimiento validados; invocación funcional pendiente por cuota mensual agotada. |
| Microsoft | Visual Studio Code con GitHub Copilot | Los formatos y ubicaciones de manifiestos documentados son compatibles con el mecanismo de instalación desde origen. | Documentado; instalación funcional pendiente. |
| Devin | Plugin nativo y Skills portables | El plugin es válido. Los subagentes están disponibles en sesiones locales CLI/Desktop; no deben asumirse disponibles en sesiones cloud. La instalación portable de Skills es una modalidad separada. | Documentado; prueba de instalación y capacidades pendiente. |
| Otros | Cursor | El manifiesto/destino correspondiente está declarado. | Pendiente de verificación específica. |
| Otros | OpenCode | Destino declarado por el instalador. | Pendiente de verificación específica. |
| Otros | OpenClaw | Destino declarado por el instalador. | Pendiente de verificación específica. |
| Otros | Pi | Destino declarado por el instalador. | Pendiente de verificación específica. |
| Otros | Vibe | Destino declarado por el instalador. | Pendiente de verificación específica. |
| Otros | Hermes | Destino declarado por el instalador. | Pendiente de verificación específica. |
| Otros | Cline | Destino declarado por el instalador. | Pendiente de verificación específica. |
| Otros | KIMI | Destino declarado por el instalador; admite la configuración específica KIMI_CODE_HOME. | Pendiente de verificación específica. |
| Otros | Trae — edición internacional | Destino trae declarado por los instaladores. | Pendiente de verificación específica. |
| Otros | Trae CN — edición China | Destino trae-cn declarado por los instaladores. Es una variante de instalación del producto Trae, no un proveedor distinto. | Pendiente de verificación específica. |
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

La prueba corresponde a la rama feat/diff-explorer-filters. No implica que el marketplace de main ya contenga esos cambios.

## 5. Evidencia documental de la primera pasada

Las referencias consultadas durante la primera pasada se identificaron por proveedor:

- OpenAI Developers: Agent Plugins, Skills portables, ChatGPT Work y Codex.
- GitHub Docs: Gemini CLI, Copilot CLI y Visual Studio Code con Copilot.
- Google Antigravity Docs: rutas globales para App, CLI e IDE.
- SpaceXSI Docs: Grok Build, Agents Window y TUI.
- Devin Docs: instalación del plugin y disponibilidad de subagentes en sesiones locales.

Los nombres de estas fuentes se conservan como referencias de la revisión inicial. Antes de convertir una compatibilidad documental en evidencia normativa permanente, añade el enlace oficial exacto y la fecha de consulta.

## 6. Alcance de los instaladores

La coherencia entre los identificadores de install.sh e install.ps1 se comprueba mediante la prueba de consistencia de la tabla de plataformas. Esa prueba estática verifica que ambos instaladores declaren los mismos destinos; no sustituye pruebas reales de instalación, actualización y desinstalación en cada host.

La matriz debe distinguir:

- soporte declarado por un instalador;
- formato de manifiesto reconocido por la documentación del host;
- instalación efectivamente realizada;
- Skills descubiertas y habilitadas;
- invocación funcional de las Skills;
- capacidades adicionales, como hooks, subagentes y MCP.

## 7. Próximas validaciones

Para cambiar un estado pendiente:

1. Registrar producto, versión, sistema operativo y modalidad (CLI, IDE, desktop o cloud).
2. Registrar el comando o procedimiento exacto.
3. Comprobar instalación, actualización y desinstalación cuando corresponda.
4. Verificar las Skills descubiertas y habilitadas.
5. Invocar al menos una Skill sin cambios destructivos y comprobar su resultado.
6. Documentar limitaciones de hooks, subagentes, MCP y acceso a archivos.
7. Adjuntar salida reproducible o referencia oficial exacta.

No marques una plataforma como validada basándote únicamente en que el instalador contiene su identificador.
