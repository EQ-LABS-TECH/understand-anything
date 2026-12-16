# Fragmento de contexto del lenguaje Ruby

## Conceptos clave

- **Blocks, Procs y lambdas:** objetos invocables de primera clase; los blocks son implícitos, mientras que Procs y lambdas son explícitos.
- **Mixins (include/extend):** comparten comportamiento entre clases mediante módulos, sin herencia.
- **Metaprogramación:** definición dinámica de métodos (define_method) e interceptación (method_missing).
- **Duck typing:** los objetos se definen por lo que pueden hacer, no por su clase.
- **DSLs:** lenguajes específicos de dominio construidos con blocks y metaprogramación, por ejemplo las rutas de Rails.
- **Monkey patching:** reapertura de clases existentes para añadir o modificar métodos en ejecución.
- **Symbols:** cadenas inmutables e internadas (:name) utilizadas como identificadores y claves de hash.
- **Open classes:** cualquier clase puede reabrirse y ampliarse en cualquier punto del programa.
- **Módulo Enumerable:** mixin que proporciona métodos de colección como map, select y reduce a cualquier clase que implemente each.

## Patrones de importación

- require 'gem_name': carga una gem o un módulo de la biblioteca estándar.
- require_relative './file': carga un archivo relativo al directorio del archivo actual.
- load 'file.rb': carga y vuelve a ejecutar un archivo; a diferencia de require, no lo almacena en caché.
- autoload :ClassName, 'path': carga una constante de forma diferida en su primera referencia.

## Patrones de archivos

- Gemfile: declaraciones de dependencias gestionadas por Bundler.
- Rakefile: definiciones de tareas, equivalente a make en Ruby.
- spec/: directorio de pruebas RSpec con convención *_spec.rb.
- test/: directorio Minitest con convención test_*.rb o *_test.rb.
- config.ru: punto de entrada de una aplicación Rack para servidores web.
- lib/: directorio principal del código fuente por convención.

## Frameworks habituales

- **Rails:** framework web completo basado en convención sobre configuración.
- **Sinatra:** DSL mínimo para crear aplicaciones web con rapidez.
- **RSpec:** framework de pruebas orientado a comportamiento con DSL expresivo.
- **Sidekiq:** procesamiento de tareas en segundo plano mediante colas respaldadas por Redis.
- **Grape:** microframework Ruby para APIs REST.

## Estilo de notas de lenguaje

> Utiliza method_missing para delegar dinámicamente el acceso a atributos al objeto modelo envuelto. Cuando el decorador no encuentra un método, la llamada pasa al modelo y permite delegación transparente sin métodos de reenvío explícitos.
>
> Rails depende en gran medida de la convención sobre configuración: la ubicación de archivos en app/models/, app/controllers/, etc. determina su comportamiento sin registro explícito.
