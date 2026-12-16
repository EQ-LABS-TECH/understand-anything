# Fragmento de contexto del lenguaje Markdown

## Conceptos clave

- **Jerarquía de encabezados:** de # a ###### para estructurar el documento; h1 suele representar el título.
- **Front matter:** metadatos YAML entre delimitadores --- al principio del archivo.
- **Bloques de código cercados:** tres acentos graves y un identificador de lenguaje opcional para resaltar sintaxis.
- **Enlaces por referencia:** [texto][ref] con definiciones [ref]: url, útil para reutilizar URLs.
- **Tablas:** columnas separadas por barras verticales y marcadores de alineación (:---, :---:, ---:).
- **Admoniciones:** llamadas de atención basadas en blockquotes, por ejemplo > **Nota:** o > **Advertencia:**.
- **Listas de tareas:** - [ ] y - [x] para listas de comprobación en issues y README.
- **HTML embebido:** se admite HTML sin procesar para funciones que Markdown no ofrece de forma nativa.

## Patrones de archivos

- README.md: visión general del proyecto y punto de entrada para nuevas personas colaboradoras.
- CONTRIBUTING.md: directrices de contribución, estilo de código y proceso de revisión.
- CHANGELOG.md: historial de versiones, por ejemplo con el formato Keep a Changelog.
- docs/**/*.md: directorio de documentación con guías, referencias de API y tutoriales.
- *.md en directorios de código: documentación junto al módulo o paquete correspondiente.
- UA-ADR-*.md o adr/*.md: registros de decisiones de arquitectura.

## Patrones de relaciones

- Los archivos Markdown documentan los componentes de código que describen o referencian.
- Los enlaces a otros archivos .md crean relaciones related entre documentos.
- Las referencias a rutas dentro de bloques de código pueden implicar relaciones documents con esos archivos.
- Los README de subdirectorios suelen documentar el módulo correspondiente a esa ruta.

## Estilo de resumen

> "Documentación general del proyecto con N secciones sobre instalación, uso y referencia de API."
>
> "Registro de decisión de arquitectura que documenta la elección de una tecnología para un propósito concreto."
>
> "Guía de contribución con reglas de estilo, requisitos de pruebas y proceso de solicitudes de cambios."
