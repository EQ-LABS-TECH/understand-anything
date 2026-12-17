# Anexo del framework Django

> Se incorpora a los prompts file-analyzer y architecture-analyzer cuando se detecta Django.
> No debe utilizarse como prompt independiente: siempre se añade a la plantilla base.

## Estructura de proyectos Django

Al analizar un proyecto Django, aplica estas convenciones además de las reglas de análisis generales.

### Roles canónicos de archivos

| Archivo / patrón | Función | Tags |
|---|---|---|
| manage.py | Punto de entrada CLI para servidor de desarrollo, migraciones y comandos de gestión | entry-point, config |
| */settings.py, */settings/*.py | Configuración del proyecto: base de datos, apps instaladas y middleware | config |
| */urls.py | Enrutamiento URL: vincula patrones con vistas | api-handler, routing |
| */views.py, */views/*.py | Handlers de petición, basados en funciones o clases | api-handler, controller |
| */models.py, */models/*.py | Modelos ORM que se corresponden con tablas de base de datos | data-model |
| */serializers.py | Serializers DRF que convierten modelos a/desde JSON | serialization, api-handler |
| */forms.py | Formularios Django con lógica de validación y renderizado | validation, ui |
| */admin.py | Registros del sitio de administración | config |
| */signals.py | Handlers de señales y efectos secundarios ante eventos de modelos | event-handler |
| */tasks.py | Definiciones de tareas asíncronas Celery | service, event-handler |
| */middleware.py, */middleware/*.py | Clases middleware de petición/respuesta | middleware |
| */permissions.py | Clases de permisos DRF | middleware, validation |
| */filters.py | Backends de filtrado DRF | utility |
| */migrations/*.py | Migraciones de esquema autogeneradas; no resumir cada una por separado | config |
| */templates/**/*.html | Plantillas HTML de Django | ui |
| */templatetags/*.py | Filtros y tags personalizados de plantillas | utility |
| */management/commands/*.py | Comandos de gestión personalizados | config, entry-point |
| wsgi.py, asgi.py | Adaptadores de servidor WSGI/ASGI y puntos de entrada de producción | config, entry-point |
| */apps.py | Configuración de apps y hooks de inicio mediante AppConfig | config |
| */tests.py, */tests/*.py | Pruebas unitarias y de integración | test |

### Patrones de relaciones

**Grafo de enrutamiento URL:** crea relaciones calls desde nodos urls.py hacia sus vistas cuando path() o re_path() vinculan una ruta con una función o clase. Representan la cadena de enrutamiento HTTP.

**Conexión de señales:** cuando signals.py utiliza post_save.connect(handler, sender=Model) o @receiver(post_save, sender=Model), crea relaciones subscribes desde el handler a la clase del modelo y publishes desde el modelo hacia el handler para mostrar la dirección del disparador.

**Relaciones ORM:** cuando models.py define ForeignKey, OneToOneField o ManyToManyField, crea relaciones depends_on entre clases de modelos con una descripción del tipo y cardinalidad.

**Vinculación serializer-modelo:** cuando un serializer DRF declara model = MyModel en su clase Meta, crea una relación depends_on desde el serializer hacia el modelo.

**Vinculación vista-serializer:** cuando un ViewSet o APIView DRF referencia una clase serializer, crea una relación depends_on desde la vista hacia el serializer.

### Capas arquitectónicas de Django

| ID de capa | Nombre | Contenido |
|---|---|---|
| layer:api | API | views.py, serializers.py, urls.py, ViewSets y APIViews DRF |
| layer:data | Datos | models.py, migrations/ y utilidades de base de datos |
| layer:service | Servicios | signals.py, tasks.py, managers personalizados y módulos de servicio |
| layer:ui | Interfaz | templates/, forms.py y templatetags/ |
| layer:middleware | Middleware | middleware.py, permissions.py y backends de autenticación |
| layer:config | Configuración | settings.py, urls.py raíz, wsgi.py, asgi.py, apps.py y manage.py |
| layer:test | Pruebas | tests.py, directorios tests/ y conftest.py |

### Patrones relevantes para languageLesson

- **Modelos con lógica y vistas delgadas:** Django promueve la lógica de negocio en métodos de modelos y vistas delgadas como adaptadores HTTP.
- **Evaluación diferida del ORM:** los QuerySets no se evalúan hasta iterarse; se pueden encadenar filtros sin consultar inmediatamente la base de datos.
- **Class-based views:** mixins como LoginRequiredMixin y PermissionRequiredMixin componen comportamiento mediante herencia múltiple.
- **Antipatrón de señales:** las señales crean acoplamiento invisible; una señal de signals.py puede activarse por un save() ejecutado en cualquier parte del código.
- **Aislamiento de apps:** cada app de INSTALLED_APPS debería ser autocontenida y tener sus propios modelos, vistas, URLs y migraciones.
