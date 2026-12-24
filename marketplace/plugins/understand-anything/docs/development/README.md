# Desarrollo

Ejecuta los comandos de desarrollo desde `{PLUGIN_ROOT}`, el directorio que contiene el `package.json` situado en la raíz del plugin.

## Requisitos previos

El workspace declara actualmente:

- Node.js `>=22`.
- pnpm `12.30.1` (consulta el campo `packageManager` de `package.json`).

Utiliza las versiones declaradas en los manifiestos versionados; no dependas de herramientas globales sin versión fijada.

## Instalación de dependencias

```bash
pnpm install
```

## Comandos del workspace

Los scripts del paquete raíz definen estos comandos agregados:

```bash
pnpm run build
pnpm test
pnpm run validate
```

- `build` compila los paquetes del workspace y el punto de entrada TypeScript del plugin.
- `test` ejecuta las pruebas de los paquetes y la suite Vitest del plugin.
- `validate` ejecuta el flujo agregado de compilación y pruebas.

Para comandos específicos de un paquete, consulta su propio `package.json`; no presupongas que todos los paquetes exponen los mismos scripts.

## Pruebas y cambios

- Mantén las pruebas específicas del plugin en `tests/` o junto al paquete que verifican, de acuerdo con la convención existente.
- Actualiza las pruebas cuando cambies manifiestos, exportaciones, Skills, hooks o integraciones con hosts.
- Valida las rutas relativas desde la raíz del plugin para conservar su capacidad de reubicación.
- No añadas dependencias de archivos, scripts o configuraciones que solo existan en el repositorio contenedor.

## Límite de alcance

Esta página cubre el desarrollo del plugin distribuible. La CI global del repositorio, los harnesses de benchmark, el despliegue del sitio web, la gobernanza de versiones y los registros de migración del proyecto pertenecen a la documentación del repositorio contenedor.
