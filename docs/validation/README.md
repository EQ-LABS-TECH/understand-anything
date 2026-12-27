# Evidencias de validación

Este directorio conserva informes y resultados de validación identificados según UA-STD-001.

## Informes

- [UA-VAL-001 — Informe de auditoría de evidencia de código fuente](UA-VAL-001_Informe_Auditoria_Evidencia_Fuente.md): registro histórico de la auditoría que motivó el reemplazo del modelo de evidencia incremental.
- [UA-VAL-002 — Informe de benchmark de Understand Anything en PR 587](UA-VAL-002_Informe_Benchmark_Understand_Anything_PR587.md): muestra histórica de medición determinista; no representa el rendimiento actual.
- [UA-VAL-003 — Registro de compatibilidad de plataformas de IA](UA-VAL-003_Registro_Compatibilidad_Plataformas_IA.md): matriz de evidencia documental, instalación, descubrimiento de Skills y validación funcional por host.
- [UA-VAL-004 — Informe de diagnóstico de build en Windows con esbuild](UA-VAL-004_Informe_Diagnostico_Build_Windows_Esbuild.md): evidencia de la incidencia de limpieza de temporales, diagnóstico investigado y workaround validado.
- [UA-VAL-005 — Informe de auditoría técnica integral del repositorio](UA-VAL-005_Informe_Auditoria_Tecnica_Integral.md): diagnóstico, hallazgos, riesgos y brechas de validación del commit auditado.

Los informes deben distinguir resultados realmente ejecutados, muestras históricas, simulaciones y validaciones pendientes. No se debe reutilizar una medición antigua como evidencia del estado actual.

## Seguimiento de remediación

La ejecución y validación de las correcciones derivadas de los hallazgos se gestiona por separado en [UA-IMP-005 — Plan de remediación técnica y validación de calidad](../engineering/plans/UA-IMP-005_Plan_Remediacion_Tecnica_Validacion_Calidad.md). UA-VAL-005 conserva el diagnóstico original; UA-IMP-005 registra el cotejo, la implementación y el cierre de cada remediación.
