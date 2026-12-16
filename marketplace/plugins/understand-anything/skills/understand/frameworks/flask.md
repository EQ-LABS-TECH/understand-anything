# Anexo del framework Flask

> Se incorpora a los prompts file-analyzer y architecture-analyzer cuando se detecta Flask.
> No debe utilizarse como prompt independiente: siempre se añade a la plantilla base.

## Estructura de proyectos Flask

Al analizar un proyecto Flask, aplica estas convenciones además de las reglas de análisis generales.

### Roles canónicos de archivos

| Archivo / patrón | Función | Tags |
|---|---|---|
| app.py, __init__.py en un paquete app | Factory create_app() o instancia directa Flask(__name__) | entry-point, config |
| run.py, wsgi.py | Punto de entrada del servidor de desarrollo o producción | entry-point, config |
| */views.py, */routes.py | Handlers de ruta con @app.route o @blueprint.route | api-handler, routing |
| */blueprints/*.py, */api/*.py | Módulos Blueprint que agrupan rutas por funcionalidad | api-handler, routing |
| */models.py | Modelos SQLAlchemy u otros modelos ORM | data-model |
| */forms.py | Clases de formulario WTForms | validation, ui |
| */schemas.py | Esquemas de serialización Marshmallow | serialization, type-definition |
| */config.py | Clases de configuración, como DevelopmentConfig y ProductionConfig | config |
| */extensions.py | Inicialización de extensiones Flask, como SQLAlchemy y LoginManager | config, singleton |
| */decorators.py | Decoradores de ruta personalizados para autenticación y rate limiting | middleware, utility |
| */utils.py, */helpers.py | Funciones utilitarias compartidas | utility |
| */templates/**/*.html | Plantillas Jinja2 | ui |
| */static/ | Archivos CSS, JS y recursos | assets |
| */tests/*.py, test_*.py | Pruebas pytest o unittest | test |

### Patrones de relaciones

**Registro de blueprints:** cuando app.register_blueprint(bp, url_prefix='/api') aparece en la factory, crea relaciones depends_on desde la factory hacia cada módulo Blueprint.

**Acoplamiento de extensiones:** cuando una vista importa extensiones, por ejemplo db o login_manager desde extensions.py, crea relaciones imports para mostrar qué vistas dependen de cada extensión.

**Hooks before/after request:** cuando @app.before_request o @blueprint.before_request decora una función, crea relaciones middleware desde esa función hacia la app o blueprint a la que se conecta.

### Capas arquitectónicas de Flask

| ID de capa | Nombre | Contenido |
|---|---|---|
| layer:api | API | Archivos de rutas Blueprint y funciones de vista |
| layer:data | Datos | models.py y migraciones de base de datos |
| layer:service | Servicios | Módulos de negocio, schemas.py y clases de servicio |
| layer:ui | Interfaz | templates/, forms.py y static/ |
| layer:config | Configuración | Factory app.py, config.py y extensions.py |
| layer:middleware | Middleware | decorators.py y hooks before/after request |
| layer:test | Pruebas | Archivos de prueba y conftest.py |

### Patrones relevantes para languageLesson

- **Patrón application factory:** create_app() permite varias instancias de aplicación, por ejemplo para pruebas, y retrasa la inicialización de extensiones para evitar imports circulares.
- **Modularidad de Blueprint:** los Blueprints agrupan rutas, plantillas y recursos estáticos relacionados; se registran con un prefijo URL y pueden probarse de forma independiente.
- **Protocolo de extensiones Flask:** las extensiones suelen utilizar init_app(app) para inicialización diferida; el objeto se crea globalmente y se vincula después a una instancia de aplicación.
