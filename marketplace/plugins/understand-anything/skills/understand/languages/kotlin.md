# Fragmento de contexto del lenguaje Kotlin

## Conceptos clave

- **Coroutines y Flow:** concurrencia estructurada mediante funciones suspend; Flow representa flujos reactivos.
- **Data classes:** generan automáticamente equals, hashCode, toString, copy y desestructuración.
- **Sealed classes e interfaces:** jerarquías restringidas que permiten expresiones when exhaustivas.
- **Extension functions:** añaden métodos a clases existentes sin herencia ni wrappers.
- **Seguridad frente a null:** operadores ?. (llamada segura), !! (aserción no nula) y ?: (Elvis) para valores predeterminados.
- **Delegación con by:** delega la implementación de una interfaz o el acceso a una propiedad en otro objeto.
- **DSL builders:** sintaxis lambda-with-receiver para construir DSL con seguridad de tipos.
- **Funciones inline y tipos reified:** inline evita el coste de las lambdas; reified permite acceder al tipo en ejecución.
- **Companion objects:** singleton con nombre o anónimo asociado a una clase, como alternativa a miembros estáticos.
- **Scope functions:** let, run, apply, also y with para configurar y transformar objetos de forma concisa.

## Patrones de importación

- import package.ClassName: importa una clase concreta.
- import package.*: importa todas las declaraciones de un paquete.
- import package.function as alias: importa una función con alias para resolver conflictos de nombres.

## Patrones de archivos

- build.gradle.kts: script de compilación Gradle con DSL de Kotlin.
- Application.kt: punto de entrada de una aplicación Spring Boot o Ktor.
- src/main/kotlin/: raíz de fuentes según las convenciones Gradle.
- src/test/kotlin/: raíz de pruebas con estructura de paquetes correspondiente.
- settings.gradle.kts: configuración de proyectos con varios módulos.

## Frameworks habituales

- **Spring Boot para Kotlin:** soporte orientado a Kotlin con coroutines y extensiones DSL.
- **Ktor:** framework web asíncrono nativo de Kotlin, desarrollado por JetBrains.
- **Jetpack Compose:** toolkit declarativo para Android mediante funciones composable.
- **Exposed:** framework SQL ligero con DSL tipado y patrones DAO.
- **Koin:** framework pragmático de inyección de dependencias mediante DSL de Kotlin.

## Estilo de notas de lenguaje

> Utiliza una jerarquía sealed class con coincidencia when exhaustiva para gestionar todos los estados posibles de una respuesta de API. El compilador exige cubrir cada variante, elimina la necesidad de una rama else y detecta casos omitidos durante la compilación.
>
> Las extension functions permiten añadir utilidades como String.toSlug() sin modificar la clase original y hacen que la extensión esté disponible en el autocompletado del IDE.
