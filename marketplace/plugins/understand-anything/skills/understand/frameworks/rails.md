# Anexo del framework Ruby on Rails

> Se incorpora a los prompts file-analyzer y architecture-analyzer cuando se detecta Rails.
> No debe utilizarse como prompt independiente: siempre se añade a la plantilla base.

## Estructura de proyectos Rails

Al analizar un proyecto Ruby on Rails, aplica estas convenciones además de las reglas de análisis generales.

### Roles canónicos de archivos

| Archivo / patrón | Función | Tags |
|---|---|---|
| config.ru | Punto de entrada Rack que inicia la aplicación Rails para el servidor web | entry-point |
| config/application.rb | Configuración de Rails, carga de gems y middleware | entry-point, config |
| app/controllers/*_controller.rb | Controllers que gestionan peticiones HTTP, coordinan modelos y renderizan respuestas | api-handler |
| app/controllers/concerns/*.rb | Concerns que comparten comportamiento de controllers mediante mixins | middleware, utility |
| app/models/*.rb | Modelos ActiveRecord asociados a tablas, validaciones y asociaciones | data-model |
| app/models/concerns/*.rb | Concerns que comparten comportamiento entre modelos | utility |
| app/views/**/*.erb, app/views/**/*.haml | Plantillas de vista HTML con Ruby embebido | ui |
| app/helpers/*_helper.rb | Helpers disponibles en las plantillas | utility |
| app/mailers/*_mailer.rb | Clases Action Mailer para enviar notificaciones por correo | service |
| app/jobs/*_job.rb | Clases Active Job para procesamiento en segundo plano | service |
| app/channels/*_channel.rb | Canales Action Cable para comunicación WebSocket | service |
| app/serializers/*_serializer.rb | Serializers API para formatear respuestas JSON | api-handler, utility |
| app/services/*.rb | Objetos de servicio que encapsulan lógica de negocio compleja | service |
| db/migrate/*.rb | Migraciones de base de datos versionadas por timestamp | config, data-model |
| db/schema.rb, db/structure.sql | Snapshot generado del esquema actual de base de datos | data-model, config |
| config/routes.rb | Definiciones de rutas que vinculan URLs con acciones de controllers | routing, config |
| config/initializers/*.rb | Inicializadores ejecutados al arrancar para configurar gems y servicios | config |
| lib/**/*.rb | Código de biblioteca: clases personalizadas, tareas Rake y extensiones | utility, service |
| spec/**/*_spec.rb, test/**/*_test.rb | Archivos de prueba RSpec o Minitest | test |

### Patrones de relaciones

**Mapeo de rutas a controllers:** cuando config/routes.rb define resources :users o get '/foo', to: 'bar#baz', crea relaciones configures desde el archivo de rutas hacia el controller correspondiente. Los recursos REST generan un conjunto de acciones.

**Asociaciones ActiveRecord:** cuando los modelos definen has_many, belongs_to, has_one o has_and_belongs_to_many, crea relaciones depends_on entre modelos y describe el tipo y dirección de asociación.

**Controller a modelo:** cuando un controller invoca métodos de modelo, como User.find o @post.save, crea relaciones depends_on desde el controller hacia el modelo.

**Callbacks:** cuando modelos o controllers utilizan before_action, after_save, before_validation u otros callbacks, registra relaciones similares a middleware. Los callbacks crean rutas de ejecución implícitas que no son visibles desde el punto de llamada.

### Capas arquitectónicas de Rails

| ID de capa | Nombre | Contenido |
|---|---|---|
| layer:api | API | app/controllers/, app/serializers/ y controllers específicos de API |
| layer:data | Datos | app/models/, db/migrate/ y db/schema.rb |
| layer:ui | Interfaz | app/views/, app/helpers/, app/assets/ y app/javascript/ |
| layer:service | Servicios | app/mailers/, app/jobs/, app/channels/, app/services/ y lib/ |
| layer:config | Configuración | config/routes.rb, config/initializers/, config/application.rb y config.ru |
| layer:middleware | Middleware | app/middleware/, concerns de controllers y middleware Rack |
| layer:test | Pruebas | spec/, test/, *.spec.rb y *_test.rb |

### Patrones relevantes para languageLesson

- **Convención sobre configuración:** Rails deriva rutas, nombres de tablas y ubicaciones de archivos de convenciones. UsersController se asocia con users_controller.rb, gestiona /users y consulta la tabla users.
- **Patrón ActiveRecord:** los modelos representan tablas; sus instancias representan filas y sus atributos representan columnas con conversión automática de tipos.
- **Concerns para comportamiento compartido:** módulos ActiveSupport::Concern se incluyen en modelos o controllers para compartir validaciones, scopes, callbacks y métodos.
- **Strong parameters:** params.require(:user).permit(:name, :email) limita atributos asignables; los controllers deben declarar explícitamente qué campos aceptan de la entrada del usuario.
- **Rutas de recursos REST:** resources :posts genera siete rutas CRUD estándar; Rails promueve que cada controller corresponda a un recurso.
- **Callbacks y observers:** before_save, after_create y otros callbacks insertan lógica en el ciclo de vida del objeto y crean rutas de ejecución implícitas difíciles de rastrear.
