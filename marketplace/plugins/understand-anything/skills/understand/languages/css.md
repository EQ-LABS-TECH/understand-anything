# Fragmento de contexto del lenguaje CSS

## Conceptos clave

- **Selectores:** selección de elementos, clases (.name), IDs (#name), atributos ([attr]) y pseudoclases (:hover).
- **Especificidad:** prioridad de la cascada: estilos inline, ID, clase y elemento.
- **Modelo de caja:** dimensiones de margin, border, padding y content que determinan el tamaño del elemento.
- **Flexbox:** display: flex con justify-content y align-items para layouts unidimensionales.
- **Grid:** display: grid con grid-template-columns/rows para layouts bidimensionales.
- **Propiedades personalizadas (variables):** --name: value y var(--name) para reutilizar tokens de diseño.
- **Media queries:** @media (max-width: ...) para puntos de quiebre de diseño adaptable.
- **Funciones de SCSS/Sass:** anidamiento, variables $, @mixin, @include, @extend, @use y @forward.
- **CSS Modules:** nombres de clase con ámbito local (.module.css) para evitar colisiones globales.
- **Capas de cascada:** @layer para controlar explícitamente el orden de la cascada.

## Patrones de archivos

- *.css: hojas de estilo CSS estándar.
- *.scss / *.sass: archivos de preprocesador Sass/SCSS.
- *.less: archivos del preprocesador Less.
- *.module.css / *.module.scss: CSS Modules con estilos de ámbito local.
- globals.css / reset.css / normalize.css: estilos base globales.
- tailwind.config.js: configuración de Tailwind CSS (aunque sea un archivo JavaScript).
- variables.scss / _variables.scss: definiciones de tokens de diseño.

## Patrones de relaciones

- Los archivos CSS se relacionan con los archivos HTML o componentes que los importan para aplicar estilos.
- Los parciales SCSS (_*.scss) son dependencias de la hoja principal que los incorpora mediante @use.
- Los archivos que definen variables CSS se relacionan con las hojas de estilo que las referencian.
- Los CSS Modules se relacionan con los componentes que los importan.

## Estilo de resumen

> "Hoja de estilos global que define propiedades CSS personalizadas para la paleta de colores y tipografía del sistema de diseño."
>
> "Estilos de layout adaptable con flexbox y grid para el dashboard en tres puntos de quiebre."
>
> "Parcial SCSS que define mixins compartidos para espaciado, sombras y puntos de quiebre de media queries."
