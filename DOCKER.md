# Ambientes Docker

El repositorio dispone de dos proyectos Compose independientes:

- **Desarrollo (`ua-monorepo`):** monta el código con escritura, instala las dependencias Linux en volúmenes Docker y ejecuta Vite.
- **Preproducción (`ua-monorepo-staging`):** construye el Viewer desde el repositorio y monta el código y el grafo en solo lectura.

Ambos publican sus puertos exclusivamente en `127.0.0.1`. No comparten redes, volúmenes ni datos de grafo.

## Sincronización automática del grafo CI

Los dos ambientes incluyen un servicio `graph-sync` independiente que consulta la rama pública `ua-graphs` de `EQ-LABS-TECH/understand-anything` cada 60 segundos (configurable con `UA_GRAPH_POLL_SECONDS`). No analiza el repositorio ni genera grafos: consume exclusivamente la última generación publicada por GitHub Actions.

El sincronizador:

1. Lee `latest.json` y descarga la generación inmutable indicada.
2. Valida el estado, la procedencia, el commit, la estructura del grafo y el SHA-256 declarado en el manifiesto.
3. Escribe los archivos temporales y los renombra atómicamente; actualiza el puntero `latest.json` al final.
4. Conserva la generación anterior si la descarga o validación falla.

Desarrollo y Preproducción tienen directorios independientes. El servicio Viewer monta los datos de Preproducción en solo lectura; únicamente `graph-sync` puede escribirlos. La salud de cada aplicación depende de que se haya sincronizado al menos una generación válida.

La rama `ua-graphs` es pública; no se necesita token de GitHub. Si el repositorio pasa a ser privado, habrá que configurar autenticación antes de usar esta sincronización.

## Requisitos

- Docker Desktop con Docker Compose.
- Acceso de red desde Docker a `raw.githubusercontent.com`.
- Node.js 26 y pnpm 12.30.1 se instalan dentro de las imágenes; no se requieren en Windows.

## Iniciar Desarrollo

~~~powershell
docker compose -f compose.dev.yaml up --build -d
docker compose -f compose.dev.yaml logs -f graph-sync
~~~

Vite queda disponible en `http://127.0.0.1:5173`. Usa la URL completa con token que aparece en los logs del servicio `dashboard`.

Para detenerlo sin borrar las dependencias almacenadas:

~~~powershell
docker compose -f compose.dev.yaml down
~~~

## Iniciar Preproducción

~~~powershell
docker compose -f compose.staging.yaml up --build -d
docker compose -f compose.staging.yaml logs -f graph-sync
~~~

El Viewer queda disponible en `http://127.0.0.1:5273`. Abre la URL completa con token que aparece en los logs del servicio `viewer`.

Para detenerlo:

~~~powershell
docker compose -f compose.staging.yaml down
~~~

## Configuración

Los valores predeterminados pueden sobrescribirse mediante variables de entorno de Compose:

| Variable | Predeterminado | Uso |
| --- | --- | --- |
| `UA_DEV_PORT` | `5173` | Puerto local de Desarrollo |
| `UA_DEV_GRAPH_DIR` | `./.ua-dev` | Directorio de datos de Desarrollo |
| `UA_STAGING_PORT` | `5273` | Puerto local de Preproducción |
| `UA_STAGING_GRAPH_DIR` | `./.ua-staging` | Directorio de datos de Preproducción |
| `UA_GRAPH_POLL_SECONDS` | `60` | Intervalo de consulta a `ua-graphs` |

Los directorios `.ua-dev/` y `.ua-staging/` están excluidos de Git. No uses `docker compose down --volumes` si deseas conservar la caché de dependencias de Desarrollo.
