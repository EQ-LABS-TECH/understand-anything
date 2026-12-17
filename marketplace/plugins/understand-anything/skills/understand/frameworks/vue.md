# Anexo del framework Vue

> Se incorpora a los prompts file-analyzer y architecture-analyzer cuando se detecta Vue.
> No debe utilizarse como prompt independiente: siempre se añade a la plantilla base.

## Estructura de proyectos Vue

Al analizar un proyecto Vue, aplica estas convenciones además de las reglas de análisis generales.

### Roles canónicos de archivos

| Archivo / patrón | Función | Tags |
|---|---|---|
| src/App.vue | Componente raíz que monta el layout y router view | entry-point, ui |
| src/main.ts, src/main.js | Bootstrap: crea la app Vue, registra plugins y la monta en el DOM | entry-point, config |
| components/*.vue, components/**/*.vue | Componentes de interfaz reutilizables | ui |
| views/*.vue, pages/*.vue | Componentes de página asociados a rutas | ui, routing |
| composables/*.ts, composables/*.js | Funciones composable con lógica de estado reutilizable de Composition API | service, utility |
| store/*.ts, stores/*.ts | Módulos de estado Pinia o Vuex | service, state |
| router/*.ts, router/index.ts | Configuración Vue Router, rutas y navigation guards | config, routing |
| plugins/*.ts, plugins/*.js | Registro de plugins Vue como i18n o autenticación | config |
| utils/*.ts, helpers/*.ts | Funciones utilitarias puras | utility |
| types/*.ts, types/*.d.ts | Definiciones de tipos e interfaces TypeScript | type-definition |
| api/*.ts, services/*.ts | Clientes API y lógica de obtención de datos | service |
| directives/*.ts | Directivas Vue personalizadas | utility |
| tests/*.spec.ts, __tests__/*.spec.ts | Pruebas unitarias y de integración | test |

### Patrones de relaciones

**Padre e hijo de componentes:** cuando un componente padre utiliza un componente hijo en su template, crea relaciones contains desde el padre hacia el hijo. Las referencias de template y el uso de slots también indican composición.

**Uso de composables:** cuando un componente o composable importa e invoca una función useX, crea relaciones depends_on desde el consumidor hacia el módulo composable.

**Acciones y getters de stores:** cuando componentes o composables importan y utilizan un store Pinia (useXStore()), crea relaciones depends_on desde el consumidor hacia el store. Registra también dependencias entre stores.

**Mapeo de rutas:** cuando router/index.ts vincula paths con componentes de vista, crea relaciones configures desde el router hacia cada vista. Los navigation guards añaden relaciones similares a middleware.

**Registro de plugins:** cuando main.ts llama app.use(plugin), crea relaciones configures desde el bootstrap hacia cada plugin.

### Capas arquitectónicas de Vue

| ID de capa | Nombre | Contenido |
|---|---|---|
| layer:ui | Interfaz | components/, views/, pages/ y componentes de layout |
| layer:service | Servicios | composables/, store/, stores/, api/ y services/ |
| layer:config | Configuración | router/, plugins/, main.ts, App.vue y archivos de configuración |
| layer:utility | Utilidades | utils/, helpers/, directives/ y funciones puras |
| layer:test | Pruebas | tests/, __tests__/ y *.spec.ts |

### Patrones relevantes para languageLesson

- **Composition API frente a Options API:** Vue moderno favorece setup() y <script setup> con composables, en lugar de la separación data/methods/computed de Options API.
- **Pinia para estado:** los stores Pinia proporcionan estado modular y tipado con actions y getters; cada store es independiente y puede depender de otros.
- **Vue Router y navigation guards:** beforeEach, beforeEnter y afterEach actúan como middleware de transiciones y se utilizan para autenticación y precarga de datos.
- **Single-file components (.vue):** cada archivo encapsula template, script y style; <script setup> es la forma concisa recomendada.
- **Refs y propiedades computed:** ref() y reactive() crean estado reactivo; computed() deriva valores que se actualizan automáticamente.
- **Provide/inject:** provide() e inject() pasan valores por el árbol de componentes sin prop drilling y crean dependencias implícitas que deben reflejarse como relaciones.
