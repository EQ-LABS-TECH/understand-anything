# Fragmento de contexto del lenguaje YAML

## Conceptos clave

- **Anidamiento por indentación:** estructura sensible a espacios (solo espacios, no tabuladores) que define jerarquías.
- **Anchors y aliases:** &anchor define un bloque reutilizable y *anchor lo referencia para evitar duplicación.
- **Merge keys:** <<: *anchor incorpora el contenido de un anchor en el mapping actual.
- **Cadenas multilínea:** el bloque literal (|) conserva saltos de línea; el bloque plegado (>) une líneas.
- **Separadores de documentos:** --- inicia un documento y ... lo termina; permite streams con varios documentos.
- **Tags y tipos:** !!str, !!int y !!bool declaran tipos explícitos; existen tags personalizados para tipos de aplicación.
- **Flow style:** sintaxis inline similar a JSON, como {key: value} y [item1, item2], para notación compacta.
- **Sustitución de variables de entorno:** patrones ${VAR} utilizados en docker-compose y configuraciones de CI.

## Patrones de archivos

- docker-compose.yml y docker-compose.yaml: definición de aplicaciones Docker con varios contenedores.
- .github/workflows/*.yml: definiciones de workflows CI/CD de GitHub Actions.
- .gitlab-ci.yml: configuración de pipelines GitLab CI/CD.
- kubernetes/*.yaml y k8s/*.yaml: manifiestos de recursos Kubernetes.
- *.config.yaml: archivos de configuración de aplicaciones.
- mkdocs.yml: configuración de sitios de documentación MkDocs.
- serverless.yml: configuración de Serverless Framework.

## Patrones de relaciones

- Los archivos YAML configuran los módulos de código que controlan; por ejemplo, los ajustes de base de datos afectan a la capa de datos.
- Los archivos YAML de CI/CD activan pipelines de compilación y despliegue.
- Los archivos docker-compose despliegan servicios y dependen de los Dockerfiles.
- Los archivos Kubernetes despliegan y aprovisionan servicios de aplicación.

## Estilo de resumen

> "Configuración Docker Compose que define N servicios con redes, volúmenes y comprobaciones de salud."
>
> "Workflow de GitHub Actions que ejecuta pruebas en push y despliega a producción después de integrar cambios en main."
>
> "Manifiesto de despliegue Kubernetes con N réplicas, límites de recursos y sondas de disponibilidad."
