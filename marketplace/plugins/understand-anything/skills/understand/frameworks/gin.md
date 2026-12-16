# Anexo del framework Gin (Go)

> Se incorpora a los prompts file-analyzer y architecture-analyzer cuando se detecta Gin.
> No debe utilizarse como prompt independiente: siempre se añade a la plantilla base.

## Estructura de proyectos Gin

Al analizar un proyecto Gin, aplica estas convenciones además de las reglas de análisis generales.

### Roles canónicos de archivos

| Archivo / patrón | Función | Tags |
|---|---|---|
| main.go | Punto de entrada que inicializa Gin, registra rutas e inicia el servidor | entry-point, config |
| cmd/*.go, cmd/**/*.go | Puntos de entrada CLI para varios binarios | entry-point, config |
| handlers/*.go, handler/*.go | Handlers HTTP que procesan peticiones mediante gin.Context | api-handler |
| controllers/*.go, controller/*.go | Controllers, nombre alternativo para handlers HTTP | api-handler |
| routes/*.go, router/*.go | Definiciones de rutas y grupos de rutas | routing, config |
| models/*.go, model/*.go | Modelos de datos definidos como structs | data-model |
| middleware/*.go | Middleware de autenticación, logging, CORS y rate limiting | middleware |
| services/*.go, service/*.go | Lógica de negocio desacoplada de HTTP | service |
| repository/*.go, repo/*.go | Acceso a datos, consultas y persistencia | data-model, service |
| config/*.go, config.go | Configuración, carga de entorno y structs | config |
| dto/*.go | Objetos de transferencia de datos para peticiones y respuestas | type-definition |
| utils/*.go, pkg/*.go | Paquetes de utilidades compartidas | utility |
| *_test.go | Pruebas unitarias y de integración | test |

### Patrones de relaciones

**Registro de grupos de rutas:** cuando r.Group("/api") crea un grupo y registra handlers, crea relaciones configures desde el archivo de rutas hacia cada handler. Los grupos organizan endpoints por prefijo y middleware compartido.

**Llamadas de handler a service:** cuando un handler llama a un método de servicio, crea relaciones depends_on desde el handler hacia el servicio.

**Llamadas de service a repository:** cuando un servicio llama a un método del repositorio, crea relaciones depends_on desde el servicio hacia el repositorio y representa la abstracción de acceso a datos.

**Cadena de middleware:** cuando r.Use(middleware) o un grupo aplica middleware, crea relaciones middleware desde el router o grupo hacia la función middleware. El orden de registro determina el orden de ejecución.

### Capas arquitectónicas de Gin

| ID de capa | Nombre | Contenido |
|---|---|---|
| layer:api | API | handlers/, controllers/ y funciones HTTP |
| layer:data | Datos | models/, repository/, acceso a base de datos y migraciones |
| layer:service | Servicios | services/ y lógica de negocio |
| layer:middleware | Middleware | middleware/, autenticación, logging y rate limiting |
| layer:config | Configuración | main.go, routes/, config/ y configuración de entorno |
| layer:utility | Utilidades | utils/, pkg/ y helpers compartidos |
| layer:test | Pruebas | *_test.go, fixtures y helpers de prueba |

### Patrones relevantes para languageLesson

- **Handlers con gin.Context:** cada handler recibe *gin.Context, que proporciona parseo de peticiones (c.Bind, c.Param, c.Query), escritura de respuestas (c.JSON, c.HTML) y control de flujo (c.Abort, c.Next).
- **Cadena middleware con c.Next():** middleware llama a c.Next() para transferir el control; el código anterior se ejecuta antes del handler y el posterior después.
- **Grupos de rutas para APIs modulares:** r.Group("/v1") crea subrouters con su propio middleware y facilita versionado y control de acceso.
- **Inyección de dependencias mediante constructores:** Go no tiene un framework DI integrado; las dependencias se pasan como parámetros a constructores, por ejemplo NewUserHandler(userService), y se almacenan en campos de structs.
- **Diseño basado en interfaces:** servicios y repositorios se definen como interfaces; los handlers dependen de ellas y las pruebas pueden utilizar mocks.
- **Gestión de errores con gin.Error:** Gin acumula errores mediante c.Error(err); el middleware puede inspeccionar c.Errors después de ejecutar el handler para centralizar logs y formato de respuesta.
