# Ambientes Docker

El repositorio dispone de dos proyectos Compose independientes:

- **Desarrollo (`ua-monorepo`):** monta el código con escritura, instala las dependencias Linux en volúmenes Docker y ejecuta Vite.
- **Preproducción (`ua-monorepo-staging`):** construye el Viewer desde el repositorio y monta el código y el grafo en solo lectura.

Ambos publican sus puertos exclusivamente en `127.0.0.1`. No comparten redes, volúmenes ni datos de grafo.

## Requisitos

- Docker Desktop con Docker Compose.
- Node.js 26 y pnpm 12.30.1 se instalan dentro de las imágenes; no se requieren en Windows.
- Un grafo generado previamente en cada directorio de datos.

## Preparar los datos

Desde la raíz del repositorio, crea los directorios independientes:

~~~powershell
New-Item -ItemType Directory -Force .ua-dev, .ua-staging | Out-Null
~~~

Copia un grafo existente a cada directorio si deseas partir de los mismos datos. Por ejemplo, si el grafo actual está en `.ua`:

~~~powershell
Copy-Item -Path .ua\* -Destination .ua-dev -Recurse -Force
Copy-Item -Path .ua\* -Destination .ua-staging -Recurse -Force
~~~

Cada directorio debe contener directamente `knowledge-graph.json`. Desarrollo puede modificar sus datos; Preproducción los monta en solo lectura.

## Desarrollo

~~~powershell
docker compose -f compose.dev.yaml up --build
~~~

Vite queda disponible en `http://127.0.0.1:5173`. Usa la URL completa con token que aparece en los logs.

Para detenerlo sin borrar las dependencias almacenadas:

~~~powershell
docker compose -f compose.dev.yaml down
~~~

## Preproducción

Asegúrate de que `.ua-staging\knowledge-graph.json` existe antes de iniciar el servicio.

~~~powershell
docker compose -f compose.staging.yaml up --build -d
docker compose -f compose.staging.yaml logs -f viewer
~~~

El Viewer queda disponible en `http://127.0.0.1:5273`. Abre la URL completa con token que aparece en los logs.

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

Los directorios `.ua-dev/` y `.ua-staging/` están excluidos de Git. No uses `docker compose down --volumes` si deseas conservar la caché de dependencias de Desarrollo.
