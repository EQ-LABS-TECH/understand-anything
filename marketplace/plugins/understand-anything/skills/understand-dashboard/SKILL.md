---
name: understand-dashboard
description: Inicia el dashboard interactivo para visualizar el grafo de conocimiento de un proyecto.
argument-hint: "[ruta-del-proyecto]"
---

# /understand-dashboard

Inicia el dashboard de Understand Anything para visualizar el grafo de conocimiento del proyecto actual.

## Instrucciones

1. Determina el directorio del proyecto y el directorio de datos:
   - Si $ARGUMENTS contiene una ruta, úsala como directorio del proyecto.
   - En caso contrario, utiliza el directorio de trabajo actual.
   - Prefiere el directorio heredado .understand-anything/ cuando exista; si no, utiliza .ua/.

   Utiliza la herramienta Bash para resolver:

   ~~~bash
   PROJECT_ARG="$ARGUMENTS"
   if [ -n "$PROJECT_ARG" ]; then
     PROJECT_DIR=$(cd "$PROJECT_ARG" 2>/dev/null && pwd -P)
   else
     PROJECT_DIR=$(pwd -P)
   fi

   if [ -z "$PROJECT_DIR" ] || [ ! -d "$PROJECT_DIR" ]; then
     echo "Error: Project directory not found: ${PROJECT_ARG:-$PWD}"
     exit 1
   fi

   UA_PATH_HELPER="<SKILL_DIR>/../../scripts/ua-data-path.mjs"
   UA_DIR="$(node "$UA_PATH_HELPER" resolve "$PROJECT_DIR")"
   UA_GRAPH="$(node "$UA_PATH_HELPER" resolve "$PROJECT_DIR" knowledge-graph.json)"
   ~~~

2. Comprueba que $UA_DIR/knowledge-graph.json existe en el directorio del proyecto. Si no existe, indica:

   ~~~text
   No se encontró un grafo de conocimiento. Ejecuta /understand primero para analizar este proyecto.
   ~~~

   Utiliza Bash para comprobarlo:

   ~~~bash
   if [ ! -f "$UA_GRAPH" ]; then
     echo "No se encontró un grafo de conocimiento. Ejecuta /understand primero para analizar este proyecto."
     exit 1
   fi
   ~~~

3. Encuentra el código del dashboard. El dashboard se encuentra en packages/dashboard/ relativo a la raíz del plugin. Comprueba estas rutas en orden y utiliza la primera que exista:
   - ${CLAUDE_PLUGIN_ROOT}/packages/dashboard/ (raíz de ejecución de Claude Code, máxima prioridad).
   - ${DEVIN_PLUGIN_ROOT}/packages/dashboard/ (override explícito, si está configurado).
   - Dos niveles por encima del directorio de esta Skill, <SKILL_DIR> (directorio base que informó la plataforma al cargarla; cubre instalaciones sin ubicación fija, como Devin).
   - ~/.understand-anything-plugin/packages/dashboard/ (symlink universal).
   - ~/.understand-anything/repo/source/marketplace/plugins/understand-anything/packages/dashboard/ (checkout predeterminado del instalador).
   - Dos niveles por encima de la ruta real de ~/.agents/skills/understand-dashboard (fallback relativo a la Skill).
   - Dos niveles por encima de la ruta real de ~/.copilot/skills/understand-dashboard (fallback de Skills personales de Copilot).
   - Raíces habituales de instalación mediante clone:
     - ~/.codex/understand-anything/understand-anything-plugin/packages/dashboard/
     - ~/.opencode/understand-anything/understand-anything-plugin/packages/dashboard/
     - ~/.pi/understand-anything/understand-anything-plugin/packages/dashboard/
     - ~/understand-anything/understand-anything-plugin/packages/dashboard/

   Utiliza Bash para resolver:

   ~~~bash
   SKILL_DIR_RELATIVE=$(cd -P "<SKILL_DIR>" 2>/dev/null && cd ../.. && pwd || echo "")
   SKILL_REAL=$(realpath ~/.agents/skills/understand-dashboard 2>/dev/null || readlink -f ~/.agents/skills/understand-dashboard 2>/dev/null || echo "")
   SELF_RELATIVE=$([ -n "$SKILL_REAL" ] && cd "$SKILL_REAL/../.." 2>/dev/null && pwd || echo "")
   COPILOT_SKILL_REAL=$(realpath ~/.copilot/skills/understand-dashboard 2>/dev/null || readlink -f ~/.copilot/skills/understand-dashboard 2>/dev/null || echo "")
   COPILOT_SELF_RELATIVE=$([ -n "$COPILOT_SKILL_REAL" ] && cd "$COPILOT_SKILL_REAL/../.." 2>/dev/null && pwd || echo "")

   PLUGIN_ROOT=""
   for candidate in      "${CLAUDE_PLUGIN_ROOT}"      "${DEVIN_PLUGIN_ROOT}"      "$SKILL_DIR_RELATIVE"      "$HOME/.understand-anything-plugin"      "$HOME/.understand-anything/repo/source/marketplace/plugins/understand-anything"      "$SELF_RELATIVE"      "$COPILOT_SELF_RELATIVE"      "$HOME/.codex/understand-anything/understand-anything-plugin"      "$HOME/.opencode/understand-anything/understand-anything-plugin"      "$HOME/.pi/understand-anything/understand-anything-plugin"      "$HOME/understand-anything/understand-anything-plugin"; do
     if [ -n "$candidate" ] && [ -d "$candidate/packages/dashboard" ]; then
       PLUGIN_ROOT="$candidate"; break
     fi
   done

   if [ -z "$PLUGIN_ROOT" ]; then
     echo "Error: No se encuentra la raíz del plugin understand-anything."
     echo "Comprueba las rutas de instalación de tu plataforma."
     exit 1
   fi

   DASHBOARD_DIR="$PLUGIN_ROOT/packages/dashboard"
   ~~~

4. **Ruta principal: utiliza el Viewer publicado mediante npm (sin checkout, instalación local ni compilación).** Resuelve la versión del Viewer declarada por el plugin instalado y ejecuta exactamente esa versión:

   ~~~bash
   : "${PLUGIN_ROOT:?Ejecuta primero el paso 3 para definir PLUGIN_ROOT}"
   : "${PROJECT_DIR:?Ejecuta primero el paso 1 para definir PROJECT_DIR}"
   VIEWER_VERSION=$(node -p "require('$PLUGIN_ROOT/packages/viewer/package.json').version")
   npx --yes "understand-anything-viewer@${VIEWER_VERSION}" "$PROJECT_DIR"
   ~~~

   Ejecútalo en segundo plano. Imprime una línea 🔑 Dashboard URL igual que el servidor de desarrollo:
   - Si aparece la línea, omite los pasos 5 y 6 y continúa en el paso 7.
   - Si el proceso termina sin imprimirla (no existe el artefacto de release para esa versión o no hay red), utiliza los pasos 5 y 6 como alternativa.

5. **Development fallback only (alternativa de desarrollo):** si la versión fijada del Viewer todavía no está publicada o no hay acceso a la red, compila desde el workspace del plugin:

   ~~~bash
   : "${PLUGIN_ROOT:?Ejecuta primero el paso 3 para definir PLUGIN_ROOT}"
   DASHBOARD_DIR="${DASHBOARD_DIR:-$PLUGIN_ROOT/packages/dashboard}"
   cd "$DASHBOARD_DIR" && pnpm install --frozen-lockfile
   ~~~

   Asegura que Core esté compilado:

   ~~~bash
   : "${PLUGIN_ROOT:?Ejecuta primero el paso 3 para definir PLUGIN_ROOT}"
   cd "$PLUGIN_ROOT" && pnpm --filter @understand-anything/core build
   ~~~

6. Como alternativa, inicia el servidor Vite apuntando al grafo del proyecto:

   ~~~bash
   : "${PROJECT_DIR:?Ejecuta primero el paso 1 para definir PROJECT_DIR}"
   : "${DASHBOARD_DIR:?Ejecuta primero el paso 5 para definir DASHBOARD_DIR}"
   cd "$DASHBOARD_DIR" && GRAPH_DIR="$PROJECT_DIR" npx vite --host 127.0.0.1
   ~~~

   Ejecuta el proceso en segundo plano para que la persona usuaria pueda seguir trabajando.

7. **Captura la URL de acceso con token que imprime el servidor.** El Viewer o Vite imprime una línea similar a:

   ~~~text
   🔑 Dashboard URL: http://127.0.0.1:<PORT>?token=<TOKEN>
   ~~~

   Extrae la URL completa, incluido el parámetro ?token=. El token es necesario para acceder al grafo; sin él, el dashboard muestra la pantalla Access Token Required.

8. Informa a la persona usuaria e incluye la URL completa con token:

   ~~~text
   Dashboard iniciado en http://127.0.0.1:<PORT>?token=<TOKEN>
   Visualizando: $UA_DIR/knowledge-graph.json

   El dashboard se ejecuta en segundo plano. Pulsa Ctrl+C en el terminal para detenerlo.
   ~~~

   **Importante:** incluye siempre el parámetro ?token= en la URL. Si lo omites, la persona usuaria no podrá acceder y tendrá que recuperar manualmente el token de la salida del terminal.

## Notas

- La ruta principal (paso 4) descarga desde npmjs un Viewer autónomo y fijado por versión; no instala archivos en el directorio del plugin ni ejecuta una compilación.
- Los tarballs de GitHub Release siguen disponibles como alternativa manual para entornos aislados.
- El dashboard se abre automáticamente en el navegador predeterminado.
- Si el puerto 5173 está ocupado, se selecciona el siguiente puerto disponible.
- En la alternativa Vite, GRAPH_DIR indica dónde encontrar el grafo de conocimiento.
