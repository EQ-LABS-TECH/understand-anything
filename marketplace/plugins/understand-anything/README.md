# Paquete de ejecución de Understand Anything

Este paquete npm contiene la biblioteca de ejecución compilada que utilizan las herramientas basadas en Node.js y el servidor MCP de Understand Anything.

**No es el paquete del plugin de plataforma** y no distribuye las Agent Skills, los agentes, los hooks ni los manifiestos de plataforma. Esos recursos se encuentran en este directorio y se exponen mediante los manifiestos de plataforma correspondientes.

## Instalación del plugin para Claude Code

Para instalar el plugin completo de Claude Code desde el marketplace del repositorio:

```text
/plugin marketplace add EQ-LABS-TECH/understand-anything
/plugin install understand-anything --marketplace EQ-LABS-TECH/understand-anything
```

Esta operación instala el paquete del plugin de plataforma. Es independiente del paquete de ejecución npm descrito a continuación.

## Requisitos

- Node.js `>=26`.
- `@understand-anything/core`, instalado como dependencia de ejecución.

## Instalación del paquete npm

```sh
npm install @understand-anything/skill
```

Utiliza únicamente las exportaciones públicas declaradas por el paquete. Las rutas internas del código fuente no forman parte de su contrato público.

Para instalar el plugin en otros hosts, consulta los manifiestos y las instrucciones de instalación distribuidos con el plugin.
