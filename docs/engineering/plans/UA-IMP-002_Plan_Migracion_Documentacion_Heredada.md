---
id: UA-IMP-002
title: Plan de auditoría y migración de documentación heredada
version: 1.1.0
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

La inspección del árbol remoto después de la primera migración identificó 113 archivos Markdown (`.md`, `.mdx` y `.mdc`) distribuidos así:

| Área | Archivos | Tratamiento |
| --- | ---: | --- |
| Raíz y plantillas de GitHub | 5 | Documentación de gobierno y entrada del proyecto, traducida y alineada. |
| `READMEs/` | 0 | Las ocho traducciones heredadas se compararon por secciones, referencias y comandos. El contenido útil del Viewer se migró a su README de paquete y las instrucciones vigentes al README raíz en español; no se identificó contenido funcional exclusivo. Las traducciones quedaron retiradas del árbol y recuperables desde el historial Git. |
| `docs/` fuera de ingeniería | 5 | Procedimiento de benchmark y evidencias UA de validación. |
| `docs/engineering/` | 23 | Norma, planes UA y especificaciones UA vigentes; 39 planes/especificaciones fechados se retiraron tras consolidar su contenido útil. |
| `homepage/` | 1 | README técnico del sitio, revisado y en español. |
| `marketplace/plugins/understand-anything/` | 79 | Documentación portable, 12 agentes, 10 Skills, 24 guías de lenguaje, 10 guías de framework, hook, paquetes y 7 recursos de localización Markdown. |

El inventario refleja el árbol después de retirar documentación heredada y antes del cierre de validación. Los 7 archivos de locale Markdown se conservan como recursos funcionales en su idioma de destino; los 7 archivos de locale TypeScript son código y no forman parte del conteo Markdown.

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
- Se restauraron los nueve README heredados al contenido previo a la modificación accidental. El README raíz se adaptó al proyecto y se redactó en español. Se migraron al README propio las instrucciones vigentes de actualización incremental y Git LFS, y al README del Viewer el procedimiento de visualización autónoma. Las ocho traducciones se compararon por secciones, referencias y comandos; no aportaban capacidades funcionales exclusivas y se retiraron del árbol. Los originales permanecen recuperables en Git.
- Se migraron los registros de evidencia incremental a `UA-VAL-001` y `UA-CON-002`, y se retiraron los originales en inglés.
- Se migraron el diagnóstico de distribución y el manifiesto de cierre a `UA-ARC-005` y `UA-IMP-003`, respectivamente; se retiraron las rutas heredadas de `docs/implementacion/`.
- Se consolidaron los 39 planes y especificaciones fechados de `docs/engineering/` en `UA-IMP-004` y en los documentos UA de arquitectura, contratos, operación y validación; se retiraron del árbol actual sin reescribir el historial Git.
- Se reconciliaron las 59 rutas Markdown retiradas frente a la línea base, incluyendo 12 documentos UA/de implementación/incrementales/benchmark y ocho traducciones heredadas del README.
- Se evaluó el plan fundacional de fase 1 y se migró el contrato vigente del grafo a `UA-CON-005`, contrastándolo con `types.ts` y `schema.ts` de Core. Las instrucciones de scaffolding de la estructura antigua se mantienen como referencia histórica.

- Se creó `UA-VAL-003` con la matriz de compatibilidad de plataformas de IA, los resultados comprobados de Claude Code y Copilot CLI, las limitaciones de Devin y las verificaciones pendientes. Se vinculó desde README y los índices de validación e ingeniería.

La migración de contenido y estructura de los documentos heredados está consolidada. El cierre documental permanece pendiente de la revisión de URL externas, la validación local con markdownlint y la resolución separada del manifiesto de marketplace de OpenAI.

## 6. Reconciliación del inventario histórico

La comparación de árboles Git entre la línea base `4e3bc9cc0704b4bf59ee2c22c3a2a7f0138a592b` y la rama actual identificó:

- 145 archivos Markdown en la línea base.
- 113 archivos Markdown en el árbol actual.
- 59 rutas Markdown heredadas retiradas y 27 rutas añadidas o renombradas.
- Las 59 rutas retiradas se distribuyen en 39 planes/especificaciones fechados, 12 documentos UA/de implementación/incrementales/benchmark y ocho traducciones heredadas del README.
- Las 59 rutas tienen una disposición registrada en `UA-IMP-004`: migración a un documento UA vigente, conservación como recurso funcional o descarte explícito por obsolescencia/duplicación.

El inventario actual conserva siete recursos Markdown de localización en otros idiomas porque son contenido funcional de las Skills; no son documentación normativa del repositorio.

## 7. Pendientes de auditoría

- [x] Auditar los planes y diseños históricos de `docs/engineering/`, consolidar su conocimiento vigente en documentos UA y retirar las instrucciones obsoletas. La trazabilidad y disposición constan en `UA-IMP-004`.
- [x] Evaluar `docs/implementacion/`; migrar el contrato de distribución a `UA-ARC-005` y el manifiesto de cierre a `UA-IMP-003`.
- [x] Migrar los documentos de auditoría incremental a `UA-VAL-001` y `UA-CON-002`; conservar el informe de auditoría como registro histórico y el contrato como referencia vigente.
- [x] Migrar la guía de benchmark a `UA-RUN-001` y la muestra histórica a `UA-VAL-002`, conservando métricas, digests y limitaciones.
- [x] Adaptar el README principal al proyecto EQ-LABS-TECH y traducir las políticas de contribución, conducta y seguridad; revisar la plantilla de PR.
- [x] Revisar la documentación editorial de `homepage/`.
- [x] Realizar la traducción inicial de los 12 agentes y las 10 Skills, incluida la orquestación principal.
- [x] Revisar el idioma y los metadatos de los 12 agentes y las 10 Skills; se corrigió la descripción en inglés de `skills/repository-guide/SKILL.md` y el barrido completo no detectó otra prosa inglesa fuera de los recursos de localización.
- [x] Traducir las 24 guías de lenguajes y las 10 guías de frameworks.
- [x] Traducir y revisar los 8 README/guías técnicas de paquetes y el hook automático.
- [x] Identificar y conservar los 14 recursos de localización (7 Markdown y 7 TypeScript) en sus idiomas de destino.
- [x] Actualizar el inventario a 113 archivos Markdown y alinear los índices de ingeniería, validación y README.
- [x] Comprobar los enlaces relativos de los 113 archivos Markdown; no se encontraron destinos internos inexistentes.
- [x] Comprobar que el identificador del frontmatter coincide con el nombre de archivo en los 26 documentos UA; no se encontraron discrepancias.
- [x] Ejecutar un barrido automatizado de idioma sobre los 113 archivos; las únicas piezas en otros idiomas son los siete recursos de localización, que son activos funcionales.
- [x] Verificar las fuentes oficiales de plataformas registradas en `UA-VAL-003` y actualizar las referencias OpenClaw y Hermes a sus rutas canónicas.
- [x] Verificar los enlaces de distribución de Viewer: no hay GitHub Releases publicados; el README ahora marca el tarball como planificado y no disponible.
- [ ] Confirmar manualmente las URL de GitHub Pages, Figma y los endpoints del registro npm que el verificador externo no pudo consultar; no se clasifican como rotas sin esa comprobación.
- [x] Comparar las secciones, referencias y comandos de los ocho README traducidos heredados con el README propio en español; migrar el procedimiento útil del Viewer y descartar enlaces promocionales heredados sin vigencia confirmada.
- [ ] Corregir `.agents/plugins/marketplace.json` con `policy.installation`, `policy.authentication` y `category`, y validar la instalación desde ChatGPT Desktop y Codex CLI.
- [x] Reconciliar las 59 rutas Markdown heredadas y confirmar la disposición individual o agrupada de cada una en `UA-IMP-004`; no quedan rutas heredadas sin decisión.
- [x] Verificar nomenclatura UA y correspondencia entre identificador y nombre de archivo en los 26 documentos UA.
- [ ] Ejecutar `pnpm lint:md` y las validaciones locales de consistencia documental.
- [x] Retirar los planes de ingeniería históricos cuya secuencia y estructura dejaron de ser aplicables, tras consolidar su contenido útil.
- [x] Resolver la disposición de los README traducidos heredados: no se identificó contenido funcional exclusivo y se retiraron del árbol actual; los originales permanecen en el historial Git.

- [x] Incorporar UA-VAL-003 como registro de compatibilidad de plataformas de IA y vincularlo desde README y el índice de validación.

## 8. Criterio de cierre

La migración solo se considera terminada cuando todos los archivos del inventario tienen una decisión documentada, todo conocimiento vigente está migrado a documentos UA en español, los índices y referencias son correctos, los recursos de localización necesarios están identificados y las validaciones documentales han finalizado sin errores conocidos.

No se considera evidencia de cierre la mera traducción de títulos, el cambio de nombres de archivo ni la existencia de este plan.
