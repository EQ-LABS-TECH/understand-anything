# Fragmento de contexto del lenguaje Python

## Conceptos clave

- **Decorators:** funciones que envuelven otras funciones o clases mediante la sintaxis @decorator.
- **List y dict comprehensions:** sintaxis concisa para crear colecciones a partir de iterables.
- **Generators y yield:** iteradores diferidos que utilizan yield para procesar datos con eficiencia de memoria.
- **Context managers:** sentencia with para gestionar recursos mediante __enter__ y __exit__.
- **Type hints y módulo typing:** anotaciones estáticas opcionales para herramientas y documentación.
- **Dunder methods:** métodos especiales como __init__, __repr__ y __eq__ que definen el comportamiento de objetos.
- **Metaclasses:** clases que definen cómo se crean otras clases; type es la metaclase predeterminada.
- **Dataclasses:** decorador @dataclass que genera código repetitivo a partir de anotaciones de campos.
- **Protocols:** subtipado estructural mediante typing.Protocol para interfaces seguras con duck typing.
- **Descriptors:** objetos que definen __get__, __set__ y __delete__ para personalizar el acceso a atributos.
- **Async/await con asyncio:** concurrencia cooperativa mediante coroutines y un event loop.

## Patrones de importación

- from module import name: importa un nombre concreto de un módulo.
- import module: importa el módulo completo y accede mediante module.name.
- from package.module import name: importación absoluta desde un paquete anidado.
- from . import relative: importación relativa dentro de un paquete.

## Patrones de archivos

- __init__.py: inicializador de paquete; puede reexportar la API pública.
- __main__.py: punto de entrada de paquete al ejecutarlo con python -m package.
- conftest.py: fixtures y hooks compartidos de pytest, descubiertos automáticamente.
- setup.py y pyproject.toml: configuración del proyecto y metadatos de compilación.
- requirements.txt: lista de dependencias fijadas.

## Frameworks habituales

- **Django:** framework web completo con ORM, administración y herramientas integradas.
- **FastAPI:** framework moderno y asíncrono para APIs con documentación OpenAPI automática.
- **Flask:** microframework WSGI ligero para aplicaciones web.
- **SQLAlchemy:** toolkit SQL y ORM con patrón unit of work.
- **Celery:** cola distribuida para procesamiento de tareas en segundo plano.
- **Pydantic:** validación de datos y gestión de configuración mediante anotaciones de tipos.

## Estilo de notas de lenguaje

> El decorador @dataclass genera automáticamente __init__, __repr__ y __eq__ a partir de las anotaciones de campos. Reduce el código repetitivo y mantiene legible la definición de la clase.
>
> Cuando __init__.py reexporta símbolos, actúa como superficie de API pública del paquete: los consumidores importan desde el paquete en lugar de acceder a módulos internos.
