# Anexo del framework FastAPI

> Se incorpora a los prompts file-analyzer y architecture-analyzer cuando se detecta FastAPI.
> No debe utilizarse como prompt independiente: siempre se añade a la plantilla base.

## Estructura de proyectos FastAPI

Al analizar un proyecto FastAPI, aplica estas convenciones además de las reglas de análisis generales.

### Roles canónicos de archivos

| Archivo / patrón | Función | Tags |
|---|---|---|
| main.py, app.py | Factory de aplicación que crea y configura la instancia FastAPI() | entry-point, config |
| */routers/*.py, */api/*.py | Módulos APIRouter que agrupan endpoints por dominio | api-handler, routing |
| */schemas.py, */schemas/*.py | Modelos Pydantic de petición/respuesta | type-definition, serialization |
| */models.py, */models/*.py | Modelos ORM SQLAlchemy u otros modelos de base de datos | data-model |
| */dependencies.py, */deps.py | Funciones proveedoras Depends() e inyección de lógica compartida | service, middleware |
| */crud.py, */repository.py | Capa de acceso a datos y operaciones CRUD | data-model, service |
| */database.py, */db.py | Motor, factoría de sesiones y gestión de conexiones | config, data-model |
| */config.py, */settings.py | Clases de configuración pydantic-settings o BaseSettings | config |
| */middleware.py | Clases middleware de Starlette | middleware |
| */exceptions.py | Excepciones personalizadas y handlers | utility |
| */security.py, */auth.py | Utilidades de autenticación: JWT, hash de contraseñas y OAuth | service, middleware |
| */tasks.py | Tareas en segundo plano o definiciones Celery | service, event-handler |
| */tests/*.py, test_*.py | Archivos de pruebas pytest | test |
| conftest.py | Fixtures y configuración pytest | test, config |

### Patrones de relaciones

**Cadena de inclusión de routers:** cuando app.include_router(some_router, prefix="/api") aparece en main.py o un agregador de routers, crea relaciones imports y depends_on desde la aplicación principal hacia cada router. Así se construye el grafo de URLs.

**Árbol de inyección de dependencias:** cuando una ruta u otro proveedor Depends() declara Depends(some_function), crea relaciones depends_on desde el llamador hacia el proveedor. Sigue las cadenas entre archivos, por ejemplo ruta → dependencia de autenticación → dependencia de sesión DB.

**Herencia de modelos Pydantic:** cuando un schema hereda de otro, por ejemplo UserCreate(UserBase), crea relaciones inherits entre los nodos de clases schema.

**Relaciones ORM:** cuando los modelos SQLAlchemy utilizan relationship() o ForeignKey, crea relaciones depends_on entre las clases de modelo.

**Vinculación CRUD-modelo:** cuando una función crud.py recibe un tipo de modelo o referencia directamente su clase, crea relaciones depends_on desde el archivo CRUD hacia el archivo del modelo.

### Capas arquitectónicas de FastAPI

| ID de capa | Nombre | Contenido |
|---|---|---|
| layer:api | API | Routers y endpoints con decoradores @router.get/post/... |
| layer:types | Tipos | Archivos de esquemas Pydantic y modelos de petición/respuesta |
| layer:service | Servicios | dependencies.py, crud.py y lógica de negocio |
| layer:data | Datos | Modelos ORM, database.py y migraciones |
| layer:config | Configuración | Factories main.py/app.py, settings.py y config.py |
| layer:middleware | Middleware | middleware.py, security.py, auth.py y handlers de excepción |
| layer:test | Pruebas | tests/ y conftest.py |

### Patrones relevantes para languageLesson

- **Inyección de dependencias como composición:** Depends() es un sistema DI de primera clase; una ruta puede declarar varias dependencias y cada una puede declarar otras, formando un árbol resuelto en cada petición.
- **Pydantic para validación:** los cuerpos, query params y path params se validan automáticamente; una entrada inválida genera 422 Unprocessable Entity antes de ejecutar el código de la ruta.
- **Endpoints asíncronos:** las rutas async def se ejecutan en el event loop; las rutas def se ejecutan en un threadpool. Mezclarlas incorrectamente puede afectar el rendimiento.
- **Orden de operaciones de ruta:** FastAPI compara rutas en orden de declaración; una ruta catch-all anterior puede ocultar una ruta específica.
