---
name: repository-guide
description: Guía de arquitectura del repositorio, distribución de workspaces, puntos de entrada de plugins, comandos de desarrollo, validación y contratos de implementación de Understand Anything.
---

## Seguridad de rutas UA

El agente coordinador debe proporcionar rutas absolutas UA previamente validadas. No selecciones `UA_DIR` con `test -d`, no construyas rutas mediante concatenación y no uses `mkdir -p` o `rm -rf` directamente sobre el directorio de datos.

Cuando debas resolver una ruta y el coordinador no haya proporcionado la ruta absoluta, utiliza:

~~~bash
UA_PATH_HELPER="$PLUGIN_ROOT/scripts/ua-data-path.mjs"
SAFE_PATH="$(node "$UA_PATH_HELPER" resolve "$PROJECT_ROOT" intermediate layers.json)"
~~~

Usa exactamente la ruta devuelta para leer o escribir; sustituye `intermediate layers.json` por los segmentos reales, un argumento por componente. Para crear directorios usa la acción `mkdir`; para eliminar elementos usa `remove`. Si el helper rechaza una ruta, detente: nunca eludas la validación ni sigas un enlace simbólico.


# Understand Anything — instrucciones del repositorio

## Estructura y workspaces

La raíz Git es la raíz del proyecto. No existe un directorio `source/` anidado.

- Workspace principal: raíz del repositorio; incluye `homepage/` y las herramientas de validación del repositorio.
- Workspace del plugin: `marketplace/plugins/understand-anything/`; contiene la implementación compartida y los paquetes de `packages/*`.
- Workflows activos: `.github/workflows/`.
- Documentación de ingeniería y operación: `docs/`.
- Instaladores: `install.sh` e `install.ps1`.

El instalador conserva compatibilidad con checkouts antiguos bajo `source/marketplace/plugins/understand-anything`. Esa ruta heredada no describe el árbol actual.

## Manifiestos de Claude Code

Hay dos directorios `.claude-plugin/` con responsabilidades diferentes:

- `.claude-plugin/marketplace.json`: catálogo del marketplace publicado desde la raíz. La entrada del plugin utiliza `source: "marketplace/plugins/understand-anything"`, una ruta relativa al repositorio admitida por Copilot CLI y Claude Code.
- `.claude-plugin/plugin.json`: manifiesto de compatibilidad para instalar la raíz del repositorio como origen local. Sus rutas `skills` y `agents` apuntan a los recursos compartidos del directorio del plugin.
- `marketplace/plugins/understand-anything/.claude-plugin/plugin.json`: manifiesto del plugin distribuible que instala el marketplace. Este directorio es la raíz real del plugin y contiene sus Skills, agentes, hooks, scripts y paquetes.

No son manifiestos intercambiables. No eliminar ni mover uno por considerarlo duplicado. El manifiesto raíz expone los componentes que declara; el manifiesto anidado identifica el bundle distribuible completo.

Otros formatos de plataforma tienen sus propios manifiestos:

- `marketplace/plugins/understand-anything/plugin.json`: formato portátil Agent Plugins.
- `.cursor-plugin/plugin.json`, `.copilot-plugin/plugin.json` y `.github/plugin/plugin.json`: integración con sus plataformas respectivas.
- `.agents/plugins/marketplace.json`: catálogo local para clientes compatibles con Agent Plugins.
- `marketplace/plugins/understand-anything/.devin-plugin/plugin.json`: manifiesto nativo de Devin.

## Componentes del plugin

La implementación compartida vive en `marketplace/plugins/understand-anything/`:

- `skills/`: definiciones de Skills y sus recursos.
- `agents/`: definiciones de agentes.
- `hooks/`: hooks del plugin.
- `src/`: código fuente de la biblioteca Skill.
- `packages/core/`: motor de análisis, modelo del grafo, persistencia, búsqueda y esquemas.
- `packages/dashboard/`: aplicación web de visualización.
- `packages/mcp/`: servidor MCP.
- `packages/viewer/`: servidor y distribución autónoma del dashboard.
- `packages/tree-sitter-dart-wasm/` y `packages/tree-sitter-swift-wasm/`: gramáticas WASM.
- `scripts/` y `tests/`: automatización y pruebas del plugin.

El paquete npm `@understand-anything/skill` es una biblioteca runtime. No equivale al bundle de Skills y agentes instalado por los manifiestos de plataforma.

## Comandos de desarrollo y validación

El repositorio tiene dos workspaces pnpm independientes y lockfiles propios.

Desde la raíz:

```powershell
pnpm install --frozen-lockfile
pnpm lint
pnpm lint:md
pnpm test
pnpm build
```

Para el workspace del plugin:

```powershell
pnpm --dir marketplace/plugins/understand-anything install --frozen-lockfile
pnpm --dir marketplace/plugins/understand-anything validate
```

El comando `validate` del workspace del plugin ejecuta sus builds y pruebas. La validación raíz no sustituye esa suite. Ejecutar ambas cuando el cambio afecte a código, recursos o distribución del plugin.

Si está disponible Claude Code CLI, validar los manifiestos y el catálogo:

```powershell
claude plugin validate .
claude plugin validate marketplace/plugins/understand-anything
```

## Contratos de implementación

- Node.js requerido por los paquetes: `>=26`.
- pnpm está fijado por `packageManager` en cada workspace; no actualizarlo de forma independiente en un solo workspace.
- El código usa ESM y TypeScript estricto donde corresponde; Vitest es el runner de pruebas.
- Dashboard solo debe importar los subpath exports browser-safe de Core (`./search`, `./types`, `./schema`), no el entry point Node.
- Los paquetes npm mantienen versiones independientes. Los manifiestos de plataformas que representan el mismo plugin deben conservar metadatos y versión compatibles.
- Las dependencias `workspace:*` se mantienen en los manifiestos fuente cuando forman parte del contrato pnpm; validar su conversión en los tarballs antes de publicar.
- El grafo del repositorio analizado se almacena en `.ua/`. Si el proyecto consumidor ya contiene `.understand-anything/`, se conserva esa ubicación heredada. Toda lectura, escritura y limpieza de artefactos UA debe resolver la ruta con `marketplace/plugins/understand-anything/scripts/ua-data-path.mjs`; rechazar symlinks, evitar `test -d` para seleccionar la raíz y no usar `mkdir -p`/`rm -rf` directos sobre rutas UA.

## Integraciones

- **Devin:** el bundle nativo se encuentra en `marketplace/plugins/understand-anything/.devin-plugin/`; sus hooks y agentes pertenecen a la raíz del plugin distribuible.
- **MCP:** expone operaciones de estado, búsqueda, explicación, diff, onboarding y dashboard. Viewer se resuelve como dependencia instalada; los fallbacks al workspace son exclusivos del desarrollo.
- **Viewer:** sirve un grafo existente sin requerir Claude Code. Los artefactos compilados del Dashboard se incorporan a su distribución.

## Documentación normativa

Antes de modificar arquitectura, contratos o distribución, revisar los documentos vigentes bajo `docs/`. En particular, `docs/engineering/specs/UA-ARC-005_Arquitectura_Distribucion_Independiente.md` registra la arquitectura y los contratos de distribución; `docs/operations/UA-IMP-003_Plan_Cierre_Migracion_TP_MONOREPO.md` registra el plan de cierre y migración. Las secciones que identifican expresamente estructuras antiguas son contexto histórico, no instrucciones operativas actuales.
