# Contratos

Esta página identifica los contratos externos relevantes del plugin. Los manifiestos y la implementación versionados siguen siendo la fuente de verdad.

## Identidad y metadatos del plugin

- `plugin.json` define los metadatos portables del Agent Plugin.
- Los manifiestos específicos de cada host, ubicados bajo la raíz del plugin, definen los mecanismos de descubrimiento e integración de sus respectivas plataformas.
- Mantén coherentes la identidad, versión, capacidades y recursos declarados en todos los manifiestos compatibles.

## Contrato de paquetes

- `package.json` define el paquete del workspace, los scripts, las dependencias, el requisito de ejecución y el gestor de paquetes declarado.
- `pnpm-workspace.yaml` define los paquetes que pertenecen al workspace.
- Los manifiestos de cada paquete definen sus propios puntos de entrada públicos y scripts.

No deduzcas una API por el nombre de un directorio. Utiliza las exportaciones, tipos, documentación y pruebas del paquete como contrato.

## Skills y agentes

- Los puntos de entrada y las instrucciones de las Skills se encuentran en `skills/`.
- Las definiciones de agentes se encuentran en `agents/`.
- Mantén los archivos referenciados dentro de la raíz del plugin para que una copia distribuida siga estando completa.
- Los nombres de Skills, la sintaxis de invocación y los metadatos admitidos deben coincidir con el formato del host de destino.

## Hooks

- `hooks.json` define el contrato de registro de los hooks del plugin.
- Los scripts de hooks y sus dependencias de ejecución deben distribuirse con el plugin.
- El comportamiento de los hooks debe ser seguro al ser invocado por el host y no debe presuponer una estructura particular del repositorio contenedor.

## Compatibilidad

Un cambio en un manifiesto, exportación de paquete, punto de entrada de una Skill, evento de hook o requisito de ejecución constituye un cambio de contrato. Actualiza las pruebas y la documentación correspondientes, y comprueba todos los formatos de host afectados.
