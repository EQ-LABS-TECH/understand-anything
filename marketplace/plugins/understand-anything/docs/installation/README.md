# Instalación

La instalación depende del host, pero el contenido del plugin tiene como raíz el directorio padre de esta página: `{PLUGIN_ROOT}`.

## Identificar la raíz del plugin

La raíz del plugin es el directorio que contiene `plugin.json`, `package.json`, `skills/` y los manifiestos específicos de cada host. No presupongas una ruta fija como `marketplace/plugins/understand-anything`; esa es solo una de las posibles estructuras del repositorio fuente.

## Puntos de entrada por host

Utiliza el manifiesto y el mecanismo de instalación admitidos por la plataforma de agentes de destino:

- Hosts compatibles con Claude: `.claude-plugin/`.
- Hosts compatibles con Cursor: `.cursor-plugin/`.
- Hosts compatibles con Copilot: `.copilot-plugin/`.
- Hosts compatibles con Devin: `.devin-plugin/`.
- Metadatos portables de Agent Plugin: `plugin.json`.

Utiliza un formato de host únicamente cuando el manifiesto exista en la versión distribuida del plugin y el host de destino admita ese formato.

## Requisitos de ejecución

El paquete actual del plugin declara Node.js `>=22` y pnpm `12.30.1` como gestor de paquetes. El comportamiento de instalación de ejecución puede diferir de la configuración de desarrollo desde el código fuente; consulta los scripts y el manifiesto del host antes de instalar dependencias de compilación.

## Integridad de la instalación

- Instala o copia el contenido completo del plugin, incluidos los directorios ocultos que contienen manifiestos necesarios.
- Conserva las rutas relativas internas de la raíz del plugin.
- No requieras scripts, workflows, documentación ni archivos de bloqueo de la raíz del repositorio contenedor.
- Mantén las credenciales del host y la configuración específica del usuario fuera del código distribuible.

Esta página no prescribe una URL única de marketplace ni de repositorio. Esos valores pertenecen al canal de distribución elegido por el integrador.
