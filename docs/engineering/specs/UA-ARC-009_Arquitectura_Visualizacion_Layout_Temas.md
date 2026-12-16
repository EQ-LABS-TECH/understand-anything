---
id: UA-ARC-009
title: Arquitectura de visualización, layout y temas
version: 1.0.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Arquitectura de visualización, layout y temas

## 1. Propósito

Describir las responsabilidades del dashboard para organizar grafos de distinto tamaño, mantener consistencia durante cálculos asíncronos y aplicar preferencias visuales sin modificar los datos del grafo.

## 2. Separación de responsabilidades

- El modelo de grafo y sus relaciones proceden de Core y de los artefactos generados.
- Los algoritmos de layout calculan posiciones y agrupaciones de presentación; no cambian la semántica de nodos y aristas.
- Los componentes de visualización consumen el resultado del layout y gestionan la interacción.
- El sistema de temas aplica tokens CSS y preferencias de presentación; no modifica los datos persistidos del proyecto.

## 3. Layout de grafos

Dashboard utiliza layouts distintos según el tipo de grafo y la vista seleccionada. La vista estructural puede agrupar nodos en contenedores y calcular el layout de sus hijos cuando el usuario expande el contenedor. Las vistas de dominio y conocimiento tienen modelos de disposición diferenciados y no deben asumir la misma jerarquía.

La arquitectura de layout contempla:

- cálculo inicial de contenedores y topología;
- cálculo diferido de hijos de contenedores expandidos;
- caché de layouts de segundo nivel;
- seguimiento de la revisión de entrada para no reutilizar resultados de otra topología;
- cancelación de efectos asíncronos cuando el cálculo que los inició deja de ser vigente.

hasPendingStage2Layouts identifica contenedores expandidos que aún no tienen layout de hijos. isLayoutResultCurrent exige que la entrada y la revisión del resultado comprometido coincidan con las actuales. createLayoutRunGuard impide que una continuación asíncrona cancelada publique estado o diagnósticos obsoletos.

## 4. Reparación de entrada ELK

repairElkInput normaliza la entrada antes de ejecutar el layout ELK:

1. completa dimensiones ausentes con las dimensiones predeterminadas compartidas con el layout general;
2. elimina IDs de hijos duplicados dentro del mismo padre;
3. descarta hijos cuyo parentId no existe;
4. descarta aristas con extremos inexistentes;
5. detecta y elimina elementos que forman ciclos de contención.

Cada corrección o descarte produce un GraphIssue con categoría y nivel. En modo estricto, la primera incidencia provoca un error para facilitar la detección durante desarrollo y pruebas. En modo no estricto, se devuelve la entrada reparada junto con las incidencias.

La reparación no debe ocultar los problemas: los consumidores deben conservar y presentar los diagnósticos pertinentes.

## 5. Temas y preferencias

ThemeProvider combina tres fuentes de configuración, en este orden:

1. preferencia local guardada en localStorage bajo la clave ua-theme;
2. tema incluido en meta.json del proyecto;
3. DEFAULT_THEME_CONFIG.

La preferencia local prevalece sobre el tema del proyecto. Si meta.json llega después de inicializar el dashboard, solo se aplica cuando no existe una preferencia local.

La configuración incluye presetId, accentId y headingFont. Los cinco presets integrados son dark-gold, dark-ocean, dark-forest, dark-rose y light-minimal. Cada familia ofrece muestras de acento; los colores derivados se calculan a partir del acento seleccionado.

theme-engine aplica los colores base, los colores de acento, los valores derivados, el atributo data-theme y la fuente de encabezados mediante propiedades CSS. Los cambios se reflejan sin recargar el dashboard.

## 6. Modos de persona

El dashboard expone tres modos mediante PersonaSelector y el estado persona del store:

- **Vista general (non-technical):** fuerza el nivel de detalle a archivo, desactiva la vista de funciones dentro de clases y cierra la vista global de símbolos. No modifica los nodos del grafo persistido.
- **Aprendizaje (junior):** activa el modo de aprendizaje y muestra LearnPanel en la barra lateral. Si hay un nodo seleccionado, NodeInfo sigue apareciendo y LearnPanel se muestra debajo; sin nodo seleccionado, LearnPanel sustituye ProjectOverview.
- **Análisis profundo (experienced):** conserva la navegación técnica estándar. No activa LearnPanel por sí mismo; NodeInfo aparece cuando hay un nodo seleccionado y ProjectOverview cuando no hay selección.

El cambio de persona es estado de presentación. No modifica el grafo persistido. Cuando el filtro de persona altera los nodos visibles, las cachés de layout dependientes de la topología deben invalidarse.

## 7. Persistencia y alcance

Las preferencias de tema del navegador se guardan localmente y no modifican meta.json ni el grafo. meta.json puede proporcionar un tema inicial para el proyecto, pero no debe sobrescribir una preferencia explícita guardada por la persona usuaria.

Las posiciones de layout y las cachés de cálculo son estado de presentación. No constituyen cambios semánticos del grafo.

## 8. Fuentes de implementación y pruebas

- Reparación ELK: packages/dashboard/src/utils/elk-layout.ts.
- Vigencia de resultados asíncronos: packages/dashboard/src/utils/layout-run.ts y stage2-layout.ts.
- Selector de persona: packages/dashboard/src/components/PersonaSelector.tsx y packages/dashboard/src/store.ts.
- Presets: packages/dashboard/src/themes/presets.ts.
- Persistencia de tema: packages/dashboard/src/themes/ThemeContext.tsx.
- Aplicación de tokens: packages/dashboard/src/themes/theme-engine.ts.
- Contratos y pruebas: suites de dashboard asociadas a layout, contenedores y temas.

La documentación no afirma que los benchmarks históricos de layout representen el rendimiento de la versión actual.
