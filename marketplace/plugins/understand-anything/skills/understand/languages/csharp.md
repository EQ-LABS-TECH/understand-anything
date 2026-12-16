# Fragmento de contexto del lenguaje C#

## Conceptos clave

- **Consultas LINQ:** consultas integradas en el lenguaje mediante sintaxis de métodos (.Where().Select()) o sintaxis de consulta.
- **Async/await con Task:** modelo de programación asíncrona que devuelve Task<T> para operaciones de E/S no bloqueantes.
- **Genéricos y restricciones:** parámetros de tipo con cláusulas where T : class, IDisposable.
- **Propiedades (get/set):** sintaxis de propiedades con campos de respaldo, propiedades automáticas e inicialización restringida.
- **Delegados y eventos:** referencias a funciones con seguridad de tipos; los eventos implementan el patrón publicador-suscriptor.
- **Atributos:** anotaciones de metadatos ([HttpGet], [Authorize]) para configuración declarativa.
- **Tipos de referencia anulables:** seguridad frente a null verificada por el compilador mediante anotaciones ? (C# 8+).
- **Pattern matching:** expresiones is y switch con patrones de tipo, propiedad y relación.
- **Records y setters init-only:** tipos de referencia inmutables con semántica de igualdad por valor (C# 9+).
- **Inyección de dependencias integrada:** contenedor DI de ASP.NET Core mediante IServiceCollection.

## Patrones de importación

- using System.Collections.Generic: importa un namespace para acceder a sus tipos sin calificar.
- using static System.Math: importa miembros estáticos para invocarlos directamente.
- global using: aplica directivas using a todo el proyecto (C# 10).
- using Alias = Namespace.Type: crea un alias de tipo para desambiguar.

## Patrones de archivos

- *.csproj: archivo de proyecto MSBuild con objetivos, paquetes y propiedades de compilación.
- *.sln: solución de Visual Studio que agrupa varios proyectos.
- Program.cs: punto de entrada de la aplicación (sentencias de nivel superior en .NET 6+).
- Startup.cs: configuración de servicios y middleware (patrón anterior de ASP.NET Core).
- appsettings.json: configuración jerárquica de la aplicación.

## Frameworks habituales

- **ASP.NET Core:** framework web multiplataforma para APIs, MVC y Razor Pages.
- **Entity Framework:** ORM con LINQ-to-SQL, migraciones y seguimiento de cambios.
- **Blazor:** framework de interfaz por componentes que utiliza C# en lugar de JavaScript.
- **MAUI:** interfaz nativa multiplataforma para dispositivos móviles y escritorio.
- **xUnit:** framework moderno de pruebas con theories, facts e inyección de dependencias.

## Estilo de notas de lenguaje

> Utiliza la sintaxis de métodos LINQ .Where().Select() para componer una canalización de consultas sobre una colección. Las operaciones LINQ se evalúan de forma diferida: la consulta se ejecuta al enumerar los resultados, lo que permite componer operaciones sin asignaciones intermedias.
>
> El contenedor DI integrado de ASP.NET Core registra servicios en Program.cs y los resuelve mediante inyección por constructor, siguiendo el patrón de raíz de composición.
