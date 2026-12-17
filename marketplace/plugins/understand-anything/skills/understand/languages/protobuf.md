# Fragmento de contexto del lenguaje Protocol Buffers

## Conceptos clave

- **Tipos message:** bloques message que definen datos estructurados mediante campos tipados y numerados.
- **Números de campo:** identificadores permanentes (1–536870911); nunca reutilices números eliminados para mantener compatibilidad hacia atrás.
- **Tipos escalares:** int32, int64, string, bytes, bool, float, double y otros.
- **Enums:** constantes enteras con nombre para valores categóricos.
- **Services:** bloques service que definen firmas de métodos RPC (Remote Procedure Call).
- **Oneof:** grupos de campos mutuamente excluyentes; solo puede establecerse uno.
- **Campos repeated:** palabra clave repeated para campos de lista o array.
- **Maps:** map<key_type, value_type> para campos de diccionario o hash.
- **Packages e imports:** organización de namespaces y referencias entre archivos.
- **Proto2 y Proto3:** Proto3, la versión actual, elimina la distinción required/optional y asigna valores predeterminados a todos los campos.

## Patrones de archivos

- *.proto: archivos de definición Protocol Buffers.
- proto/**/*.proto: definiciones organizadas por servicio o dominio.
- buf.yaml y buf.gen.yaml: configuración de Buf para linting y generación de código.
- *_pb2.py, *.pb.go y *_pb.ts: código generado que debe excluirse del análisis.

## Patrones de relaciones

- Los archivos Protobuf definen el esquema que implementan los handlers de servicios gRPC.
- Las referencias entre tipos de mensajes crean relaciones related entre archivos proto que comparten tipos.
- Las sentencias import de proto crean relaciones depends_on entre archivos proto.
- Los archivos de código generado dependen del archivo proto que los produce.

## Estilo de resumen

> "Definiciones Protocol Buffers con N tipos de mensaje y M servicios RPC en el dominio de autenticación de usuarios."
>
> "Tipos proto compartidos que definen sobres comunes de petición/respuesta y códigos de error."
>
> "Definición de servicio gRPC con N métodos para streaming de datos en tiempo real y procesamiento por lotes."
