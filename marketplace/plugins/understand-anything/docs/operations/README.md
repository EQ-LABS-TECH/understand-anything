# Operación

## Analizar un proyecto

Utiliza los puntos de entrada de Skills distribuidos en `skills/` para ejecutar análisis y capacidades relacionadas. Los prefijos de invocación y comandos disponibles dependen de la plataforma anfitriona; sigue el mecanismo de descubrimiento del host y las instrucciones de la Skill instalada.

## Datos generados

Los datos del análisis se almacenan en el proyecto de destino:

- Predeterminado: `.ua/`.
- Compatibilidad heredada: `.understand-anything/`, cuando ese directorio ya existe.

El grafo generado y los artefactos relacionados con el proyecto no forman parte de la instalación del plugin. Aplica las políticas de control de versiones y retención de datos del proyecto de destino.

## Análisis incremental

El flujo de análisis admite actualizaciones incrementales. Utiliza las opciones de comando documentadas por la Skill para ejecutar análisis completos o acotados; no presupongas que todos los hosts exponen una sintaxis de invocación idéntica.

## Dashboard e integraciones

Las capacidades de dashboard, viewer y MCP se proporcionan mediante los paquetes y Skills incluidos en la versión instalada. Su disponibilidad exacta depende del paquete y de la integración con el host distribuidos en esa versión.

## Diagnóstico

1. Confirma que el host haya descubierto la instalación de plugin prevista.
2. Confirma que la Skill o capacidad correspondiente esté disponible en ese host.
3. Comprueba los requisitos de ejecución del host y el requisito de Node.js declarado por el plugin.
4. Confirma que el proyecto de destino permita escritura y que su directorio de datos esté disponible.
5. Inspecciona los registros del host y los diagnósticos del plugin antes de modificar los datos generados.

No elimines datos del proyecto ni cachés del plugin como primera medida de diagnóstico. Conserva el grafo generado mientras investigas fallos de análisis o del dashboard.
