# @understand-anything/mcp

Servidor MCP sobre stdio que expone el grafo de conocimiento de Understand Anything de un proyecto a cualquier agente compatible con MCP, como Devin, Claude Code, Cursor o un cliente propio. No requiere instalar el plugin de Claude Code.

El servidor es de solo lectura respecto del análisis: sirve grafos que ya existen, pero no los genera. La generación del grafo corresponde al flujo de análisis de la Skill /understand.

## 1. Requisitos e instalación

El paquete requiere Node.js 26 o superior.

Cuando se publique la primera versión npm con Core, Skill y Viewer como dependencias de ejecución, podrá iniciarse sin checkout del repositorio ni workspace pnpm:

~~~bash
npx --yes @understand-anything/mcp
~~~

El ejecutable es understand-anything-mcp. Regístralo en un cliente MCP con command npx y args ["--yes", "@understand-anything/mcp"].

### Desarrollo desde el workspace

Desde marketplace/plugins/understand-anything/:

~~~bash
pnpm install --frozen-lockfile
pnpm --filter @understand-anything/core build
pnpm --filter @understand-anything/skill exec tsc
pnpm --filter understand-anything-viewer build:with-deps
~~~

El desarrollo del workspace requiere pnpm 10 o superior. El paquete instalado resuelve Viewer desde su dependencia npm. UNDERSTAND_ANYTHING_VIEWER_DIR es un override opcional para distribuciones personalizadas o administradas externamente; la ruta del paquete hermano del workspace solo se utiliza como fallback de desarrollo.

## 2. Runtime de Viewer

MCP resuelve Viewer desde la dependencia npm understand-anything-viewer instalada con el servidor. La variable opcional UNDERSTAND_ANYTHING_VIEWER_DIR permite fijar una distribución administrada por separado.

El directorio override debe contener:

- bin/viewer.mjs
- dist/index.html
- bin/dist/staleness.js

Ejemplo en PowerShell:

~~~powershell
$env:UNDERSTAND_ANYTHING_VIEWER_DIR = "C:\tools\understand-anything-viewer"
~~~

Si el cliente MCP no hereda el entorno de la shell, configura la misma variable en la definición del servidor:

~~~json
{
  "mcpServers": {
    "understand-anything": {
      "command": "npx",
      "args": ["--yes", "@understand-anything/mcp"],
      "env": {
        "UNDERSTAND_ANYTHING_VIEWER_DIR": "/opt/understand-anything-viewer"
      }
    }
  }
}
~~~

Si la variable no está definida, se utiliza la dependencia npm instalada. La ruta del workspace hermano se conserva únicamente para desarrollo.

## 3. Inicio del servidor y resolución del proyecto

El servidor utiliza JSON-RPC sobre stdio y normalmente lo inicia el cliente MCP. Para depuración manual desde la raíz del plugin:

~~~bash
node packages/mcp/bin/understand-anything-mcp.mjs
~~~

Los diagnósticos se escriben en stderr; stdout queda reservado para mensajes JSON-RPC. El servidor no tiene flags de CLI. El comportamiento se controla mediante cada llamada a herramienta.

Orden de resolución del proyecto para cada herramienta:

1. argumento projectPath;
2. variable de entorno DEVIN_PROJECT_DIR;
3. directorio de trabajo del proceso servidor.

Las rutas de proyecto que contienen enlaces simbólicos se canonicalizan con realpath para mantener coherencia con las rutas relativas de Git.

## 4. Generar y mantener el grafo

El servidor MCP consume .ua/knowledge-graph.json o el archivo equivalente del directorio heredado .understand-anything/. La generación corresponde al pipeline /understand, no al servidor MCP.

Con un host compatible y el plugin instalado, ejecuta /understand en el repositorio de destino. El pipeline escribe knowledge-graph.json, meta.json y config.json.

En Devin también se puede instalar el plugin nativo para disponer del pipeline y del hook post-commit que actualiza el grafo. El alcance de los subagentes depende del tipo de sesión de Devin; consulta la documentación de integración antes de asumir que están disponibles en sesiones cloud.

Las herramientas MCP informan la vigencia del grafo frente al estado Git: fresh, dirty, stale o unknown. Si no existe un grafo, las herramientas devuelven un error controlado e indican que primero debe ejecutarse /understand.

Los helpers deterministas, como scan-project.mjs y extract-structure.mjs, solo generan resultados intermedios del pipeline; no sustituyen los resúmenes LLM, capas y recorridos de /understand.

## 5. Conectar un cliente MCP

Todos los clientes registran el ejecutable publicado. Para desarrollo local puede utilizarse una ruta al archivo bin/understand-anything-mcp.mjs del workspace, pero esa ruta no debe formar parte de una configuración portable.

### Devin

En .devin/config.json (compartido con el equipo) o .devin/config.local.json (personal y excluido de Git):

~~~json
{
  "mcpServers": {
    "understand-anything": {
      "command": "npx",
      "args": ["--yes", "@understand-anything/mcp"]
    }
  }
}
~~~

También puede registrarse mediante CLI:

~~~bash
devin mcp add -s project understand-anything -- npx --yes @understand-anything/mcp
devin mcp list
~~~

### Claude Code

~~~bash
claude mcp add understand-anything -- npx --yes @understand-anything/mcp
~~~

### Cursor y clientes genéricos

Cualquier cliente que admita el formato estándar mcpServers puede utilizar:

~~~json
{
  "mcpServers": {
    "understand-anything": {
      "command": "npx",
      "args": ["--yes", "@understand-anything/mcp"]
    }
  }
}
~~~

## 6. Referencia de herramientas

Todas las herramientas devuelven Markdown o texto similar a JSON en un único elemento de contenido text. projectPath es opcional para herramientas que consultan grafos locales. Las herramientas remotas reciben el repositorio GitHub en formato owner/name.

### Límites de salida y paginación

Cada respuesta de texto está limitada a 48 KiB UTF-8. Las herramientas `understand_search`, `understand_explain`, `understand_diff`, `understand_onboard` y `understand_history` aceptan `cursor` y `pageBytes` (entre 1 KiB y 48 KiB). Si una respuesta ocupa varias páginas, el encabezado indica `nextCursor`; repite la misma llamada con ese valor en `cursor` para continuar. El cursor cuenta puntos de código Unicode, no bytes ni unidades UTF-16. Mantén iguales los demás argumentos y el grafo durante la paginación; concatena el contenido de las páginas en orden para reconstruir la salida.

Los límites de contexto son configurables: búsqueda y explicación aceptan `maxNodes`/`maxEdges`; diff acepta `maxNodes`/`maxEdges`/`maxFiles`; onboarding acepta `maxItems`. Cuando un límite del grafo se alcanza, la respuesta incluye una sección `Context limits` u `Output limits`. El historial pagina generaciones con `offset` y `limit`; estos parámetros cuentan generaciones, mientras `cursor` pagina el texto formateado de esa página.

Los repositorios públicos no requieren token. Para repositorios privados, configura UA_GRAPH_READ_TOKEN en el entorno del proceso MCP con permiso de lectura de contenidos del repositorio. El token no se acepta como argumento ni se guarda en los grafos o manifiestos.

| Herramienta | Parámetros | Resultado |
| --- | --- | --- |
| understand_status | projectPath? | Existencia del grafo, metadatos, recuentos de nodos/aristas, vigencia respecto de Git y configuración. |
| understand_search | projectPath?, query obligatorio, limit? (1–50; predeterminado 15) | Nodos coincidentes por búsqueda difusa, ampliados un salto, con capas y relaciones. |
| understand_explain | projectPath?, path obligatorio (por ejemplo src/auth.ts o src/auth.ts:login) | Explicación detallada, complejidad, capa, hijos, conexiones y relaciones. |
| understand_diff | projectPath?, staged?, base? (ref Git) | Análisis de impacto de cambios, componentes modificados, alcance descendente, capas afectadas y riesgos. Por defecto incluye working tree, staged y untracked. |
| understand_onboard | projectPath? | Guía autónoma de onboarding con visión general, capas, conceptos, recorrido, mapa de archivos y puntos críticos. |
| understand_dashboard | projectPath?, port? | Inicia el dashboard local y devuelve una URL protegida por token. |
| understand_history | projectPath? | Lista generaciones locales inmutables y sus metadatos de procedencia. |
| understand_compare_generations | projectPath?, from, to | Compara dos generaciones locales e informa nodos y aristas agregados, eliminados y modificados. |
| understand_remote_search | repository, branch?, query, limit? | Busca contexto en el último grafo publicado en una rama GitHub. |
| understand_remote_history | repository, branch? | Lista generaciones inmutables publicadas en GitHub. |
| understand_remote_compare_generations | repository, branch?, from, to | Compara dos generaciones publicadas en GitHub. |
| understand_remote_dashboard | repository, branch?, port? | Descarga una instantánea publicada y abre un dashboard local de solo lectura. |

Flujo recomendado para el agente:

1. understand_status: confirmar que existe un grafo y que está actualizado.
2. understand_search, understand_explain, understand_diff o understand_onboard: obtener contexto específico.
3. understand_dashboard: abrir la interfaz cuando el usuario lo solicite.
4. understand_history o understand_compare_generations: revisar snapshots locales.
5. understand_remote_search, understand_remote_history o understand_remote_compare_generations: consultar generaciones publicadas.
6. understand_remote_dashboard: abrir una instantánea remota en un dashboard local.

Los repositorios privados requieren UA_GRAPH_READ_TOKEN en el entorno del servidor MCP.

## 7. Consideraciones operativas

- Se ejecuta un proceso servidor por sesión de cliente. La herramienta del dashboard mantiene el Viewer iniciado entre llamadas de la sesión y lo detiene cuando el cliente se desconecta o el servidor recibe una señal.
- stdout se reserva para JSON-RPC; los diagnósticos se escriben en stderr con el prefijo [understand-anything-mcp].
- La seguridad del dashboard sigue el contrato de Viewer: enlace a 127.0.0.1, token de acceso de un solo uso y acceso a archivos de origen limitados a los enumerados en el grafo (máximo 1 MB, sin binarios).
- En monorepos, pasa el subdirectorio como projectPath. understand_diff limita Git a ese directorio e informa cambios versionados y no versionados relativos a él, ignorando los cambios de otras áreas.
- Las rutas no ASCII se leen desde la salida de Git delimitada por NUL (-z), por lo que coinciden con los nodos del grafo independientemente de core.quotePath.
