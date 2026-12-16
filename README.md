# Understand Anything

**Understand Anything** analiza repositorios de código, bases de conocimiento y documentación para generar un grafo interactivo que permite explorar componentes, relaciones, arquitectura y conceptos.

El proyecto combina análisis estático con modelos de lenguaje. Se distribuye como plugin portable y ofrece integraciones con distintas plataformas de desarrollo asistido por IA.

- [Demo interactiva](https://eq-labs-tech.github.io/understand-anything/demo/)
- [Sitio del proyecto](https://eq-labs-tech.github.io/understand-anything/)
- [Licencia](LICENSE)

## Capacidades

- **Grafo estructural:** explora archivos, funciones, clases, módulos, dependencias y relaciones.
- **Conocimiento de dominio:** representa dominios, flujos y pasos de procesos de negocio.
- **Bases de conocimiento:** analiza colecciones de Markdown, wikis y notas para descubrir entidades y relaciones.
- **Búsqueda y navegación:** localiza nodos por texto y relaciones; la búsqueda semántica está disponible cuando se proporcionan embeddings.
- **Recorridos guiados:** genera explicaciones ordenadas para comprender la arquitectura.
- **Análisis de diferencias:** identifica elementos modificados y áreas afectadas por cambios.
- **Explicaciones y onboarding:** ofrece explicaciones de componentes y guías para nuevos integrantes.
- **Análisis incremental:** actualiza el grafo a partir de los cambios desde el análisis anterior.

## Inicio rápido

### 1. Instalar el plugin en Claude Code

En una sesión de Claude Code:

~~~text
/plugin marketplace add EQ-LABS-TECH/understand-anything
/plugin install understand-anything --marketplace EQ-LABS-TECH/understand-anything
~~~

### 2. Analizar un proyecto

Desde el proyecto que deseas analizar:

~~~text
/understand
~~~

El análisis genera el grafo en el directorio de datos del proyecto:

- Directorio predeterminado: .ua/
- Compatibilidad heredada: .understand-anything/, si ya existe.

La primera ejecución analiza el proyecto completo y puede consumir una cantidad importante de tokens. Las ejecuciones posteriores son incrementales por defecto.

Para establecer el idioma de los contenidos generados:

~~~text
/understand --language es
~~~

La Skill también puede detectar el idioma de la conversación en la primera ejecución cuando no existe una preferencia guardada.

### 3. Explorar y consultar

~~~text
/understand-dashboard
/understand-chat ¿Cómo funciona el flujo de pagos?
/understand-diff
/understand-explain src/auth/login.ts
/understand-onboard
/understand-domain
/understand-knowledge ./ruta/a/la/wiki
~~~

La sintaxis de invocación depende del host. Codex utiliza el prefijo $ para Skills, por ejemplo $understand.

## Integración con plataformas de IA

El repositorio distribuye dos formas de integración:

- **Plugin nativo:** cuando la plataforma admite manifiestos de plugin, hooks o agentes específicos.
- **Agent Skills portables:** instalación de las Skills en el directorio global o de workspace que descubre cada plataforma.

No todas las plataformas reciben las mismas capacidades. En particular, la disponibilidad de hooks, subagentes, herramientas MCP y comandos depende del formato admitido por cada host.

### Claude Code

Instala el plugin desde el marketplace:

~~~text
/plugin marketplace add EQ-LABS-TECH/understand-anything
/plugin install understand-anything --marketplace EQ-LABS-TECH/understand-anything
~~~

### ChatGPT Desktop, Work y Codex

El plugin utiliza el formato Agent Plugins: el manifiesto portable está en `marketplace/plugins/understand-anything/plugin.json` y las Skills se descubren desde `skills/`. Esta distribución incluye Skills; no incluye `mcp.json`, hooks ni subagentes. El servidor MCP se distribuye por separado como paquete.

**Estado del marketplace local:** `.agents/plugins/marketplace.json` declara `policy.installation`, `policy.authentication` y `category`. La política de autenticación está configurada como `ON_INSTALL`. Esto corrige la omisión del campo de autenticación que impedía considerar completo el contrato del marketplace. La corrección del manifiesto no equivale a una prueba funcional: la importación en ChatGPT Desktop y Work, y el registro e instalación desde Codex CLI, siguen pendientes de validación. No se debe confundir el catálogo del repositorio con el manifiesto portable `marketplace/plugins/understand-anything/plugin.json` ni con las Skills.

**ChatGPT Desktop:** cuando el catálogo cumpla el esquema, abre el repositorio en ChatGPT Desktop, reinicia la aplicación y, en Plugins Directory, selecciona el origen **Understand Anything**. El cliente descubre marketplaces de repositorio en `.agents/plugins/marketplace.json`; no registres el catálogo mediante una sección `[marketplaces]` en `~/.codex/config.toml`.

**ChatGPT Work:** una persona administradora del workspace puede importar el marketplace desde **Admin → Plugins → Add → Import marketplace**, usando el repositorio de GitHub y la raíz del repositorio como ruta. La instalación debe quedar habilitada en el workspace; una sesión cloud no obtiene acceso a archivos locales ni a una instalación que solo existe en el equipo. Los hooks de plugin no se ejecutan en tareas cloud de ChatGPT; Work sincronizado admite únicamente hooks MCP definidos por administradores.

**Codex CLI:** una vez corregido el catálogo, registra el marketplace y abre el navegador de plugins:

~~~bash
codex plugin marketplace add EQ-LABS-TECH/understand-anything --ref feat/diff-explorer-filters
codex
/plugins
~~~

Después de integrar los cambios en `main`, registra el repositorio sin `--ref` o usa `--ref main`. Para una copia local, ejecuta `codex plugin marketplace add .` desde la raíz del repositorio.

El formato Agent Plugins también permite distribuir MCP, pero este plugin no declara un servidor MCP en su manifiesto portable. El paquete MCP de Understand Anything se instala por separado. La extensión IDE de Codex admite Skills independientes, pero no plugins.

### Codex CLI

En macOS o Linux:

~~~bash
./install.sh codex
~~~

En Windows PowerShell:

~~~powershell
.\install.ps1 codex
~~~

Las Skills se instalan en ~/.agents/skills/. Invócalas con el prefijo $.

### Gemini CLI

Instala las Skills portables:

~~~bash
./install.sh gemini
~~~

El destino global configurado por el instalador es ~/.agents/skills/.

### Antigravity

Instala las Skills en el directorio global de Antigravity:

~~~bash
./install.sh antigravity
~~~

El destino configurado es ~/.gemini/config/skills/.

### Grok Build

Grok Build tiene dos superficies de integración:

- **Agents Window (editor de escritorio):** copia la raíz del repositorio en ~/.cursor/plugins/local/understand-anything/, incluido .cursor-plugin/. Después reinicia Grok Build o ejecuta Developer: Reload Window.
- **Terminal UI:** instala las Skills portables en ~/.agents/skills/:

~~~bash
./install.sh grok
~~~

La instalación para Terminal UI proporciona Skills; no instala el paquete completo de plugin de escritorio.

### GitHub Copilot CLI

Registra el marketplace del repositorio e instala el plugin:

Para probar los cambios de la rama de trabajo:

~~~powershell
copilot plugin marketplace add EQ-LABS-TECH/understand-anything#feat/diff-explorer-filters
copilot plugin install understand-anything@understand-anything
~~~

Después de integrar esos cambios en main, el origen puede registrarse sin el sufijo de rama:

~~~powershell
copilot plugin marketplace add EQ-LABS-TECH/understand-anything
copilot plugin install understand-anything@understand-anything
~~~

La instalación desde marketplace se verificó en la rama feat/diff-explorer-filters. La disponibilidad desde la rama principal depende de que los cambios del marketplace estén integrados en ella.

### Visual Studio Code con GitHub Copilot

Habilita `chat.plugins.enabled` en `true`. Abre el editor de personalizaciones con `Chat: Open Customizations`, entra en Plugins y usa `+` → Install from Source; selecciona la raíz del repositorio. También puedes ejecutar `Chat: Install Plugin from Source`. VS Code reconoce el formato Claude en `.claude-plugin/plugin.json` y descubre automáticamente los plugins instalados mediante Copilot CLI en `~/.copilot/installed-plugins/`. La instalación en la interfaz de VS Code todavía no se ha validado en este repositorio.

Para instalar las Skills personales disponibles en distintos proyectos:

~~~bash
./install.sh vscode
~~~

El destino global configurado es ~/.copilot/skills/.

### Devin

Hay dos modalidades:

- **Plugin nativo:** instala el plugin del repositorio para disponer de Skills con espacio de nombres, hooks y subagentes. La gestión del plugin requiere autenticación.

~~~bash
devin auth login
devin plugins install EQ-LABS-TECH/understand-anything#marketplace/plugins/understand-anything
~~~

El plugin puede cargarse en sesiones locales de CLI/Desktop y en sesiones cloud. Los subagentes personalizados del plugin solo están disponibles en CLI/Desktop; las sesiones cloud ejecutan hooks de comando, pero omiten hooks de prompt y el evento `SessionEnd`.

- **Solo Skills:** ejecuta el instalador con el destino Devin:

~~~bash
./install.sh devin
~~~

Esta modalidad instala Skills portables en ~/.agents/skills/. No instala los hooks ni los subagentes del plugin nativo. También puedes usar el instalador de una línea anterior con la plataforma `devin`.

### Cursor, OpenCode, OpenClaw, Pi, Vibe, Hermes, Cline, KIMI, Trae, Nanobot y Kiro

Estas integraciones utilizan los destinos de Skills definidos por el instalador o los manifiestos locales del host.

En macOS o Linux, selecciona el destino mediante:

~~~bash
./install.sh <plataforma>
~~~

En Windows PowerShell:

~~~powershell
.\install.ps1 <plataforma>
~~~

Los identificadores declarados actualmente por los instaladores son:

- opencode
- openclaw
- pi
- vibe
- hermes
- cline
- kimi
- trae
- trae-cn
- nanobot
- kiro

Para destinos personalizados, configura UA_SKILLS_DIR antes de instalar y utiliza el mismo valor al desinstalar. KIMI también admite KIMI_CODE_HOME. OpenClaw y Nanobot pueden requerir que se configure el directorio de Skills correspondiente al workspace o directorio de estado utilizado.

**Trae:** los IDs de instalador son `trae` y `trae-cn`; apuntan a destinos de Skills distintos para las distribuciones internacional y CN del mismo producto. No son proveedores de IA distintos.

### Actualizar y desinstalar Skills

En macOS o Linux:

~~~bash
./install.sh --update
./install.sh --uninstall <plataforma>
~~~

En Windows PowerShell:

~~~powershell
& "$HOME/.understand-anything/repo/install.ps1" -Update
& "$HOME/.understand-anything/repo/install.ps1" -Uninstall <plataforma>
~~~

El instalador conserva por defecto los enlaces globales compartidos por varias plataformas. Para eliminarlos intencionalmente se requiere configurar UA_FORCE_UNINSTALL_SHARED=1.

### Platform Compatibility

La tabla refleja los destinos declarados por `install.sh` y `install.ps1`; no demuestra por sí sola una instalación funcional en cada versión de cada producto.

- Supported `<platform>` values: `gemini`, `grok`, `codex`, `opencode`, `pi`, `openclaw`, `antigravity`, `vibe`, `vscode`, `hermes`, `cline`, `kimi`, `trae`, `trae-cn`, `nanobot`, `kiro`, `devin`.

Para instalar una plataforma desde la raíz del repositorio:

~~~bash
./install.sh <platform>
~~~

En Windows PowerShell:

~~~powershell
.\install.ps1 <platform>
~~~

El instalador remoto está disponible en [install.sh](https://raw.githubusercontent.com/EQ-LABS-TECH/understand-anything/main/install.sh) y [install.ps1](https://raw.githubusercontent.com/EQ-LABS-TECH/understand-anything/main/install.ps1).

| Plataforma | Comando | Destino / modalidad |
| --- | --- | --- |
| Gemini CLI | `install.sh gemini` | `~/.agents/skills/` |
| Grok Build — Terminal UI | `install.sh grok` | `~/.agents/skills/` |
| Codex CLI | `install.sh codex` | `~/.agents/skills/` |
| OpenCode | `install.sh opencode` | `~/.agents/skills/` |
| Pi | `install.sh pi` | `~/.agents/skills/` |
| OpenClaw | `install.sh openclaw` | `~/.openclaw/skills/` |
| Antigravity | `install.sh antigravity` | `~/.gemini/config/skills/` |
| Vibe | `install.sh vibe` | `~/.vibe/skills/` |
| VS Code Copilot | `install.sh vscode` | `~/.copilot/skills/` |
| Hermes | `install.sh hermes` | `~/.hermes/skills/` |
| Cline | `install.sh cline` | `~/.cline/skills/` |
| KIMI | `install.sh kimi` | `~/.kimi-code/skills/` |
| Trae | `install.sh trae` | `~/.trae/skills/` |
| Trae CN | `install.sh trae-cn` | `~/.trae-cn/skills/` |
| Nanobot | `install.sh nanobot` | `~/.nanobot/workspace/skills/` |
| Kiro | `install.sh kiro` | `~/.kiro/skills/` y agente Kiro |
| Devin (solo Skills) | `install.sh devin` | `~/.agents/skills/` |

El instalador conserva por defecto los enlaces globales compartidos por varias plataformas. Para eliminarlos intencionalmente se requiere configurar `UA_FORCE_UNINSTALL_SHARED=1`.

### Platform Compatibility by Provider

La disponibilidad depende del producto y del entorno. La presencia de una fila indica el mecanismo de integración documentado, no una validación funcional automática.

#### OpenAI

| Producto | Entorno | Integración |
| --- | --- | --- |
| ChatGPT | Desktop | Marketplace de repositorio y Agent Plugin portable; validación funcional pendiente. |
| ChatGPT | Work | Importación administrada del marketplace; validación funcional pendiente. |
| OpenAI | Codex CLI | Plugin marketplace y Agent Skills; validación específica pendiente. |

#### Google

| Producto | Entorno | Integración |
| --- | --- | --- |
| Gemini | Gemini CLI | Agent Skills globales. |
| Gemini | Antigravity (IDE) | Agent Skills en el directorio global de Antigravity. |

#### xAI

| Producto | Entorno | Integración |
| --- | --- | --- |
| Grok Build — Agents Window | Editor de escritorio | Plugin local con manifiesto `.cursor-plugin`. |
| Grok Build — Terminal UI | Terminal | Agent Skills globales. |

#### Anthropic

| Producto | Entorno | Integración |
| --- | --- | --- |
| Claude | Claude Code | Plugin nativo desde marketplace. |

#### Microsoft

| Producto | Entorno | Integración |
| --- | --- | --- |
| GitHub Copilot | Copilot CLI | Plugin desde marketplace. |
| GitHub Copilot | VS Code | Plugin desde origen y Agent Skills personales. |

El registro detallado, con evidencia y límites de cada plataforma, se mantiene en [UA-VAL-003](docs/validation/UA-VAL-003_Registro_Compatibilidad_Plataformas_IA.md). La matriz debe actualizarse únicamente con evidencia reproducible. No se debe cambiar un estado pendiente a validado por la sola existencia de una ruta, manifiesto o entrada en la tabla del instalador.

## Compartir el grafo

El grafo es un conjunto de archivos JSON que puede versionarse junto con el proyecto analizado. Antes de incluirlo, revisa las políticas de datos y privacidad del repositorio.

Como referencia, suelen excluirse los datos temporales:

~~~gitignore
.ua/intermediate/
.ua/diff-overlay.json
~~~

Para mantener el grafo actualizado después de cada commit, ejecuta `/understand --auto-update`. Si prefieres control manual, vuelve a ejecutar `/understand` antes de compartir o publicar el proyecto.

Para grafos grandes, evalúa Git LFS según las políticas del repositorio:

~~~bash
git lfs install
git lfs track ".ua/*.json"
git add .gitattributes .ua/
~~~

### Abrir el dashboard sin un host de IA

Cuando se publique el paquete npm del Viewer, podrás abrir un grafo generado sin Claude Code, un modelo de lenguaje ni una clave de API:

~~~bash
npx --yes understand-anything-viewer /ruta/al/proyecto/analizado
~~~

Viewer requiere Node.js 18 o superior. Sirve el dashboard en modo de solo lectura desde el equipo local, enlazado a `127.0.0.1` y protegido mediante un token de acceso. El proyecto debe contener `.ua/knowledge-graph.json` o el archivo heredado `.understand-anything/knowledge-graph.json`. Los datos no salen del equipo.

Consulta el [README del Viewer](marketplace/plugins/understand-anything/packages/viewer/README.md) para conocer las opciones de distribución y ejecución.

## Arquitectura técnica

Understand Anything combina:

- **Análisis estático:** Tree-sitter extrae hechos estructurales como imports, exports, definiciones y relaciones compatibles.
- **Análisis semántico:** los modelos de lenguaje generan resúmenes, etiquetas, asignaciones arquitectónicas, conocimiento de dominio y recorridos guiados.
- **Core:** concentra la lógica reutilizable de análisis y validación.
- **Dashboard y Viewer:** presentan el grafo y permiten explorarlo.
- **MCP:** expone capacidades de consulta e integración para clientes compatibles.
- **Plugin y Skills:** conectan las capacidades con los hosts de agentes.

El plugin distribuye agentes especializados para explorar proyectos, analizar archivos, clasificar responsabilidades arquitectónicas, agrupar componentes, construir recorridos y lecciones, revisar grafos, extraer conocimiento de dominio, analizar Figma y ayudar a consultar los resultados. Sus definiciones versionadas se encuentran en `marketplace/plugins/understand-anything/agents/`.

Los límites y contratos del plugin distribuible se describen en [su documentación](marketplace/plugins/understand-anything/docs/).

## Contribuir

Consulta [CONTRIBUTING.md](CONTRIBUTING.md). La documentación propia se redacta en español y sigue el estándar UA definido en [UA-STD-001](docs/engineering/UA-STD-001_Estandar_Documental.md).

## Licencia

Understand Anything se distribuye bajo la licencia MIT. Consulta [LICENSE](LICENSE) para conocer sus términos y avisos de atribución.
