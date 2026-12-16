# Arquitectura

Esta página documenta el plugin como una unidad portable. Describe sus límites sin imponer una estructura al repositorio que lo aloja.

## Composición del plugin

La raíz del plugin contiene los manifiestos distribuibles y los recursos consumidos por los hosts de agentes compatibles. La estructura actual incluye:

- `agents/`: definiciones de agentes.
- `hooks/` y `hooks.json`: implementación y registro de hooks del ciclo de vida.
- `skills/`: definiciones de Skills orientadas al usuario y sus recursos de conocimiento.
- `src/`: código fuente propio del plugin.
- `packages/`: paquetes de implementación con límites independientes.
- `scripts/`: utilidades de desarrollo y publicación del plugin.
- `tests/`: pruebas automatizadas del plugin.
- Manifiestos de host como `.claude-plugin/`, `.cursor-plugin/`, `.copilot-plugin/` y `.devin-plugin/`, cuando estén presentes.

El inventario exacto lo determina el árbol del plugin de la versión consultada, no esta lista.

## Límites de ejecución

El plugin expone capacidades para agentes y delega la implementación reutilizable en sus paquetes. Los manifiestos y metadatos específicos de cada host describen cómo una plataforma descubre esas capacidades. No presupongas que todos los hosts admiten todos los tipos de recursos.

## Propiedad de los datos del proyecto

Los resultados del análisis pertenecen al proyecto analizado, no al directorio de instalación del plugin. El directorio de datos predeterminado es `.ua/`; los proyectos que ya utilizan el directorio heredado `.understand-anything/` continúan utilizándolo.

No almacenes grafos generados, cachés, credenciales ni configuración del usuario dentro del código distribuible del plugin.

## Dirección de dependencias

Mantén la integración con los hosts en el límite del plugin. El comportamiento reutilizable de análisis y visualización pertenece al paquete correspondiente; las Skills y los agentes deben consumir interfaces de paquetes compatibles en lugar de duplicar su implementación.

## Requisito de portabilidad

Todas las rutas, ejemplos y supuestos de integración deben funcionar cuando `{PLUGIN_ROOT}` se ubique en cualquier repositorio anfitrión o se instale mediante una plataforma compatible. La CI global del repositorio, el despliegue del sitio web y la gobernanza de versiones quedan fuera de la arquitectura del plugin.
