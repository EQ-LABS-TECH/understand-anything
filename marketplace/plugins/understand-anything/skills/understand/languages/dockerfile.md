# Fragmento de contexto del lenguaje Dockerfile

## Conceptos clave

- **Compilaciones multietapa:** varias instrucciones FROM separan las etapas de compilación y ejecución y reducen el tamaño de la imagen.
- **Caché de capas:** cada instrucción crea una capa; ordena las instrucciones desde las que cambian menos hasta las que cambian con mayor frecuencia para aprovechar la caché.
- **Imágenes base:** FROM image:tag selecciona la imagen inicial; prefiere variantes slim o alpine cuando sean adecuadas.
- **COPY frente a ADD:** COPY incorpora archivos locales y es la opción preferida; ADD admite URLs y extracción de archivos tar.
- **Argumentos de compilación:** ARG define variables de compilación y ENV variables de entorno en ejecución.
- **Comprobaciones de salud:** HEALTHCHECK define verificaciones de disponibilidad del contenedor.
- **ENTRYPOINT frente a CMD:** ENTRYPOINT establece el ejecutable y CMD proporciona argumentos predeterminados.
- **Permisos de usuario:** USER permite ejecutar el proceso como usuario no privilegiado.
- **Patrones de exclusión:** .dockerignore excluye archivos del contexto de compilación, de forma similar a .gitignore.

## Patrones de archivos

- Dockerfile: definición principal de la imagen de contenedor, normalmente en la raíz del proyecto.
- Dockerfile.dev / Dockerfile.prod: Dockerfiles específicos por entorno.
- docker-compose.yml: orquestación de aplicaciones con varios contenedores.
- docker-compose.override.yml: ajustes locales de desarrollo.
- .dockerignore: patrones de exclusión del contexto de compilación.

## Patrones de relaciones

- Dockerfile despliega el punto de entrada de la aplicación que empaqueta mediante COPY y CMD.
- docker-compose depende de los Dockerfiles que referencia para construir sus servicios.
- Dockerfile depende de manifiestos de paquetes (package.json, requirements.txt) que copia para instalar dependencias.
- Los servicios de docker-compose se relacionan entre sí cuando se despliegan conjuntamente.

## Estilo de resumen

> "Compilación Docker multietapa que produce una imagen mínima de Node.js para producción."
>
> "Configuración de Docker Compose que orquesta varios servicios con redes compartidas y volúmenes persistentes."
>
> "Dockerfile de desarrollo con recarga en caliente y volúmenes de código fuente montados."
