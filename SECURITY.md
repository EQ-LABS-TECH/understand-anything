# Informar vulnerabilidades de seguridad

Gracias por ayudar a proteger Understand Anything mediante la divulgación responsable de vulnerabilidades.

## Canal de reporte

Utiliza el mecanismo de reporte privado de vulnerabilidades de GitHub para este repositorio: [guía de GitHub para reportar vulnerabilidades de forma privada](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing/privately-reporting-a-security-vulnerability).

Si el reporte privado no está disponible, abre una incidencia ordinaria con el título security: descripción breve, sin incluir detalles de explotación. Los mantenedores indicarán un canal privado para continuar.

## Información que debe incluirse

- Descripción del problema y su impacto potencial.
- Pasos mínimos para reproducirlo; no es necesario aportar una prueba de concepto completa.
- Versiones afectadas, si se conocen.
- Indicación de si deseas recibir reconocimiento por el reporte.

## Qué esperar

- Acuse de recibo inicial en un plazo razonable.
- Evaluación del impacto y definición de una corrección o mitigación.
- Coordinación de la divulgación cuando estén implicadas dependencias o terceros.
- Reconocimiento público después de publicar la corrección, si así lo deseas.

## Áreas de seguridad relevantes

Se consideran especialmente relevantes los problemas que puedan afectar a:

- Ejecución de código o comandos durante el análisis de un proyecto no confiable.
- Lectura o escritura de archivos fuera de los límites autorizados del proyecto.
- Exposición de contenido de archivos mediante el dashboard, MCP u otras interfaces.
- Interpretación insegura de JSON, metadatos o contenido generado por modelos.
- Uso indebido de credenciales, tokens o permisos de las plataformas integradas.
- Integridad de paquetes, manifiestos, instaladores y artefactos distribuidos.

## Alcance y evaluación

Cada reporte se evaluará según el componente afectado, la versión, los permisos necesarios, la interacción del usuario y el impacto demostrable. No se descartará un reporte únicamente porque requiera condiciones específicas del entorno; esas condiciones formarán parte del análisis de riesgo.

No publiques detalles de explotación en incidencias públicas antes de coordinar la divulgación con los mantenedores.
