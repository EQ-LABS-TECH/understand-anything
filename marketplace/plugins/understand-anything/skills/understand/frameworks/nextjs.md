# Anexo del framework Next.js

> Se incorpora a los prompts file-analyzer y architecture-analyzer cuando se detecta Next.js.
> No debe utilizarse como prompt independiente: siempre se añade a la plantilla base.

## Estructura de proyectos Next.js

Al analizar un proyecto Next.js, aplica estas convenciones además de las reglas de análisis generales.

### Roles canónicos de archivos

| Archivo / patrón | Función | Tags |
|---|---|---|
| app/layout.tsx | Layout raíz que envuelve las páginas, define el shell HTML y los providers globales | entry-point, config, ui |
| app/page.tsx | Componente de página raíz que se renderiza en / | ui, routing |
| app/**/page.tsx | Componentes de página; la ruta del archivo determina la URL | ui, routing |
| app/**/layout.tsx | Layouts anidados que envuelven rutas hijas con interfaz compartida | ui, config |
| app/**/loading.tsx | Interfaz de carga mostrada como fallback Suspense durante transiciones | ui |
| app/**/error.tsx | Error boundary que captura errores del segmento de ruta | ui |
| app/**/not-found.tsx | Interfaz 404 mostrada cuando se invoca notFound() | ui |
| app/api/**/route.ts | Handlers de rutas API con funciones de endpoint (GET, POST, etc.) | api-handler |
| middleware.ts | Middleware Edge que intercepta peticiones antes de llegar a las rutas | middleware |
| lib/*.ts, lib/**/*.ts | Utilidades de servidor, acceso a datos y lógica de negocio compartida | service |
| components/*.tsx, components/**/*.tsx | Componentes de interfaz reutilizables | ui |
| next.config.js, next.config.mjs, next.config.ts | Configuración Next.js: redirects, rewrites, entorno y overrides de webpack | config |
| actions/*.ts, app/**/actions.ts | Server Actions: funciones de mutación de servidor invocables desde el cliente | service, api-handler |

### Patrones de relaciones

**Anidamiento de layouts:** cuando app/foo/layout.tsx envuelve app/foo/page.tsx y app/foo/bar/page.tsx, crea relaciones contains desde el layout hacia las páginas que envuelve. Los layouts se componen según la jerarquía del sistema de archivos.

**Handlers de rutas API:** cuando route.ts exporta funciones con nombre (GET, POST, PUT, DELETE), crea relaciones desde los componentes o server actions consumidores hacia el handler, según las llamadas fetch.

**Límite entre componentes de servidor y cliente:** los archivos que comienzan con la directiva "use client" son Client Components. Los demás componentes de app/ son Server Components por defecto. Crea relaciones depends_on que crucen este límite y descríbelo en la relación.

**Rutas paralelas:** cuando aparecen patrones app/@slot/page.tsx, crea relaciones contains desde el layout padre hacia cada slot paralelo. Se renderizan simultáneamente en el mismo layout.

**Grupos de rutas:** los directorios entre paréntesis, como (group), organizan rutas sin modificar la URL. Indícalo en la descripción del nodo.

### Capas arquitectónicas de Next.js

| ID de capa | Nombre | Contenido |
|---|---|---|
| layer:ui | Interfaz | app/**/page.tsx, app/**/layout.tsx, components/ y límites loading/error |
| layer:api | API | app/api/**/route.ts y handlers de rutas API |
| layer:service | Servicios | lib/, server actions y utilidades de obtención de datos |
| layer:middleware | Middleware | middleware.ts y funciones Edge |
| layer:config | Configuración | next.config.*, layout raíz, tailwind.config.* y configuración de entorno |
| layer:test | Pruebas | __tests__/, *.test.tsx, *.spec.tsx y e2e/ |

### Patrones relevantes para languageLesson

- **Server Components por defecto:** los componentes de app/ son Server Components; no se envía JavaScript al cliente salvo que se declare "use client".
- **Server Actions para mutaciones:** las funciones marcadas con "use server" pueden invocarse desde componentes cliente y sustituyen rutas API tradicionales para formularios y mutaciones.
- **Convenciones de archivos App Router:** archivos especiales page, layout, loading, error, not-found y route definen comportamiento por convención de nombres dentro del router del sistema de archivos.
- **ISR y generación estática:** generateStaticParams prerenderiza páginas durante build; las estrategias de revalidación controlan la vigencia de caché.
- **Rutas paralelas e interceptadas:** directorios @slot habilitan renderizado paralelo; prefijos (.) permiten interceptar rutas para patrones como modales.
