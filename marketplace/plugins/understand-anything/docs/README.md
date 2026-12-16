# Documentación del plugin Understand Anything

Esta documentación forma parte del plugin distribuible. Debe seguir siendo utilizable cuando el plugin se copie, instale, incluya como dependencia o integre en otro repositorio.

## Índice documental

- [Arquitectura](architecture/README.md): composición del plugin, límites de ejecución y propiedad de los datos.
- [Contratos](contracts/README.md): manifiestos, interfaces de paquetes, Skills, hooks y compatibilidad.
- [Instalación](installation/README.md): identificación de la raíz del plugin y puntos de entrada por host.
- [Operación](operations/README.md): uso habitual, datos generados, actualizaciones y diagnóstico.
- [Desarrollo](development/README.md): requisitos previos, comandos del workspace, pruebas y contribución.

## Reglas de portabilidad

- El directorio que contiene este archivo representa `{PLUGIN_ROOT}`.
- Resuelve las rutas de esta documentación con respecto a `{PLUGIN_ROOT}`, salvo que un comando cambie explícitamente de directorio.
- No presupongas que el plugin está ubicado en un marketplace, monorepo, organización o repositorio específico.
- No utilices archivos externos a `{PLUGIN_ROOT}` como requisitos para instalar, configurar, utilizar o desarrollar el plugin.
- Mantén las políticas globales del repositorio, la gobernanza de versiones, la infraestructura de despliegue, los benchmarks y el historial del proyecto en la documentación del repositorio contenedor.
- Mantén estas páginas alineadas con los manifiestos, scripts de paquetes, Skills, hooks y código distribuido.

## Fuente de verdad

La implementación y los manifiestos determinan el comportamiento real. Si esta documentación contradice los archivos distribuidos, prevalecen estos últimos y la página correspondiente debe actualizarse en el mismo cambio.
