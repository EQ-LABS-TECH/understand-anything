# Fragmento de contexto del lenguaje HTML

## Conceptos clave

- **Elementos semánticos:** main, nav, header, footer, article y section para estructurar el contenido con significado.
- **Estructura del documento:** DOCTYPE html, html, head y body forman el esqueleto de la página.
- **Formularios:** form, input, select y textarea recogen datos con atributos de validación.
- **Accesibilidad:** atributos aria-*, role, texto alt y marcado semántico para lectores de pantalla.
- **Meta tags:** meta para viewport, charset, descripción, Open Graph y metadatos SEO.
- **Carga de scripts y estilos:** script, link y style incorporan JavaScript y CSS.
- **Atributos de datos:** atributos data-* para almacenar datos específicos de cada elemento.
- **Sintaxis de plantillas:** sintaxis propia del framework, como {{ }} para Jinja/Django y <%= %> para ERB.
- **Web Components:** template, slot y Custom Elements para componentes reutilizables encapsulados.

## Patrones de archivos

- index.html: punto de entrada de la aplicación o shell de una SPA.
- *.html y *.htm: páginas HTML estáticas.
- templates/**/*.html: plantillas de servidor para Django, Jinja2 o Go.
- public/index.html: documento raíz de una SPA con React o Vue.
- *.ejs, *.hbs y *.pug: archivos de motores de plantillas.

## Patrones de relaciones

- Los archivos HTML dependen de los archivos JavaScript y CSS que incorporan mediante script y link.
- Las plantillas HTML dependen del código de servidor que las renderiza.
- Los puntos de entrada HTML son destinos de despliegue para sistemas de compilación y servidores web.
- Los archivos HTML se relacionan con los componentes o rutas que representan.

## Estilo de resumen

> "Shell de una aplicación de página única con metadatos viewport, reset CSS y punto de montaje de React."
>
> "Plantilla renderizada en servidor con navegación, área de contenido y pie de página mediante herencia de plantillas Django."
>
> "Página de aterrizaje estática con diseño adaptable, formulario e integraciones de scripts de terceros."
