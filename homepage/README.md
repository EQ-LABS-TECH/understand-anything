# Sitio web de Understand Anything

Sitio estático del proyecto Understand Anything, construido con Astro.

## Estructura

~~~text
homepage/
├── public/
├── src/
│   ├── components/
│   └── pages/
└── package.json
~~~

El sitio se publica como página estática del proyecto EQ-LABS-TECH/understand-anything. Mantén la navegación, los enlaces al repositorio y las instrucciones de instalación alineados con este repositorio.

## Diseño vigente

La página se compone, en este orden, de navegación, hero, problema, muestra del dashboard, vídeo comunitario, funciones, instalación y pie de página. El orden se define en [index.astro](src/pages/index.astro).

El sistema visual vigente se define en [global.css](src/styles/global.css):

| Token | Valor | Uso |
| --- | --- | --- |
| `--bg` | `#f8f8fd` | Fondo principal claro. |
| `--surface` | `rgba(255, 255, 255, 0.78)` | Superficies translúcidas. |
| `--surface-strong` | `#ffffff` | Superficies opacas. |
| `--border` | `#e8e1ff` | Bordes principales. |
| `--accent` | `#582be8` | Acento violeta. |
| `--text` | `#0f1020` | Texto principal. |
| `--text-muted` | `#7e7893` | Texto secundario. |

La tipografía utiliza pilas del sistema operativo: `system-ui` para interfaz y contenido, y `ui-monospace` para código. La homepage no autoaloja ni publica archivos de fuentes de terceros. Las animaciones de entrada usan `IntersectionObserver` y la hoja global contempla `prefers-reduced-motion`. Los componentes pueden definir estilos locales adicionales.

El diseño oscuro/dorado y las fuentes DM Serif Display, Inter y JetBrains Mono del plan heredado de marzo de 2026 ya no corresponden al sitio actual. No deben reutilizarse como guía visual.

## Comandos

Ejecuta estos comandos desde la raíz del repositorio:

| Comando | Acción |
| :-- | :-- |
| pnpm --filter homepage dev | Inicia el servidor local de desarrollo. |
| pnpm --filter homepage build | Compila el sitio estático. |
| pnpm --filter homepage preview | Previsualiza el sitio compilado. |
