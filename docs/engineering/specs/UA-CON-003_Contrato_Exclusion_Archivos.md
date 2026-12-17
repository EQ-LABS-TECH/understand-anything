---
id: UA-CON-003
title: Contrato de exclusión de archivos del análisis
version: 1.0.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Contrato de exclusión de archivos del análisis

## 1. Propósito

Definir cómo Core determina qué rutas se excluyen del análisis y cómo se combinan las exclusiones integradas, las reglas del proyecto y los patrones proporcionados en la invocación.

## 2. Sintaxis

Los archivos .understandignore utilizan sintaxis compatible con .gitignore:

- patrones glob;
- comentarios que comienzan con #;
- negación mediante !;
- barra final / para directorios.

.understandignore es específico del análisis de Understand Anything. No reemplaza ni modifica .gitignore.

## 3. Orden de precedencia

createIgnoreFilter combina las reglas en este orden; las capas posteriores pueden prevalecer sobre las anteriores mediante negación:

1. **Valores predeterminados integrados:** patrones definidos por Core para directorios de dependencias, salidas de compilación, lockfiles, binarios, artefactos generados, configuración de IDE y archivos auxiliares.
2. **Archivo del directorio de datos:** <UA_DIR>/.understandignore, donde UA_DIR es .ua/ o el directorio heredado .understand-anything/ si ya existe.
3. **Archivo en la raíz del proyecto:** <PROJECT_ROOT>/.understandignore.
4. **Opción --exclude:** patrones adicionales recibidos por CLI. Esta capa tiene la prioridad más alta.

Las reglas se combinan en orden. La opción --exclude admite patrones compatibles con la sintaxis gitignore, incluida la negación.

## 4. Archivo inicial sugerido

generateStarterIgnoreFile crea contenido sugerido para un archivo .understandignore a partir de:

- patrones activos de .gitignore que no estén ya cubiertos por los valores predeterminados;
- directorios detectados en la raíz del proyecto, como tests, fixtures, docs, examples y benchmarks;
- patrones de archivos de prueba agrupados por convenciones de distintos lenguajes.

Todas las sugerencias generadas están comentadas. No se activan automáticamente y no deben excluir archivos hasta que la persona usuaria las revise y descomente.

El generador no modifica .gitignore ni cambia las reglas de exclusión del proyecto sin intervención de la persona usuaria.

## 5. Alcance y límites

- La implementación combina un archivo en el directorio de datos y otro en la raíz del proyecto.
- No se define una jerarquía de archivos .understandignore por subdirectorio.
- Las reglas de exclusión afectan al análisis; no eliminan ni modifican archivos.
- La ausencia de un patrón no implica que el archivo sea compatible con un parser estructural.
- La lista de valores predeterminados es responsabilidad de DEFAULT_IGNORE_PATTERNS en Core; no debe copiarse a otros documentos como una lista independiente.

## 6. Fuentes de implementación y pruebas

- Filtro: packages/core/src/ignore-filter.ts.
- Generador: packages/core/src/ignore-generator.ts.
- Skill: skills/understand/SKILL.md.
- Pruebas: packages/core/src/__tests__/ignore-filter.test.ts y ignore-generator.test.ts.

La documentación de exclusión no autoriza a borrar archivos ni a modificar el árbol de trabajo.
