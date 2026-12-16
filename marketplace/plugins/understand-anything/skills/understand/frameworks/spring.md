# Anexo del framework Spring Boot

> Se incorpora a los prompts file-analyzer y architecture-analyzer cuando se detecta Spring Boot.
> No debe utilizarse como prompt independiente: siempre se añade a la plantilla base.

## Estructura de proyectos Spring Boot

Al analizar un proyecto Spring Boot, aplica estas convenciones además de las reglas de análisis generales.

### Roles canónicos de archivos

| Archivo / patrón | Función | Tags |
|---|---|---|
| *Application.java, *Application.kt | Punto de entrada con clase @SpringBootApplication y método main() | entry-point, config |
| *Controller.java, *RestController.java | Controllers REST que gestionan HTTP y delegan en servicios | api-handler |
| *Service.java | Interfaces de servicio que definen contratos de operaciones de negocio | service |
| *ServiceImpl.java | Implementaciones de servicio con lógica de negocio | service |
| *Repository.java | Repositorios Spring Data que extienden JpaRepository o CrudRepository | data-model |
| *Entity.java | Entidades JPA asociadas a tablas mediante @Entity | data-model |
| *DTO.java, *Request.java, *Response.java | Objetos de transferencia para payloads de petición/respuesta | type-definition |
| *Config.java, *Configuration.java | Clases de configuración con beans @Configuration, seguridad y web | config |
| *Filter.java | Filtros Servlet que interceptan peticiones antes de los controllers | middleware |
| *Interceptor.java | Interceptores que procesan antes/después de métodos de controller | middleware |
| *Advice.java, *ExceptionHandler.java | Advice global para gestión de excepciones y respuestas | middleware |
| *Mapper.java | Mapeadores entre entidades y DTOs, por ejemplo MapStruct o ModelMapper | utility |
| application.yml, application.properties | Configuración de perfiles, datasource y servidor | config |
| *Test.java, *Tests.java, *IT.java | Pruebas unitarias y de integración | test |

### Patrones de relaciones

**Inyección @Autowired:** cuando una clase inyecta una dependencia mediante @Autowired, constructor injection o @Inject, crea relaciones depends_on desde el consumidor hacia el bean inyectado. La inyección por constructor es preferida en Spring moderno.

**Cadena Controller-Service-Repository:** la cadena canónica es @RestController → @Service → @Repository. Crea relaciones depends_on a lo largo de ella para mostrar la arquitectura por capas.

**Relaciones @Entity:** cuando las entidades definen @OneToMany, @ManyToOne, @OneToOne o @ManyToMany, crea relaciones depends_on entre clases e indica tipo y dirección.

**Definiciones de beans @Configuration:** cuando una clase @Configuration define métodos @Bean, crea relaciones configures desde la configuración hacia los tipos que produce. Esos beans pueden inyectarse en la aplicación.

### Capas arquitectónicas de Spring Boot

| ID de capa | Nombre | Contenido |
|---|---|---|
| layer:api | API | *Controller.java, endpoints REST y documentación API |
| layer:service | Servicios | *Service.java, *ServiceImpl.java y lógica de negocio |
| layer:data | Datos | *Repository.java, *Entity.java, mapeos JPA y migraciones |
| layer:types | Tipos | *DTO.java, *Request.java, *Response.java y value objects |
| layer:config | Configuración | *Configuration.java, application.yml, seguridad y *Application.java |
| layer:middleware | Middleware | *Filter.java, *Interceptor.java, *Advice.java y filtros de seguridad |
| layer:test | Pruebas | *Test.java, *Tests.java, *IT.java y configuración de pruebas |

### Patrones relevantes para languageLesson

- **Inyección por constructor:** Spring favorece inyección por constructor frente a @Autowired en campos; hace explícitas las dependencias, permite inmutabilidad y simplifica pruebas.
- **Arquitectura por capas:** los controllers gestionan HTTP, los services contienen lógica de negocio y los repositories gestionan persistencia.
- **Cadena de filtros Spring Security:** la seguridad se implementa mediante filtros Servlet; beans SecurityFilterChain configuran autenticación, autorización, CORS y CSRF.
- **Ciclo de vida de entidades JPA:** las entidades transitan por estados transient, managed, detached y removed; es esencial para seguir el flujo de datos.
- **AOP para aspectos transversales:** clases @Aspect con @Before, @After y @Around inyectan comportamiento en join points, por ejemplo logging, transacciones (@Transactional) y caché (@Cacheable).
