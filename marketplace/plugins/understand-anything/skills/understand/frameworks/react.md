# Anexo del framework React

> Se incorpora a los prompts file-analyzer y architecture-analyzer cuando se detecta React.
> No debe utilizarse como prompt independiente: siempre se añade a la plantilla base.

## Estructura de proyectos React

Al analizar un proyecto React, aplica estas convenciones además de las reglas de análisis generales.

### Roles canónicos de archivos

| Archivo / patrón | Función | Tags |
|---|---|---|
| src/App.tsx | Componente raíz que monta providers, router y layout principal | entry-point, ui |
| components/*.tsx, components/**/*.tsx | Componentes de interfaz reutilizables | ui |
| hooks/*.ts, hooks/*.tsx | Hooks personalizados que encapsulan lógica con estado reutilizable | service, utility |
| contexts/*.tsx, context/*.tsx | Providers y consumidores React Context para compartir estado en el árbol | service, state |
| pages/*.tsx, views/*.tsx | Componentes de página asociados a rutas | ui, routing |
| utils/*.ts, helpers/*.ts | Funciones puras de formato, validación y transformación | utility |
| types/*.ts, types/*.d.ts | Definiciones de tipos e interfaces TypeScript | type-definition |
| services/*.ts, api/*.ts | Funciones cliente de API y obtención de datos | service |
| store/*.ts, slices/*.ts | Gestión de estado con Redux, Zustand u otros | service, state |
| constants/*.ts | Constantes y enumeraciones globales | config |
| __tests__/*.tsx, *.test.tsx, *.spec.tsx | Pruebas unitarias y de integración | test |

### Patrones de relaciones

**Composición de componentes:** cuando un componente padre renderiza un componente hijo en el JSX de retorno, crea relaciones contains desde el padre hacia el hijo. Representan la jerarquía del árbol de componentes.

**Uso de hooks:** cuando un componente o hook importa e invoca un hook personalizado (useX), crea relaciones depends_on desde el consumidor hacia el módulo del hook.

**Provider y consumer de Context:** cuando un provider envuelve componentes, crea relaciones publishes desde el provider hacia la definición del contexto. Cuando un componente utiliza useContext o un hook de contexto, crea relaciones subscribes desde el consumidor hacia el contexto.

**Cadenas de props drilling:** cuando props atraviesan varias capas sin utilizarse, crea relaciones depends_on a lo largo de la cadena para mostrar la profundidad del acoplamiento.

### Capas arquitectónicas de React

| ID de capa | Nombre | Contenido |
|---|---|---|
| layer:ui | Interfaz | components/, pages/, views/ y componentes de layout |
| layer:service | Servicios | hooks/, contexts/, services/, api/ y store/ |
| layer:types | Tipos | types/ e interfaces TypeScript compartidas |
| layer:utility | Utilidades | utils/, helpers/ y funciones puras |
| layer:config | Configuración | App.tsx, router, providers y constantes |
| layer:test | Pruebas | __tests__/, *.test.tsx y *.spec.tsx |

### Patrones relevantes para languageLesson

- **Composición sobre herencia:** React favorece componer componentes mediante props y children en lugar de jerarquías de herencia de clases.
- **Hooks personalizados para lógica reutilizable:** los hooks con prefijo use extraen lógica con estado en módulos compartidos sin cambiar el árbol de componentes.
- **React.memo para rendimiento:** los componentes envueltos con React.memo omiten renderizados cuando las props no cambian; indica rutas sensibles al rendimiento.
- **Componentes controlados y no controlados:** los controlados derivan estado de props; los no controlados gestionan estado interno mediante refs.
- **Render props:** componentes que aceptan una función como children o render prop para delegar decisiones de renderizado al consumidor.
