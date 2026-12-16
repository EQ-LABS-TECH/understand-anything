# Fragmento de contexto del lenguaje PHP

## Conceptos clave

- **Namespaces:** organizan el código y evitan colisiones de nombres mediante rutas separadas por barra invertida.
- **Traits:** mecanismo de reutilización horizontal para compartir métodos entre clases no relacionadas.
- **Declaraciones de tipos:** tipos de parámetros, retorno y propiedades; escalares, uniones e intersecciones.
- **Attributes (PHP 8+):** anotaciones nativas de metadatos que sustituyen configuraciones basadas en docblocks.
- **Enums (PHP 8.1+):** enumeraciones de primera clase con métodos e implementación de interfaces.
- **Fibers:** primitivas ligeras de concurrencia cooperativa para E/S no bloqueante.
- **Closures y funciones anónimas:** funciones de primera clase con use explícito para capturar variables.
- **Magic methods:** métodos especiales como __construct, __get, __set y __call que definen el comportamiento de objetos.
- **Inyección de dependencias:** inyección por constructor administrada por contenedores compatibles con PSR-11.
- **Middleware:** patrón de canalización de petición/respuesta central en frameworks PHP modernos.

## Patrones de importación

- use Namespace\ClassName: importa una clase mediante su nombre completo.
- use Namespace\ClassName as Alias: importa una clase con alias para evitar conflictos.
- namespace App\Http\Controllers: declara el namespace del archivo actual.
- use function Namespace\functionName: importa una función con namespace.

## Patrones de archivos

- composer.json: gestión de dependencias y configuración de autoload PSR-4.
- index.php: punto de entrada web o front controller.
- artisan: punto de entrada CLI de Laravel para comandos y migraciones.
- routes/: archivos de definición de rutas, como web.php y api.php en Laravel.
- PSR-4: mapea prefijos de namespace a rutas de directorios.

## Frameworks habituales

- **Laravel:** framework completo con ORM Eloquent, plantillas Blade y colas.
- **Symfony:** framework basado en componentes que impulsa muchos proyectos y bibliotecas PHP.
- **WordPress:** plataforma CMS con arquitectura de plugins basada en hooks.
- **Slim:** microframework para APIs y aplicaciones pequeñas.
- **CodeIgniter:** framework MVC ligero con configuración mínima.

## Estilo de notas de lenguaje

> Utiliza el atributo PHP 8 #[Route('/api/users')] para declarar el mapeo de rutas en métodos de controladores. Los atributos sustituyen el patrón anterior de anotaciones docblock y proporcionan metadatos nativos que las herramientas pueden inspeccionar.
>
> El autoload PSR-4 de composer.json mapea App\ a src/, de modo que App\Http\Controllers\UserController se carga desde src/Http/Controllers/UserController.php.
