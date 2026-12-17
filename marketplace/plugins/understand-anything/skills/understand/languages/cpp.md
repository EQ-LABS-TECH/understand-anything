# Fragmento de contexto del lenguaje C++

## Conceptos clave

- **Plantillas:** plantillas de funciones, clases y parámetros variádicos para polimorfismo genérico en tiempo de compilación.
- **RAII:** adquisición de recursos durante la inicialización; vincula la vida del recurso al ámbito del objeto.
- **Punteros inteligentes:** unique_ptr (propiedad exclusiva), shared_ptr (conteo de referencias) y weak_ptr (referencia no propietaria).
- **Semántica de movimiento:** referencias rvalue (&&) y std::move para transferir recursos de forma eficiente.
- **Sobrecarga de operadores:** define el comportamiento de operadores para tipos definidos por el usuario.
- **Funciones virtuales y vtable:** polimorfismo en tiempo de ejecución mediante tablas de despacho de métodos virtuales.
- **Namespaces:** organizan símbolos y evitan colisiones de nombres entre unidades de traducción.
- **Constexpr:** evaluación de funciones y variables en tiempo de compilación.
- **Expresiones lambda:** funciones anónimas con listas de captura que forman cierres.
- **Contenedores y algoritmos STL:** contenedores estándar (vector, map, set) y algoritmos genéricos.
- **Concepts (C++20):** restricciones con nombre para parámetros de plantilla que sustituyen patrones SFINAE.

## Patrones de importación

- #include <system_header>: incluye encabezados de la biblioteca estándar o del sistema.
- #include "local_header.h": incluye encabezados locales del proyecto.
- using namespace std: incorpora todos los nombres de std al ámbito; evita usarlo en encabezados.
- using std::vector: incorpora selectivamente nombres concretos.

## Patrones de archivos

- .h / .hpp: encabezados con declaraciones, plantillas y definiciones inline.
- .cpp / .cc: archivos de implementación con definiciones de funciones y datos estáticos.
- CMakeLists.txt: configuración del sistema de compilación CMake.
- Makefile: reglas y objetivos de compilación Make.
- main.cpp: punto de entrada del programa que contiene int main().

## Frameworks habituales

- **Qt:** framework multiplataforma con mecanismo de señales y slots.
- **Boost:** colección amplia de bibliotecas portables revisadas por pares.
- **Catch2:** framework de pruebas header-only con sintaxis BDD.
- **Google Test:** framework de pruebas con fixtures, aserciones y mocks.
- **gRPC:** framework RPC de alto rendimiento para comunicación entre servicios.

## Estilo de notas de lenguaje

> Utiliza std::unique_ptr<T> para gestionar la propiedad mediante RAII y garantizar la liberación determinista al salir del ámbito. El puntero único no se puede copiar, solo mover; así la transferencia de propiedad es explícita y se evitan liberaciones dobles.
>
> La separación entre encabezado e implementación (.h/.cpp) controla los límites de compilación: cambiar un .cpp solo recompila esa unidad de traducción, no todos los archivos que incluyen su encabezado.
