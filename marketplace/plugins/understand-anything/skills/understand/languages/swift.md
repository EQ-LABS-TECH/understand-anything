# Fragmento de contexto del lenguaje Swift

## Conceptos clave

- **Optionals y optional chaining:** Type? envuelve valores que pueden ser nil; ?. permite encadenar accesos seguros.
- **Protocols y protocol extensions:** definen contratos con implementaciones predeterminadas mediante extensiones.
- **Tipos por valor y por referencia:** structs y enums son tipos por valor; classes son tipos por referencia.
- **Closures:** bloques autocontenidos que capturan el contexto circundante.
- **Property wrappers:** @State, @Binding y @Published encapsulan la lógica de almacenamiento de propiedades.
- **Result builders:** @ViewBuilder y @resultBuilder permiten sintaxis DSL declarativa.
- **Actors y concurrencia estructurada:** los tipos actor aíslan datos; async let y TaskGroup estructuran tareas concurrentes.
- **Genéricos:** parámetros de tipo con cláusulas where y restricciones de tipos asociados.
- **Enums con valores asociados:** cada case puede transportar una carga tipada distinta.
- **Extensions:** añaden métodos, propiedades calculadas y conformidad a protocolos a tipos existentes.

## Patrones de importación

- import Foundation: biblioteca base con tipos de datos, colecciones y networking.
- import UIKit: framework de interfaz iOS con arquitectura tradicional de view controllers.
- import SwiftUI: framework declarativo de interfaz con gestión reactiva de estado.
- @testable import ModuleName: importa con acceso a miembros internos para pruebas unitarias.

## Patrones de archivos

- Package.swift: manifiesto de Swift Package Manager con targets y dependencias.
- *.xcodeproj y *.xcworkspace: configuración de proyectos y workspaces de Xcode.
- AppDelegate.swift: punto de entrada del ciclo de vida de una aplicación UIKit.
- App.swift: punto de entrada SwiftUI mediante @main.
- Tests/: directorio de targets de pruebas según las convenciones SPM o Xcode.

## Frameworks habituales

- **SwiftUI:** framework declarativo de interfaz con flujo reactivo de datos.
- **UIKit:** framework imperativo que utiliza view controllers y Auto Layout.
- **Vapor:** framework web de servidor en Swift con soporte asíncrono.
- **Combine:** framework reactivo para procesar valores a lo largo del tiempo.
- **Core Data:** framework de persistencia y grafos de objetos.

## Estilo de notas de lenguaje

> Utiliza el property wrapper @Published para notificar automáticamente a las vistas SwiftUI de los cambios de estado. Cuando cambia el valor envuelto, el wrapper activa objectWillChange en el ObservableObject contenedor y provoca que las vistas dependientes se vuelvan a renderizar.
>
> Las protocol extensions proporcionan implementaciones predeterminadas, por lo que un tipo puede conformar un protocolo sin declarar el cuerpo de un método cuando la implementación predeterminada es suficiente.
