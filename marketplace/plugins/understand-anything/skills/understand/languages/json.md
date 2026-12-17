# Fragmento de contexto del lenguaje JSON

## Conceptos clave

- **Sintaxis estricta:** no admite comas finales ni comentarios (a diferencia de JSONC o JSON5); las cadenas utilizan comillas dobles.
- **Tipos de datos:** objetos, arrays, cadenas, números, booleanos y null; no existen undefined ni tipos de fecha.
- **Estructura anidada:** admite niveles arbitrarios de anidamiento para datos y configuración jerárquica.
- **Validación de esquemas:** JSON Schema utiliza la clave $schema para validar estructura y tipos.
- **JSONC:** variante de JSON con comentarios utilizada por VS Code, tsconfig.json y otras herramientas.
- **JSON5:** extensión de JSON que permite comentarios, comas finales, claves sin comillas y otras formas adicionales.
- **JSON Lines (.jsonl):** un objeto JSON por línea para procesamiento en streaming.

## Patrones de archivos

- package.json: manifiesto de proyecto Node.js con dependencias, scripts y metadatos.
- tsconfig.json: configuración del compilador TypeScript, en formato JSONC.
- .eslintrc.json: reglas y configuración de ESLint.
- *.schema.json: definiciones JSON Schema para validación.
- composer.json: manifiesto de proyecto PHP Composer.
- appsettings.json: configuración de aplicaciones .NET.
- manifest.json: manifiesto de extensiones de navegador o PWA.

## Patrones de relaciones

- package.json configura la cadena de herramientas de compilación y declara las dependencias del proyecto.
- tsconfig.json configura la compilación TypeScript de los archivos .ts.
- Los archivos JSON Schema definen esquemas para validar peticiones y respuestas de API.
- Los archivos JSON de configuración determinan el comportamiento de ejecución de la aplicación.

## Estilo de resumen

> "Manifiesto de proyecto Node.js que define N dependencias, scripts de compilación y metadatos."
>
> "Configuración del compilador TypeScript que habilita modo estricto y alias de rutas para paquetes del monorepo."
>
> "JSON Schema que define la estructura de petición y respuesta del endpoint de usuarios."
