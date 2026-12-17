# Fragmento de contexto del lenguaje Go

## Conceptos clave

- **Goroutines:** funciones concurrentes ligeras que se inician con la palabra clave go.
- **Channels:** canales tipados para comunicación y sincronización entre goroutines.
- **Interfaces:** contratos satisfechos implícitamente; no se requiere una palabra clave implements.
- **Struct embedding:** mecanismo de composición que promueve campos y métodos.
- **Gestión de errores:** valores error devueltos explícitamente en lugar de excepciones.
- **Defer/panic/recover:** limpieza diferida, errores irrecuperables y mecanismo de recuperación.
- **Slices y arrays:** los arrays tienen tamaño fijo; los slices son vistas dinámicas respaldadas por arrays.
- **Punteros:** tipos explícitos para semántica de paso por referencia, sin aritmética de punteros.
- **Propagación de contexto:** context.Context transporta deadlines, cancelación y valores asociados a la petición.
- **Funciones init:** init() de paquete se ejecuta automáticamente antes de main() para preparar el entorno.

## Patrones de importación

- import "package": importa un paquete.
- import alias "package": importa un paquete con alias para evitar conflictos de nombres.
- import ( ... ): bloque agrupado; suele ordenar biblioteca estándar, dependencias externas y paquetes internos.
- import _ "package": importación en blanco utilizada solo por sus efectos secundarios, por ejemplo, registrar un driver.

## Patrones de archivos

- *_test.go: pruebas del mismo paquete o del paquete _test para pruebas de caja negra.
- cmd/: paquetes main que contienen puntos de entrada de binarios.
- internal/: paquetes que solo puede importar el módulo padre; el compilador aplica esta restricción.
- pkg/: paquetes de biblioteca pública, por convención.
- go.mod: definición del módulo y versiones de dependencias.
- go.sum: checksums criptográficos de dependencias.

## Frameworks habituales

- **Gin:** framework HTTP de alto rendimiento con middleware.
- **Echo:** framework web minimalista con middleware integrado.
- **Fiber:** framework inspirado en Express y construido sobre fasthttp.
- **Chi:** router HTTP ligero y componible.
- **GORM:** ORM con asociaciones, hooks y migraciones.

## Estilo de notas de lenguaje

> Una implementación satisface io.Reader de forma implícita: no necesita una declaración explícita, solo los métodos requeridos. Cualquier tipo con Read([]byte) (int, error) puede utilizarse donde se espera io.Reader.
>
> El directorio internal/ aplica encapsulación a nivel del compilador e impide que paquetes externos importen detalles de implementación; es una restricción más fuerte que una convención de nombres.
