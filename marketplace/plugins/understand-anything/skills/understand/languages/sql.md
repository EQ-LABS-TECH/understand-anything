# Fragmento de contexto del lenguaje SQL

## Conceptos clave

- **DDL (definición de datos):** CREATE TABLE, ALTER TABLE y DROP TABLE para gestionar esquemas.
- **DML (manipulación de datos):** SELECT, INSERT, UPDATE y DELETE para operar sobre datos.
- **Normalización:** organización de tablas para reducir redundancia mediante relaciones 1NF, 2NF y 3NF.
- **Claves foráneas:** restricciones REFERENCES que imponen integridad referencial entre tablas.
- **Índices:** CREATE INDEX para optimizar consultas sobre columnas consultadas con frecuencia.
- **Migraciones:** cambios de esquema numerados y secuenciales que se aplican en orden y se versionan.
- **Transacciones:** BEGIN, COMMIT y ROLLBACK para operaciones atómicas de varias sentencias.
- **Vistas:** consultas con nombre (CREATE VIEW) que proporcionan tablas virtuales para joins complejos.
- **Procedimientos almacenados:** funciones del servidor que encapsulan lógica de negocio en la base de datos.
- **Restricciones:** NOT NULL, UNIQUE, CHECK y DEFAULT para reglas de integridad de datos.

## Patrones de archivos

- migrations/*.sql: migraciones numeradas, por ejemplo 001_create_users.sql y 002_add_orders.sql.
- schema.sql: definición completa del esquema, a menudo generada desde migraciones.
- seeds/*.sql: datos iniciales para desarrollo y pruebas.
- *.up.sql y *.down.sql: pares de migraciones reversibles; up aplica y down revierte.
- init.sql: script de inicialización de base de datos para Docker o una instalación nueva.
- procedures/*.sql: definiciones de procedimientos almacenados.

## Patrones de relaciones

- Los archivos de migración SQL migran las tablas que crean o modifican.
- Los archivos de definición de esquema definen el esquema para los modelos ORM o el código de acceso a datos.
- Las definiciones de tablas crean relaciones related implícitas entre tablas conectadas por claves foráneas.
- Los archivos seed dependen de las migraciones que crean las tablas que pueblan.

## Estilo de resumen

> "Migración de base de datos que crea la tabla users con columnas de correo electrónico, nombre y autenticación."
>
> "Definición de esquema con N tablas para gestión de usuarios, pedidos y procesamiento de pagos."
>
> "Datos iniciales que pueblan N tablas con fixtures de desarrollo para pruebas."
