# Fragmento de contexto del lenguaje Java

## Conceptos clave

- **Genéricos con borrado de tipos:** los tipos parametrizados se borran en tiempo de ejecución; la seguridad se comprueba en compilación.
- **Anotaciones:** marcadores de metadatos como @Override y @Autowired procesados en compilación o ejecución.
- **Interfaces y clases abstractas:** contratos con métodos predeterminados (Java 8+) e implementaciones parciales.
- **Streams API:** operaciones funcionales sobre colecciones, como filter, map y reduce.
- **Lambdas:** sintaxis concisa de funciones anónimas para interfaces funcionales.
- **Sealed classes:** jerarquías restringidas mediante subclases permitidas explícitamente (Java 17+).
- **Records:** portadores de datos inmutables con accessors, equals y hashCode generados automáticamente (Java 16+).
- **Inyección de dependencias:** patrón IoC central en Spring, mediante inyección por constructor, campo o método.
- **Excepciones checked y unchecked:** las checked deben declararse o capturarse; las unchecked extienden RuntimeException.
- **Optional:** contenedor de valores anulables que promueve un tratamiento explícito en lugar de comprobaciones directas de null.

## Patrones de importación

- import package.Class: importa una clase concreta.
- import package.*: importa las clases de un paquete mediante wildcard.
- import static package.Class.method: importa métodos o constantes estáticos para invocarlos directamente.

## Patrones de archivos

- src/main/java/: raíz de fuentes según la estructura estándar de Maven/Gradle.
- src/test/java/: raíz de pruebas con la estructura de paquetes correspondiente.
- pom.xml: configuración de proyecto y dependencias de Maven.
- build.gradle: script de compilación Gradle con DSL Groovy o Kotlin.
- Application.java: punto de entrada de Spring Boot con @SpringBootApplication.

## Frameworks habituales

- **Spring Boot:** framework opinado para aplicaciones Spring listas para producción.
- **Jakarta EE:** estándares empresariales de Java, anteriormente Java EE, para desarrollo de servidor.
- **Quarkus:** framework cloud-native optimizado para GraalVM y contenedores.
- **Micronaut:** framework de inyección de dependencias en compilación para microservicios y serverless.
- **Hibernate:** ORM que implementa la especificación JPA.

## Estilo de notas de lenguaje

> Utiliza @Autowired para inyección por constructor siguiendo el contenedor IoC de Spring. Se prefiere la inyección por constructor a la inyección por campo porque hace explícitas las dependencias y permite inmutabilidad.
>
> La estructura estándar de Maven (src/main/java y src/test/java) es una convención fuerte que la mayoría de herramientas de compilación e IDEs esperan por defecto.
