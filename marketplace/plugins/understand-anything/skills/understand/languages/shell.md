# Fragmento de contexto del lenguaje Shell

## Conceptos clave

- **Shebang:** línea #!/bin/bash o #!/usr/bin/env bash que especifica el intérprete.
- **Variables:** asignación VAR=value y expansión $VAR o ${VAR}; no se permiten espacios alrededor de =.
- **Funciones:** function name() o name() para agrupar comandos reutilizables.
- **Condicionales:** if [[ condition ]]; then ... fi; [[ ]] permite pruebas extendidas.
- **Bucles:** patrones de iteración for item in list, while condition y until condition.
- **Pipes y redirección:** | encadena comandos; >, >> y 2>&1 redirigen salidas.
- **Códigos de salida:** $? captura el estado del último comando; set -e termina ante un fallo.
- **Modo estricto:** set -euo pipefail mejora el tratamiento de errores: falla ante error, variable indefinida o error en una tubería.
- **Sustitución de comandos:** $(command) captura la salida de un comando como cadena.
- **Here documents:** <<EOF ... EOF proporciona entrada de texto multilínea a un comando.

## Patrones de archivos

- *.sh y *.bash: scripts Shell.
- scripts/*.sh: automatización del proyecto, como build, deploy y setup.
- entrypoint.sh: script de entrada de un contenedor Docker.
- install.sh y setup.sh: scripts de configuración del entorno.
- .bashrc, .bash_profile y .zshrc: archivos de configuración de shell.

## Patrones de relaciones

- Los scripts Shell activan otros scripts o procesos de compilación que invocan.
- Los scripts de entrada despliegan la aplicación que inician.
- Los scripts de configuración preparan el entorno de desarrollo.
- Los scripts de compilación dependen de los archivos fuente que compilan o empaquetan.

## Estilo de resumen

> "Script de automatización que compila TypeScript, ejecuta pruebas y empaqueta el artefacto de release."
>
> "Script de entrada Docker que gestiona el reenvío de señales y el apagado ordenado."
>
> "Script de configuración que instala dependencias y prepara herramientas de desarrollo."
