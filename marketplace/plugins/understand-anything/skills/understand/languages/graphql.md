# Fragmento de contexto del lenguaje GraphQL

## Conceptos clave

- **Sistema de tipos:** esquema fuertemente tipado que define el contrato de la API mediante escalares, objetos, enumeraciones y uniones.
- **Queries:** operaciones de lectura que seleccionan campos concretos y evitan la sobreobtención de datos.
- **Mutations:** operaciones de escritura para crear, actualizar y eliminar datos.
- **Subscriptions:** envío de datos en tiempo real, normalmente mediante conexiones WebSocket.
- **Resolvers:** funciones que vinculan campos del esquema con fuentes de datos como bases de datos, APIs o cachés.
- **Fragments:** selecciones de campos reutilizables que reducen duplicación entre operaciones.
- **Directives:** @deprecated, @include y @skip para metadatos y selección condicional de campos.
- **Input types:** palabra clave input para definir argumentos complejos de mutations.
- **Interfaces y unions:** tipos polimórficos que comparten campos entre distintos tipos de objeto.
- **Schema stitching y federation:** composición de varios servicios GraphQL en un grafo unificado.

## Patrones de archivos

- schema.graphql y *.graphql: archivos de definición de esquema.
- *.gql: extensión alternativa para archivos GraphQL.
- schema/*.graphql: esquemas separados por dominio, por ejemplo users.graphql y orders.graphql.
- *.resolvers.ts y *.resolvers.js: implementaciones de resolvers en TypeScript o JavaScript.
- codegen.yml: configuración de GraphQL Code Generator.

## Patrones de relaciones

- Los archivos de esquema GraphQL definen el contrato que implementa el código de resolvers para queries y mutations.
- Las definiciones de tipos generan relaciones entre tipos conectados por referencias de campos.
- Los esquemas definen el contrato consumido por los archivos de queries y mutations del cliente.
- La configuración de codegen configura la canalización de generación de código a partir del esquema.

## Estilo de resumen

> "Esquema GraphQL que define N tipos, M queries y K mutations para la API de gestión de usuarios."
>
> "Esquema de API con definiciones de productos, pedidos y procesamiento de pagos con paginación."
>
> "Esquema de subscriptions que habilita notificaciones en tiempo real para cambios de estado de pedidos."
