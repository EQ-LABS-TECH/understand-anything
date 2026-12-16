# Anexo del framework Express

> Se incorpora a los prompts file-analyzer y architecture-analyzer cuando se detecta Express.
> No debe utilizarse como prompt independiente: siempre se añade a la plantilla base.

## Estructura de proyectos Express

Al analizar un proyecto Express, aplica estas convenciones además de las reglas de análisis generales.

### Roles canónicos de archivos

| Archivo / patrón | Función | Tags |
|---|---|---|
| app.js, app.ts | Punto de entrada de aplicación: crea Express, monta middleware y rutas | entry-point, config |
| server.js, server.ts, index.js, index.ts | Inicialización del servidor HTTP; puede importar app | entry-point, config |
| routes/*.js, routes/*.ts | Definiciones de rutas que vinculan métodos HTTP y paths con handlers | api-handler, routing |
| controllers/*.js, controllers/*.ts | Handlers que procesan peticiones, coordinan servicios y devuelven respuestas | api-handler, service |
| models/*.js, models/*.ts | Modelos de datos: esquemas Mongoose, modelos Sequelize o definiciones simples | data-model |
| middleware/*.js, middleware/*.ts | Funciones middleware de autenticación, logging, validación y errores | middleware |
| services/*.js, services/*.ts | Lógica de negocio desacoplada de la capa HTTP | service |
| db/*.js, db/*.ts, database/*.js | Conexión y configuración de base de datos | data-model, config |
| config/*.js, config/*.ts | Configuración de aplicación, variables de entorno y feature flags | config |
| validators/*.js, validators/*.ts | Esquemas de validación de peticiones, por ejemplo Joi, Zod o express-validator | validation, utility |
| utils/*.js, utils/*.ts | Funciones utilitarias compartidas | utility |
| tests/*.js, test/*.js, __tests__/*.js | Pruebas unitarias y de integración | test |

### Patrones de relaciones

**Montaje de rutas:** cuando app.use('/api/users', usersRouter) monta un router, crea relaciones depends_on desde la aplicación principal hacia el módulo router. Representan el árbol de enrutamiento HTTP.

**Cadena de middleware:** cuando app.use(cors()), app.use(authMiddleware) o router.use(validate) registra middleware, crea relaciones middleware desde la aplicación o router hacia la función correspondiente. El orden de registro determina el orden de ejecución.

**Llamadas de controller a service:** cuando un controller importa e invoca una función de servicio, crea relaciones depends_on desde el controller hacia el servicio. Representa la separación entre HTTP y lógica de negocio.

**Relaciones entre modelos:** cuando los modelos se referencian mediante ref de Mongoose o asociaciones Sequelize, crea relaciones depends_on entre archivos de modelo y describe el tipo de relación.

### Capas arquitectónicas de Express

| ID de capa | Nombre | Contenido |
|---|---|---|
| layer:api | API | routes/, controllers/ y validadores de peticiones |
| layer:data | Datos | models/, db/, migraciones y seeders |
| layer:service | Servicios | services/ y módulos de lógica de negocio |
| layer:middleware | Middleware | middleware/, handlers de error, autenticación y logging |
| layer:config | Configuración | app.js, config/, entorno y server.js |
| layer:utility | Utilidades | utils/, helpers/ y funciones puras compartidas |
| layer:test | Pruebas | tests/, __tests__/, *.test.js y *.spec.js |

### Patrones relevantes para languageLesson

- **Cadena middleware (req, res, next):** Express procesa peticiones mediante una canalización; cada middleware recibe request, response y next() para transferir el control.
- **Middleware de errores con cuatro parámetros:** la firma (err, req, res, next) captura errores y debe registrarse después de las rutas para actuar como handler global.
- **Modularidad de Router:** express.Router() crea handlers modulares que se montan en la aplicación principal con distintos prefijos.
- **Patrón MVC:** las aplicaciones suelen separar Models (datos), Views (formato de respuesta) y Controllers (peticiones).
- **Parseo y validación del body:** express.json(), express.urlencoded() y validadores como Joi, Zod o express-validator se aplican como middleware antes de las rutas.
