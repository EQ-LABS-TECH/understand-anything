---
id: UA-IMP-002
title: Plan de auditoría y migración de documentación heredada
version: 0.1.0
status: in-progress
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Plan de auditoría y migración de documentación heredada

## 1. Propósito

Auditar toda la documentación versionada de Understand Anything, determinar qué conocimiento del repositorio de origen sigue aportando valor al proyecto propiedad de EQ-LABS-TECH y migrarlo a documentación propia en español conforme a `UA-STD-001`.

Este plan es un registro de trabajo. No declara completada la migración ni convierte automáticamente los documentos heredados en fuentes normativas.

## 2. Alcance inicial

La inspección del árbol remoto de la rama de trabajo identificó 146 archivos Markdown (`.md`, `.mdx` y `.mdc`) distribuidos así:

| Área | Archivos | Tratamiento |
| --- | ---: | --- |
| Raíz del repositorio | 5 | Revisar como documentación de gobierno y entrada del proyecto; conservar nombres reservados de plataforma cuando corresponda. |
| `READMEs/` | 8 | Ocho traducciones heredadas del README principal; revisadas y retiradas después de consolidar el contenido útil en el README propio en español. |
| `docs/` fuera de ingeniería | 6 | Revisar evidencias, benchmarks y registros específicos; migrar lo vigente y conservar datos necesarios. |
| `docs/engineering/` | 47 | Revisar planes y especificaciones históricas, conservar decisiones vigentes y reclasificar o retirar lo obsoleto. |
| `homepage/` | 1 | Revisar el contenido editorial y su alineación con el producto actual. |
| `marketplace/plugins/understand-anything/` | 79 | Revisar documentación portable, agentes, Skills, hooks, paquetes, guías de lenguaje/framework y recursos de localización. |

El inventario es una fotografía del árbol de la rama al iniciar esta auditoría; debe actualizarse al cerrar la migración.

## 3. Criterios de clasificación

Cada archivo debe recibir una clasificación sustentada en su contenido y en la implementación actual:

- **Vigente:** describe correctamente una capacidad, contrato o procedimiento actual.
- **Adaptable:** contiene conocimiento útil, pero requiere actualización de rutas, nombres, versiones, comandos, arquitectura o plataforma.
- **Histórico:** conserva decisiones o contexto que explican la evolución, pero no debe guiar operaciones actuales.
- **Duplicado:** repite contenido que ya tiene una fuente propia más precisa.
- **Obsoleto:** describe capacidades, estructura o procedimientos que ya no existen.
- **No aplicable:** pertenece al repositorio de origen o a un entorno que no forma parte del alcance actual.
- **Localización:** recurso cuyo propósito es generar contenido en un idioma distinto del español; se conserva como dato funcional, no como documentación normativa en otro idioma.

La clasificación no se deduce únicamente del nombre, idioma o directorio. Debe contrastarse con código, manifiestos, scripts, contratos y pruebas.

## 4. Procedimiento de migración

1. Inventariar los archivos y sus referencias internas.
2. Leer el contenido completo de cada documento heredado.
3. Contrastar afirmaciones técnicas con la rama y la implementación actuales.
4. Identificar decisiones, requisitos y procedimientos que siguen aportando valor.
5. Asignar el tipo documental correcto y reservar un identificador UA no utilizado.
6. Redactar o actualizar el documento de destino en español conforme a `UA-STD-001`.
7. Actualizar índices, enlaces y referencias cruzadas.
8. Validar rutas, comandos, versiones, metadatos, enlaces y consistencia con la implementación.
9. Eliminar el original únicamente cuando su conocimiento útil haya sido migrado y no conserve valor histórico independiente.
10. Mantener los recursos de localización necesarios para la funcionalidad multilingüe, distinguiéndolos de la documentación normativa.

## 5. Trabajo ya realizado en esta rama

- Se incorporó `UA-STD-001_Estandar_Documental.md` como norma documental del proyecto.
- Se actualizaron los enlaces del índice de ingeniería para referenciar la norma.
- Se normalizaron a nombres en español los archivos de `UA-ARC-001` a `UA-ARC-004` y `UA-CON-001`; se añadió metadato documental a `UA-CON-001`.
- Se tradujeron al español el README del plugin y los cinco índices/guías principales de `marketplace/plugins/understand-anything/docs/`.
- Se restauraron los nueve README heredados al contenido previo a su modificación accidental. Después se revisaron las ocho traducciones de `READMEs/`, se consolidó el contenido útil en el README principal en español y se retiraron las copias traducidas obsoletas.
- Se migraron los registros de evidencia incremental a `UA-VAL-001` y `UA-CON-002`, y se retiraron los originales en inglés.
- Se migraron el diagnóstico de distribución y el manifiesto de cierre a `UA-ARC-005` y `UA-IMP-003`, respectivamente; se retiraron las rutas heredadas de `docs/implementacion/`.
- Se consolidaron los diseños y planes fechados de `docs/engineering/` en `UA-IMP-004` y en los documentos UA de arquitectura, contratos, operación y validación; se retiraron 39 archivos históricos del árbol de trabajo sin reescribir el historial Git.

Estos cambios no equivalen a la migración completa.

## 6. Pendientes de auditoría

- [x] Auditar los planes y diseños históricos de `docs/engineering/`, consolidar su conocimiento vigente en documentos UA y retirar las instrucciones obsoletas. La trazabilidad y disposición constan en `UA-IMP-004`.
- [x] Evaluar `docs/implementacion/`; migrar el contrato de distribución a `UA-ARC-005` y el manifiesto de cierre a `UA-IMP-003`.
- [x] Migrar los documentos de auditoría incremental a `UA-VAL-001` y `UA-CON-002`; conservar el informe de auditoría como registro histórico y el contrato como referencia vigente.
- [x] Migrar la guía de benchmark a `UA-RUN-001` y la muestra histórica a `UA-VAL-002`, conservando métricas, digests y limitaciones.
- [x] Adaptar el README principal al proyecto EQ-LABS-TECH y traducir las políticas de contribución, conducta y seguridad; revisar la plantilla de PR.
- [ ] Revisar la documentación editorial de `homepage/`.
- [ ] Auditar los 12 agentes, las Skills y sus instrucciones de ejecución.
- [ ] Auditar las guías de lenguajes y frameworks que acompañan a las Skills.
- [ ] Revisar los README técnicos de paquetes y las instrucciones de hooks (paquete MCP migrado; pendientes Core, Dashboard, Viewer, gramáticas y hook).
- [ ] Identificar y conservar los recursos de localización funcionales.
- [ ] Actualizar el inventario y todos los índices.
- [ ] Ejecutar validaciones de Markdown, enlaces internos, nomenclatura, metadatos y consistencia documental.
- [ ] Eliminar únicamente los documentos heredados cuya falta de valor haya quedado demostrada.

## 7. Criterio de cierre

La migración solo se considera terminada cuando todos los archivos del inventario tienen una decisión documentada, todo conocimiento vigente está migrado a documentos UA en español, los índices y referencias son correctos, los recursos de localización necesarios están identificados y las validaciones documentales han finalizado sin errores conocidos.

No se considera evidencia de cierre la mera traducción de títulos, el cambio de nombres de archivo ni la existencia de este plan.
