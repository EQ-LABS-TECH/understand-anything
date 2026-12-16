# Fragmento de contexto del lenguaje Scala

## Conceptos clave

- **Case classes:** portadores de datos inmutables con equals, hashCode, copy y soporte de pattern matching generados automáticamente.
- **Pattern matching:** expresiones match que desestructuran ADTs de forma exhaustiva; el compilador advierte sobre casos ausentes en jerarquías sealed.
- **Traits:** mixins de interfaz e implementación; permiten comportamiento apilable mediante linearization.
- **Implicits y given instances:** implicit en Scala 2 y given/using en Scala 3 proporcionan instancias de type classes y parámetros contextuales resueltos en compilación.
- **Type classes:** polimorfismo ad hoc mediante instancias implicit/given, por ejemplo Functor y Monad de Cats; busca parámetros de tipo F[_].
- **Higher-kinded types:** abstracción sobre constructores de tipos F[_], base de las definiciones de servicios tagless-final.
- **For-comprehensions:** sintaxis sobre cadenas flatMap/map; forma habitual de secuenciar efectos como IO, Future y Either.
- **Sistemas de efectos:** Cats Effect (IO, Resource, Fiber), ZIO y FS2 modelan efectos secundarios como valores componibles que se ejecutan en el límite de la aplicación.
- **Companion objects:** singleton asociado a una clase o trait que contiene factories, instancias de type classes y constructores ADT.
- **Jerarquías sealed (ADTs):** sealed trait con case classes/objects modela sumas cerradas; Scala 3 también ofrece enums.

## Patrones de importación

- import package.ClassName: importa un miembro concreto.
- import package.{A, B}: selector que importa varios miembros.
- import package._ (Scala 2) o import package.* (Scala 3): importación wildcard.
- import package.{Name => Alias} (Scala 2) o import package.Name as Alias (Scala 3): renombra al importar.
- import cats.syntax.all._: importa extensiones de sintaxis que habilitan métodos de extensión, habitual en código Typelevel.

## Patrones de archivos

- build.sbt: definición de compilación sbt; project/ contiene código de soporte.
- build.sc y build.mill: definición de compilación Mill.
- Main.scala y *App.scala: puntos de entrada; por ejemplo object ... extends IOApp para Cats Effect, extends App o @main en otros casos.
- package.scala: objeto de paquete con miembros a nivel de paquete, convención de Scala 2.
- src/main/scala/: raíz de fuentes según las convenciones sbt.
- src/test/scala/: raíz de pruebas; las especificaciones suelen terminar en *Spec.scala o *Suite.scala.

## Frameworks habituales

- **Cats Effect:** runtime funcional puro con IO, Resource y concurrencia basada en fibers.
- **ZIO:** sistema de efectos con errores tipados y entorno, mediante ZIO[R, E, A].
- **Akka/Pekko:** concurrencia basada en actores, streaming y clustering.
- **Play Framework:** framework web MVC de pila completa.
- **http4s:** servidor/cliente HTTP funcional construido sobre Cats Effect y FS2.
- **Spark:** procesamiento distribuido; busca transformaciones Dataset y DataFrame.

## Estilo de notas de lenguaje

> Define el servicio como un trait tagless-final UserRepo[F[_]] para que la misma lógica de negocio funcione con IO en producción y con un state monad en pruebas. Las instancias given/implicit del companion object conectan la implementación de producción.
>
> Utiliza un sealed trait Command con variantes case class y un intérprete que las evalúa de forma exhaustiva; el compilador señala comandos no gestionados cuando se añade una variante.
