---
id: UA-ARC-005
title: Arquitectura de distribución independiente
version: 1.7.0
status: in-progress
owner: Mantenedores de Understand Anything
created: 2026-12-04
updated: 2026-12-16
review_due: 2027-03-16
---

# Arquitectura de distribución independiente

**Alcance:** arquitectura de empaquetado, instalación y desacoplamiento del workspace de desarrollo.
**Estado:** decisiones de distribución documentadas; validaciones de empaquetado e instalación externa pendientes.

Las referencias a ramas, commits, fechas y bloqueos de las secciones de diagnóstico son trazabilidad histórica. No deben utilizarse como instrucciones actuales sin contrastarlas con los manifiestos, scripts y evidencias vigentes.

## Estructura del repositorio tras la migración a la raíz (2026-12-05)

La rama `feat/distribution-independence` deja el contenido versionado directamente en la raíz Git; no existe una carpeta `source/` anidada.

- Workspace principal: raíz del repositorio (`package.json`, `pnpm-lock.yaml`, `homepage/`).
- Workspace del plugin: `marketplace/plugins/understand-anything/`.
- Workflows activos: `.github/workflows/`.
- Manifiestos de plataforma: `.claude-plugin/`, `.cursor-plugin/`, `.copilot-plugin/`, `.github/plugin/` y `.agents/plugins/`.
- Instaladores: `install.sh` e `install.ps1` en la raíz.
- Los campos npm `repository.directory`, las instrucciones de instalación y las rutas de GitHub Actions son relativas a esta raíz.
- Los instaladores detectan también el layout antiguo `source/marketplace/plugins/understand-anything` para permitir actualizar checkouts heredados.

Los apartados 2.1–2.7 documentan explícitamente la línea base anterior. Las decisiones de los apartados 9.8–9.9 que sitúan manifiestos y workflows bajo `source/` son históricas y quedan sustituidas por este estado actual. No deben usarse como instrucciones de instalación vigentes.


## 1. Objetivo

Permitir que cada componente se construya, distribuya, instale y ejecute según un contrato explícito, sin depender de rutas internas del checkout completo. Mantener el plugin como unidad de instalación para los agentes que lo consumen y ofrecer paquetes independientes para los componentes reutilizables.

Este documento registra el diagnóstico estático y fija el contrato objetivo. No afirma que los paquetes ya sean instalables de forma independiente: esa condición requiere pruebas de empaquetado e instalación en un proyecto externo.

## 2. Estado de referencia

Los apartados 2.1–2.7 describen el estado de referencia auditado sobre `main` en el commit indicado; no representan el estado actual de la rama de trabajo. El checkout local fue contrastado por el usuario y coincide con ese SHA.

### 2.1 Workspaces

Dentro de `source/` existen dos workspaces pnpm separados:

1. El workspace de `source/` incluye la homepage.
2. El workspace de `source/marketplace/plugins/understand-anything/` incluye `packages/*`.

El workspace del plugin reconoce siete proyectos: Skill, Core, Dashboard, MCP, Viewer y dos paquetes WASM (Dart y Swift). Cada workspace mantiene su propio lockfile.

### 2.2 Skill / plugin

- El manifiesto raíz del plugin declara `@understand-anything/skill@2.9.8`.
- El paquete declara `main: dist/index.js`, `types: dist/index.d.ts` y publica `dist/`, `README.md` y `LICENSE`.
- Declara Core mediante el rango npm `^0.1.0`; el workspace pnpm enlaza la versión local con `linkWorkspacePackages: true`.
- Las instrucciones ejecutables están bajo `skills/` y se distribuyen con el plugin de plataforma; el paquete npm Skill es una biblioteca runtime distinta.
- Las instrucciones de Skill localizan la raíz instalada del plugin y, si falta Core en `node_modules`, instalan una sola vez las dependencias de producción desde npm. No ejecutan pnpm ni compilan Core durante el uso normal.
- Los scripts de Skill resuelven Core mediante una dependencia instalada o un fallback a `packages/core/dist/index.js`.

Conclusión: el paquete npm de biblioteca `@understand-anything/skill` y el conjunto de instrucciones `skills/` son artefactos distintos. No deben tratarse como si publicar el primero distribuyera automáticamente el segundo. El paquete npm Skill declara Core mediante `^0.1.0`; el workspace pnpm enlaza el Core local mediante `linkWorkspacePackages: true`. El plugin distribuye sus instrucciones por los manifiestos de plataforma y descarga el runtime compilado desde npm en el primer uso.

### 2.3 Core y gramáticas WASM

- Core declara exports públicos que apuntan a `dist/`, compila `src/` mediante TypeScript y exige Node.js `>=22`.
- Core depende de paquetes WASM Dart y Swift mediante `workspace:*`, además de gramáticas y dependencias npm.
- Los manifiestos WASM declaran los binarios, `README.md` y `LICENSE` en `files`.
- El código Core localiza los binarios mediante resolución de paquetes.

Conclusión: el diseño ya separa los binarios WASM en paquetes, pero no se ha verificado que estén publicados ni que una instalación limpia de Core resuelva y cargue ambas gramáticas correctamente. El uso de `workspace:*` en los manifiestos del workspace es válido: pnpm lo convierte a versiones/rangos normales al ejecutar `pnpm pack` o `pnpm publish`.

### 2.4 MCP

- `@understand-anything/mcp@2.9.8` declara dependencias workspace de Core, Skill y Viewer.
- El manifiesto incluye `bin`, `lib`, `README.md` y `LICENSE`.
- El ejecutable resuelve Viewer desde el paquete npm instalado; `UNDERSTAND_ANYTHING_VIEWER_DIR` es un override opcional y la ruta del workspace solo se usa en desarrollo.
- El README original describía pnpm y builds previos desde el workspace; el contrato actualizado separa ese flujo de desarrollo de la instalación npm independiente.

Conclusión: MCP tiene un contrato de instalación npm independiente. pnpm debe convertir los protocolos workspace en versiones al empaquetar; el runtime resuelve Viewer desde npm y no requiere rutas del monorepo.

### 2.5 Viewer y Dashboard

- Viewer `2.9.8` declara un binario y distribuye `bin`, `dist`, `README.md` y `LICENSE`.
- Su build copia el Dashboard compilado y un artefacto de staleness de Core a su propia distribución.
- npmjs es el canal primario adoptado; GitHub Release conserva un tarball alternativo para instalaciones manuales.
- Dashboard es privado y depende de Core; Vite usa alias hacia `packages/core/dist`.

Conclusión: Dashboard permanece privado y su salida queda embebida en Viewer. Viewer se distribuye principalmente como paquete npm autónomo y conserva el tarball de GitHub Release como alternativa; ambos formatos requieren validación externa.

### 2.6 Metadatos de origen heredados

En el estado de referencia se encontraron URLs heredadas de `Egonex-AI/Understand-Anything` en metadatos y documentación. Durante la implementación se actualizaron las URLs de repositorio, homepage, issues, instalación, Viewer y Star History a `EQ-LABS-TECH/understand-anything`.

La atribución `author` / `owner` se conserva como estaba porque la titularidad no ha sido confirmada. La referencia histórica al origen del proyecto no debe confundirse con el repositorio vigente de trabajo.

### 2.7 Versiones y automatización

- Las versiones son independientes: Skill, Viewer y MCP `2.9.8`; Core y WASM `0.1.0`.
- Dashboard es privado.
- No hay un workflow GitHub Actions activo de publicación npm porque la configuración de GitHub permanece en staging bajo `source/.github/`.
- Se incorporó un script manual que valida, empaqueta e inicia el staging npm; no publica automáticamente.

Conclusión: mantener versiones independientes y derivar la compatibilidad de los manifiestos, el lockfile y la verificación de tarballs del script de release.

## 3. Hallazgos consolidados

| ID | Hallazgo | Impacto |
| --- | --- | --- |
| D-01 | Dos workspaces pnpm independientes y lockfiles separados | La instalación/build debe ejecutarse en el workspace correcto |
| D-02 | El paquete npm Skill no incluye explícitamente `skills/` | Riesgo de distribuir la biblioteca sin las instrucciones ejecutables |
| D-03 | Las Skills necesitan Core desde npm en el primer uso | El bootstrap depende de la publicación inicial de Core |
| D-04 | Core depende de WASM mediante `workspace:*` | La publicación debe resolver dependencias npm reales |
| D-05 | MCP consume Core, Skill y Viewer mediante dependencias workspace empaquetables | Requiere validar tarball npm fuera del workspace |
| D-06 | Viewer se distribuye como paquete npm autónomo con tarball GitHub alternativo | Requiere validar ambos formatos fuera del workspace |
| D-07 | Dashboard es privado y se embebe en Viewer | No necesita publicación independiente si se mantiene ese diseño |
| D-08 | Los paquetes WASM incluyen binarios en sus manifiestos | Falta validar publicación y carga real |
| D-09 | Metadatos conservan URLs del repositorio de origen | La información pública de instalación/repositorio puede dirigir al lugar equivocado |
| D-10 | Versiones independientes y staging npm manual preparado; falta workflow OIDC activo | Requiere configurar trusted publisher tras la integración final |

## 4. Contrato objetivo por componente

### 4.1 Plugin (unidad instalable)

**Responsabilidad:** integrar Skills, agentes, metadatos y scripts de integración para las plataformas soportadas.

**Debe contener:**
- Manifiestos y metadatos del plugin.
- Directorio `skills/` completo y todos los recursos referenciados por cada Skill.
- Scripts auxiliares que esas Skills ejecutan.
- Instrucciones de instalación y actualización.
- Requisitos explícitos de runtime y compatibilidad.

**No debe:**
- Exigir que el usuario tenga el repositorio monolítico clonado.
- Ejecutar `pnpm install` o compilar paquetes durante el uso normal.
- Resolver dependencias mediante rutas relativas al checkout de desarrollo.

**Criterio de aceptación:** instalar el plugin desde su mecanismo oficial en un proyecto externo limpio y ejecutar cada Skill incluida sin checkout del monorepo.

### 4.2 Core (paquete npm público)

**Responsabilidad:** análisis estático, modelo de grafo, persistencia, búsqueda, esquemas y APIs reutilizables.

**Contrato:**
- Publicar ESM y declaraciones TypeScript en `dist/`.
- Mantener exports explícitos y estables.
- Mantener `workspace:*` en los manifiestos fuente para enlazar paquetes locales; comprobar que `pnpm pack`/`pnpm publish` los convierten en versiones/rangos normales dentro del manifiesto empaquetado.
- Resolver las gramáticas WASM desde los paquetes instalados, sin rutas de monorepo.
- Declarar Node.js `>=22` y documentar las APIs públicas.

**Criterio de aceptación:** instalar Core desde registry en un proyecto limpio, importar cada export público y ejecutar pruebas representativas de análisis con las gramáticas incluidas.

### 4.3 Paquetes WASM Dart y Swift

**Responsabilidad:** distribuir los binarios compatibles con la versión de `web-tree-sitter` adoptada por Core.

**Contrato:**
- Publicar cada paquete en npm con binario, licencia y metadatos de procedencia.
- Declarar una versión compatible de ABI/runtime.
- Mantener nombres y rutas de binario estables o documentar cambios incompatibles.
- Verificar que los archivos publicados contienen el WASM real, no solo el manifiesto.

**Criterio de aceptación:** instalar cada paquete fuera del monorepo y cargar la gramática mediante la misma API que usa Core.

### 4.4 MCP (paquete npm independiente)

**Responsabilidad:** exponer las capacidades de Core mediante el protocolo MCP.

**Contrato:**
- Publicar un ejecutable npm instalable con `npx` o equivalente.
- Mantener las dependencias locales de Core y Skill mediante `workspace:*` en el workspace; verificar que el manifiesto del tarball publicado contenga versiones/rangos normales y compatibles.
- No resolver Viewer por rutas relativas del monorepo.
- Declarar `understand-anything-viewer` como dependencia runtime de MCP mediante `workspace:*` en el workspace; pnpm debe convertirla a una versión SemVer normal en el tarball publicado.
- Resolver Viewer desde esa dependencia instalada; conservar `UNDERSTAND_ANYTHING_VIEWER_DIR` solo como override explícito y la ruta hermana únicamente como fallback de desarrollo.
- Mantener Viewer como herramienta opcional: MCP no debe iniciar el Viewer hasta que se invoque `understand_dashboard`.
- Documentar configuración del cliente MCP y requisitos de Node.

**Criterio de aceptación:** instalar y arrancar MCP desde un proyecto limpio, sin pnpm workspace ni checkout del repositorio, y abrir el Viewer sin depender de rutas hermanas.

### 4.5 Viewer (paquete npm autónomo; tarball alternativo)

**Responsabilidad:** servir la visualización del grafo y sus recursos estáticos.

**Contrato:**
- Publicar Viewer como paquete npm autónomo y conservar el tarball de GitHub Release como canal alternativo.
- Incluir dashboard compilado, runtime, scripts y recursos requeridos.
- No requerir dependencias npm en tiempo de ejecución.
- No acceder al workspace ni al árbol fuente.
- Versionar el asset de forma inequívoca y documentar instalación/actualización.

**Criterio de aceptación:** instalar el paquete npm o extraer el tarball alternativo en un proyecto externo limpio y servir el dashboard sin instalar dependencias adicionales ni compilar.

### 4.6 Dashboard (paquete privado de build)

**Responsabilidad:** aplicación frontend que se compila y se incorpora a Viewer.

**Contrato:**
- Puede permanecer `private: true`.
- Depender de Core para tipos y utilidades durante el build.
- Producir artefactos estáticos reproducibles.
- No ser dependencia runtime de usuarios finales.

**Criterio de aceptación:** build reproducible dentro del workspace; los artefactos resultantes quedan incorporados al paquete Viewer.

## 5. Política de versiones

Mantener SemVer independiente por paquete, sin forzar que Core, MCP, Viewer y plugin compartan el mismo número.

La matriz de compatibilidad se deriva de los manifiestos versionados y del lockfile; no se duplican números de versión en un segundo archivo manual:

| Consumidor | Dependencia | Manifiesto fuente | Resultado al empaquetar |
|---|---|---|---|
| Core | WASM Dart y Swift | `workspace:*` | Versión publicada exacta |
| Skill library | Core | `^0.1.0` | Rango npm compatible; enlace local en pnpm |
| MCP | Core, Skill y Viewer | `workspace:*` | Versiones exactas de los paquetes publicados |
| Viewer | Core y Dashboard (solo build) | `devDependencies: workspace:*` | Sin dependencias runtime del workspace |
| Plugin de plataforma | Skills y recursos del plugin | Manifiestos propios | Unidad de instalación por plataforma |

Los manifests del plugin de cada plataforma deben compartir una misma versión de plugin entre sí. Las versiones npm de Skill, Core, WASM, MCP y Viewer son independientes y pueden evolucionar por separado.

Las dependencias runtime del tarball publicado deben contener versiones/rangos explícitos y compatibles. pnpm sustituye `workspace:*`, `workspace:^` y variantes por versiones/rangos al empaquetar o publicar; por tanto, no se deben eliminar esos protocolos de los manifiestos fuente solo por motivos de publicación. Los releases deben probar la combinación exacta publicada. Los lockfiles del monorepo fijan el entorno de desarrollo, pero no sustituyen las dependencias declaradas por cada paquete.

## 6. Secuencia de implementación

1. **Contrato y decisiones:** decisiones de distribución, registry, MCP–Viewer y atribución documental adoptadas en la sección 9.18; queda ejecutar la configuración operativa de npm y GitHub.
2. **Core/WASM:** conservar `workspace:*` en los manifiestos fuente y verificar que pnpm genere manifiestos empaquetados con versiones normales, además de validar la resolución real de binarios.
3. **Plugin/Skills:** distribuir `skills/` y recursos mediante los manifiestos de plataforma; resolver Core mediante su paquete npm publicado y un bootstrap npm único, sin checkout de desarrollo ni compilación.
4. **Viewer:** publicar el paquete npm autónomo y conservar el tarball GitHub como alternativa.
5. **MCP:** mantener la dependencia runtime de Viewer y validar la instalación externa.
6. **Automatización:** usar el script de staging npm; activar Trusted Publishing OIDC cuando el workflow quede integrado en su repositorio definitivo.
7. **Validación final:** instalar cada artefacto en un entorno limpio y ejecutar pruebas de extremo a extremo.

## 7. Validaciones obligatorias antes de publicar

- Inspeccionar el contenido real de cada paquete empaquetado.
- Verificar con `pnpm pack` que los manifiestos empaquetados no contienen dependencias `workspace:`.
- Instalar Core, MCP y los paquetes WASM desde registry en un proyecto temporal externo.
- Instalar el plugin desde el mecanismo oficial de la plataforma.
- Ejecutar Skills sin checkout del monorepo.
- Ejecutar MCP sin workspace pnpm y verificar la integración con Viewer.
- Extraer y ejecutar Viewer sin dependencias externas.
- Verificar licencias, atribución, URLs, documentación, versiones y matriz de compatibilidad.
- Confirmar que los artefactos publicados corresponden al commit/tag esperado.

## 8. Límites y bloqueos operativos pendientes

El diagnóstico inicial fue estático. Las validaciones ejecutadas posteriormente y los bloqueos aún abiertos se registran en la sección 9.21; los resultados locales del plugin no sustituyen las pruebas de empaquetado ni las instalaciones externas.

Las decisiones de arquitectura están cerradas y registradas en la sección 9.18. No quedan alternativas técnicas abiertas. Permanecen bloqueos operativos para completar el release:

1. Crear o confirmar el scope npm `@understand-anything` y los permisos de publicación de los paquetes scoped; comprobar también la disponibilidad de `understand-anything-viewer`.
2. Configurar Trusted Publishing OIDC en npm para el repositorio y el workflow que se active en la etapa de integración final. La relación de confianza debe permitir solo `npm stage publish` (`--allow-stage-publish`) y denegar `npm publish`; la ejecución local del script requiere una sesión npm autenticada.
3. Ejecutar el staging de los paquetes WASM, Core, Skill, Viewer y MCP. No se ha autorizado ni ejecutado ninguna publicación.
4. Revisar y aprobar cada paquete staged con 2FA.
5. Ejecutar instalaciones externas y pruebas de extremo a extremo.
6. Cerrar la revisión de licencias y procedencia de los binarios de terceros.

Estos puntos son configuración, publicación y validación; no requieren reabrir las decisiones de arquitectura.

## 9. Avance de implementación

### 9.1 Core: build automático al empaquetar

- Se añadió el lifecycle `prepack` al manifiesto de `@understand-anything/core`.
- El comando ejecutado por ese lifecycle es `pnpm run build`, que genera `dist/` antes de crear el tarball o publicar el paquete.
- Esto reduce el riesgo de generar un paquete vacío o incompleto cuando el empaquetado se ejecuta sin un build previo explícito.
- La modificación pertenece a la implementación histórica de distribución registrada en la rama `feat/distribution-independence`.
- **Pendiente de validación:** ejecutar `pnpm pack` y comprobar el contenido del tarball en un entorno con dependencias instaladas. No se afirma que el empaquetado haya sido probado.

### 9.2 Documentación del Viewer

- Se actualizaron los dos enlaces del README del Viewer que todavía apuntaban al repositorio anterior.
- Los enlaces de uso y descarga ahora apuntan a `EQ-LABS-TECH/understand-anything`.
- Se adoptó npm como canal primario del Viewer y se conserva GitHub Release como alternativa; falta validar ambos artefactos.
- También se corrigió la ruta del asset en el comando de carga de GitHub Release: ahora apunta a `packages/viewer/...`, relativa al workspace del plugin.

### 9.3 Skill: build automático del paquete npm

- Se añadió `prepack: pnpm run build` al manifiesto raíz de `@understand-anything/skill`.
- El empaquetado/publicación ejecuta el build ya definido por el paquete antes de incluir `dist/`.
- Esto no incorpora `skills/`, `agents/` ni `hooks/` al paquete npm: el paquete de biblioteca y el plugin instalable siguen siendo artefactos distintos.
- **Pendiente de validación:** empaquetar el Skill con pnpm y revisar el contenido real del tarball. No se afirma que se haya probado.

### 9.4 MCP: desacoplamiento de la ruta del Viewer

- MCP ya no fija las rutas del Viewer directamente en constantes relativas al workspace.
- MCP declara `understand-anything-viewer` como dependencia runtime del workspace; pnpm debe convertir `workspace:*` en una versión compatible al empaquetar.
- El runtime prioriza `UNDERSTAND_ANYTHING_VIEWER_DIR` cuando se configura, luego resuelve el paquete npm instalado y conserva la ruta relativa a `packages/viewer` solo como fallback de desarrollo.
- El dashboard sigue siendo opcional y se inicia únicamente al invocar `understand_dashboard`.
- **Pendiente de validación:** ejecutar pruebas MCP, verificar la resolución desde el paquete npm y probar el override y la distribución incompleta. No se afirma que estas pruebas se hayan ejecutado.

### 9.5 MCP: resolución del Viewer aislada y cubierta

- La resolución de rutas del Viewer se extrajo a `packages/mcp/lib/viewer-runtime.mjs`, separándola del arranque del servidor MCP.
- La validación informa los artefactos ausentes mediante rutas relativas a la distribución configurada.
- El README documenta la dependencia npm instalada y el override opcional `UNDERSTAND_ANYTHING_VIEWER_DIR`.
- Se añadieron pruebas unitarias para precedencia de resolución, dependencia instalada, fallback de desarrollo, configuración ausente, distribución incompleta y distribución completa.
- **Pendiente de validación:** ejecutar las pruebas MCP y el conjunto de pruebas del workspace. La incorporación de pruebas no implica que ya se hayan ejecutado.

### 9.6 Instaladores: detección de la raíz del plugin

- Los instaladores Bash y PowerShell detectan el plugin tanto en la raíz del checkout como bajo `source/marketplace/plugins/understand-anything`.
- Los enlaces de Skills, el enlace universal del plugin y la configuración de Kiro utilizan la raíz detectada, evitando asumir una estructura única del repositorio.
- Antigravity instala las Skills globales en `~/.gemini/config/skills/`, compartida por App, CLI e IDE; no utiliza la ruta heredada exclusiva de IDE.
- La instalación y desinstalación solo reemplazan o eliminan enlaces que apuntan al árbol del plugin dentro del checkout configurado (UA_DIR o su valor predeterminado). Una carpeta externa que simplemente tenga el mismo nombre no se considera propiedad del instalador; los enlaces relativos que no puedan verificarse se conservan.
- Los instaladores Bash y PowerShell detectan enlaces simbólicos/junctions rotos sin depender exclusivamente de una comprobación de existencia que siga el destino; los enlaces ajenos se conservan también durante reinstalación y desinstalación.
- La configuración Kiro y su marcador SHA-256 no se sobrescriben si son enlaces simbólicos/junctions, archivos ajenos o marcadores huérfanos. La desinstalación solo elimina archivos regulares generados por el instalador cuyo hash siga coincidiendo con el registrado.
- Se alinearon las URLs del repositorio y las rutas de descarga de los instaladores con `EQ-LABS-TECH/understand-anything` y la ubicación actual del plugin en `marketplace/plugins/understand-anything/`; se conserva la detección del layout heredado bajo `source/`.
- Se actualizaron los enlaces de instalación de Devin para señalar el directorio real del plugin.
- **Pendiente de validación:** ejecutar ambos instaladores en sus sistemas operativos soportados y comprobar instalación, actualización y desinstalación.

### 9.7 Viewer: build de dependencias antes de empaquetar

- Se añadió `prepack` a `understand-anything-viewer`, que ejecuta `build:with-deps` antes de generar el paquete.
- `pack:release` delega ahora el empaquetado a `npm pack`; el lifecycle `prepack` prepara previamente Core, Dashboard y los artefactos autocontenidos del Viewer.
- Esto evita depender de que alguien recuerde ejecutar manualmente el build antes de empaquetar.
- **Pendiente de validación:** ejecutar `pnpm pack` y `pnpm run pack:release`, inspeccionar el tarball y probarlo fuera del workspace.

### 9.8 Manifiestos de plataforma dentro de `source/`

- Los manifiestos de Claude Code, Copilot y Cursor se conservan dentro de `source/`; no deben existir copias equivalentes en la raíz del repositorio.
- Claude Code utiliza `source/.claude-plugin/marketplace.json` y `source/.claude-plugin/plugin.json`. Como el marketplace se publica desde un subdirectorio del repositorio, los README lo agregan mediante la URL directa al JSON; su entrada usa `git-subdir` para obtener `source/marketplace/plugins/understand-anything` sin depender de rutas relativas descargadas desde una URL.
- Copilot CLI conserva `source/.github/plugin/plugin.json`; sus rutas de Skills y agentes apuntan a `source/marketplace/plugins/understand-anything`.
- `source/.copilot-plugin/plugin.json` se conserva dentro de `source/`, pero no se presenta como una ruta de descubrimiento documentada por VS Code. Para VS Code se instala la carpeta local `source/` mediante `Chat: Install Plugin from Source`, que reconoce el manifiesto Claude `source/.claude-plugin/plugin.json`.
- Cursor conserva `source/.cursor-plugin/plugin.json`. Como el repositorio no tiene `.cursor-plugin/` en su raíz, la instalación local requiere copiar el contenido de `source/` a `~/.cursor/plugins/local/understand-anything/`; abrir la raíz del repositorio no activa ese manifiesto.
- La implementación compartida (Skills, agentes, hooks y paquetes) permanece en `source/marketplace/plugins/understand-anything/`; los manifiestos de plataforma no duplican esa implementación.
- **Pendiente de validación:** validar cada manifiesto con las herramientas oficiales de su plataforma y realizar una instalación limpia desde el repositorio remoto.

### 9.9 Configuración de GitHub conservada en `source/.github/`

- Los workflows de CI y despliegue de GitHub Pages se conservan en `source/.github/workflows/`; no se trasladan a la raíz de este repositorio durante esta fase.
- Las plantillas de Issues y Pull Requests y las configuraciones asociadas también permanecen bajo `source/.github/`.
- Esta ubicación conserva la estructura de staging de `source/`; no debe interpretarse como la ubicación activa de GitHub Actions en la raíz del repositorio actual.
- Los workflows están preparados para operar sobre los dos workspaces pnpm: `source/` (lint, homepage y sus pruebas) y `source/marketplace/plugins/understand-anything/` (Core, Skill, MCP, Viewer, Dashboard, WASM y sus pruebas), usando ambos lockfiles.
- Los filtros y referencias de rutas de los workflows apuntan a los contenidos reales bajo `source/`.
- Los README en inglés, español y demás idiomas apuntan a las rutas actuales de los instaladores locales y al repositorio vigente en Star History.
- **Pendiente:** activar e integrar selectivamente esta configuración cuando se complete la consolidación final. No se ejecutaron builds ni pruebas.

### 9.10 Verificación de empaquetado preparada, pendiente de activación

- La definición de CI contempla instalar ambos workspaces y empaquetar el paquete MCP mediante `pnpm pack` desde su directorio de paquete, para comprobar el lifecycle `prepack` y la sustitución de dependencias `workspace:*` en el tarball.
- También contempla ejecutar `npm pack --dry-run` desde el directorio del Viewer, comprobando su lifecycle de build antes de empaquetar.
- Estos pasos están definidos en el workflow conservado bajo `source/.github/workflows/`; no se ejecutan automáticamente desde la raíz de este repositorio en su ubicación actual.
- La activación y ejecución de CI queda pendiente de la integración final. Con pnpm `12.30.1`, `pnpm pack --dry-run` está disponible para inspeccionar el contenido del paquete sin generar el artefacto final.

### 9.11 Correcciones de instalación y bootstrap reproducible

- El README de MCP documenta el flujo npm independiente y separa el desarrollo desde el workspace. El contrato MCP–Viewer está implementado en manifiestos y resolución runtime; falta publicar los paquetes y validar la instalación externa.
- Los ejemplos de configuración MCP y sus enlaces de documentación se actualizaron a las rutas actuales del repositorio.
- Copilot CLI instala la raíz del repositorio porque allí se encuentra `.github/plugin/plugin.json`; las rutas `skills` y `agents` del manifiesto resuelven los recursos compartidos bajo `marketplace/plugins/understand-anything/`.
- VS Code instala la carpeta raíz local mediante `Chat: Install Plugin from Source`; su descubrimiento documentado reconoce el manifiesto Claude `.claude-plugin/plugin.json`, no `.copilot-plugin/plugin.json`.
- Cursor requiere copiar el contenido de la raíz del repositorio a `~/.cursor/plugins/local/understand-anything/`, donde queda disponible `.cursor-plugin/plugin.json`.
- Se actualizaron en los nueve README las instrucciones de instalación de Cursor y VS Code para usar la raíz real del repositorio, además del comando de instalación de Copilot CLI.
- El README raíz identifica `.github/` como ubicación activa de los workflows y plantillas.
- El bootstrap comprueba `node_modules/@understand-anything/core/dist/index.js` y el árbol de dependencias de producción; si falta, instala Core desde npm con `npm install --omit=dev --no-package-lock --no-audit --no-fund`. No ejecuta pnpm ni compila Core durante el uso normal. En un workspace de desarrollo, la ausencia de `dist/` produce una instrucción explícita para compilar Core localmente. El paquete Core debe publicarse antes de que el bootstrap funcione fuera del workspace.
- El workspace habilita el enlace local por rango de versión para mantener el desarrollo con pnpm mientras el plugin usa el paquete publicado. Ambos workspaces fijan la misma versión de pnpm con integrity hash.
- La Skill de Dashboard obtiene la versión del Viewer desde `packages/viewer/package.json`, no desde la versión del plugin, respetando el versionado independiente de los paquetes.
- Las Skills principales y de Dashboard reconocen también la ruta de checkout creada por el instalador predeterminado.
- **Pendiente de validación:** comprobar el bootstrap npm en una instalación limpia de cada tipo de plugin, además de builds, pruebas y empaquetados en la fase final. No se ejecutaron en esta etapa.

### 9.12 Contrato de dependencias para distribución npm

Los manifiestos actuales establecen esta cadena de dependencias de publicación:

`@understand-anything/tree-sitter-dart-wasm` y `@understand-anything/tree-sitter-swift-wasm`
→ `@understand-anything/core`
→ `@understand-anything/skill`
→ `@understand-anything/mcp`

- Core declara los dos paquetes WASM como dependencias de runtime mediante `workspace:*`; al empaquetar desde el workspace pnpm, esas referencias deben quedar convertidas en versiones concretas en el manifiesto del tarball.
- Skill declara Core mediante `^0.1.0` para permitir el bootstrap npm; pnpm enlaza la versión local durante el desarrollo con `linkWorkspacePackages: true`. MCP depende de Core y Skill mediante `workspace:*`.
- El paquete npm `@understand-anything/skill` es la biblioteca runtime consumida por MCP: su manifiesto publica `dist/`, `README.md` y `LICENSE`; excluye deliberadamente `skills/`, `agents/`, `hooks/` y los manifiestos de plataforma. La instalación del plugin de cada plataforma consume el árbol del repositorio mediante sus manifiestos, no este tarball npm.
- MCP incorpora `understand-anything-viewer` como dependencia runtime; Viewer es un paquete autocontenido que incorpora los artefactos compilados del Dashboard.
- La secuencia de publicación debe respetar el grafo: WASM → Core → Skill → Viewer → MCP. No se ejecutó ni autorizó ninguna publicación.
- Los paquetes WASM deben incluir sus binarios `.wasm` en el tarball; Core debe conservar las dependencias de runtime necesarias para resolverlos mediante Node.js.
- Core resuelve cada gramática con `createRequire(import.meta.url)` y `require.resolve(<paquete>/<archivo>.wasm)`. Los paquetes WASM no declaran `exports`, por lo que el subpath del binario depende de que el archivo figure en `files` y esté presente en el tarball.
- Los manifiestos WASM incluyen los binarios en `files`. Dart incorpora también `LICENSE` y declara `SEE LICENSE IN LICENSE`: el manifiesto upstream declara `ISC`, pero su archivo `LICENSE` contiene texto MIT. Esta discrepancia queda como bloqueo de revisión legal antes de publicar; no se debe inferir una licencia SPDX distinta del archivo distribuido.
- Swift incluye el archivo `LICENSE` del repositorio `alex-pinkus/tree-sitter-swift` y fija el commit de la gramática en `.swift-grammar-pin`. El binario distribuido procede del paquete `@plurnk/plurnk-mimetypes-text-swift@0.2.3`; la procedencia exacta del artefacto debe mantenerse documentada.
- Dashboard es privado y Viewer lo consume durante el build. No forma parte de la cadena de dependencias runtime publicada de Core/Skill/MCP.
- MCP declara Viewer como dependencia runtime; el paquete Viewer incorpora el Dashboard compilado y el módulo de staleness, por lo que no depende de rutas del workspace durante la ejecución.
- **Pendiente de validación:** ejecutar el modo `--dry-run`, inspeccionar los manifiestos dentro de cada tarball real, confirmar la conversión de `workspace:*` y probar una instalación limpia sin workspace pnpm. La sustitución sigue siendo una expectativa del empaquetador, no una validación ya ejecutada.

### 9.13 Versionado y compatibilidad entre artefactos

- Los manifiestos mantienen versionado independiente: Core y los paquetes WASM usan actualmente `0.1.0`; Skill, Viewer y MCP usan `2.9.8`.
- No se deben igualar versiones automáticamente: cada paquete tiene ciclo de publicación propio.
- El protocolo `workspace:*` genera dependencias exactas al empaquetar; por ello, cada publicación de Skill o MCP debe consumir versiones de Core/WASM que ya estén publicadas y disponibles en el registry configurado.
- Antes de publicar, se debe confirmar que las versiones declaradas por los tarballs dependientes coinciden con artefactos existentes y compatibles. La política de compatibilidad se versiona por relación de dependencia; npmjs es el registry adoptado. La publicación permanece deshabilitada hasta configurar Trusted Publishing y aprobar un release.
- A 2026-12-16 el repositorio no tiene GitHub Releases publicados (la API de releases devuelve una lista vacía y el endpoint de latest devuelve 404). El tarball de Viewer es un canal previsto, no disponible; su enlace de descarga no debe presentarse como operativo hasta publicar el asset.



### 9.14 ChatGPT y Grok Build como plataformas objetivo

- Se incorpora un manifiesto portátil Agent Plugins en `marketplace/plugins/understand-anything/plugin.json`, junto a la implementación compartida. El formato estándar descubre las Skills del directorio `skills/` sin duplicarlas.
- Se incorpora el marketplace local del repositorio en `.agents/plugins/marketplace.json`; su `source.path` apunta a `./marketplace/plugins/understand-anything`, relativo a la raíz del repositorio. ChatGPT Desktop descubre marketplaces de repositorio; para Codex CLI se registra con `codex plugin marketplace add <owner/repo> [--ref ...]` o con `codex plugin marketplace add .` desde la copia local. `.codex/config.toml` controla la habilitación del plugin por repositorio, no define el catálogo del marketplace. La entrada actual de `.agents/plugins/marketplace.json` aún omite `policy.installation`, `policy.authentication` y `category`, exigidos por la especificación OpenAI; la instalación desde este catálogo queda pendiente de corregir y validar. Para importación administrada desde GitHub, el administrador selecciona el repositorio y establece Path = `.`.
- El paquete portable usa el manifiesto raíz `plugin.json` y descubre las Skills desde `skills/`. El plugin de Understand Anything no incluye `mcp.json`, hooks ni subagentes; su servidor MCP se distribuye como paquete npm separado. Agent Plugins permite MCP opcional, pero no se declara en este paquete.
- ChatGPT Desktop admite marketplaces de repositorio en `.agents/plugins/marketplace.json` y el formato heredado `.claude-plugin/marketplace.json`; el marketplace personal se declara en `~/.agents/plugins/marketplace.json`. Codex CLI registra marketplaces con `codex plugin marketplace add` y abre el navegador con `/plugins`.
- ChatGPT Work requiere que el plugin esté instalado y habilitado en el workspace. Las tareas cloud no ejecutan hooks de ciclo de vida del plugin; Work sincronizado admite únicamente hooks MCP definidos por administradores.
- Codex CLI admite plugins; la extensión IDE de Codex admite Skills independientes, pero no plugins.
- Grok Build Agents Window admite el formato `.cursor-plugin/plugin.json`; se documenta la misma instalación local por copia de la raíz del repositorio que Cursor, en `~/.cursor/plugins/local/understand-anything/`.
- Grok Build Terminal UI reconoce Skills globales en `~/.agents/skills/`; se incorpora el identificador `grok` a ambos instaladores para instalar las Skills sin afirmar que esa vía instala el plugin completo.
- Grok Build Terminal UI también documenta compatibilidad con plugins Claude Code, pero no se cambia el instalador para registrar marketplaces o instalar plugins completos sin un flujo explícito y validado.
- **Pendiente de validación:** instalar el marketplace en ChatGPT Desktop, comprobar el descubrimiento de Skills y validar el plugin local en Grok Build Agents Window y Terminal UI. No se ejecutaron pruebas ni instalaciones en esta etapa.


### 9.15 Clasificación de plataformas por proveedor y entorno

- La matriz de distribución se organiza por proveedor, producto y entorno de ejecución; no presenta productos del mismo proveedor como plataformas de IA independientes.
- OpenAI agrupa ChatGPT (Desktop / Work) y Codex CLI.
- Google agrupa Gemini CLI y Antigravity (IDE). Antigravity conserva el identificador técnico `antigravity` en los instaladores porque su ruta de descubrimiento de Skills es distinta de Gemini CLI.
- xAI agrupa Grok Build Agents Window y Grok Build Terminal UI. Cursor se mantiene en «Otras plataformas compatibles» como producto independiente, aunque Grok Build Agents Window pueda consumir el manifiesto compatible con Cursor.
- Anthropic agrupa Claude Code; Microsoft agrupa GitHub Copilot para VS Code y Copilot CLI.
- Las demás plataformas se conservan en una sección separada de compatibilidad, sin atribuirlas a los cinco proveedores principales.
- Esta clasificación es documental: no cambia IDs, rutas, manifiestos ni comportamiento de los instaladores.


### 9.16 Trae IDE: destinos de instalación

- El ID de instalador `trae` apunta al destino global `~/.trae/skills` para la distribución internacional del producto Trae.
- El ID de instalador `trae-cn` apunta al destino global `~/.trae-cn/skills` para Trae CN, según la documentación de Skills de TRAE.
- Ambos destinos usan el mismo formato Agent Skills y la misma implementación compartida; el identificador separado evita asumir que ambas distribuciones comparten el directorio global.
- La documentación principal de TRAE describe el formato y el soporte de Skills, pero no muestra la ruta global en esa página. La comunidad oficial de TRAE sí publica `.trae/skills` para la distribución internacional y `.trae-cn/skills` para la distribución CN. Los instaladores conservan esos destinos; la validación funcional de ambos sigue pendiente.


### 9.17 Rutas globales y directorios configurables: auditoría

- **Cline:** la ruta global `~/.cline/skills/` está documentada; coincide con los destinos de Bash y PowerShell. La documentación también reconoce `.cline/skills/` como ubicación de proyecto. Referencia: [Cline Skills](https://docs.cline.bot/customization/skills).
- **Kiro:** `~/.kiro/skills/` está documentada para el alcance global y coincide con ambos instaladores. Referencia: [Kiro Skills](https://kiro.dev/docs/skills/).
- **OpenClaw:** `~/.openclaw/skills/` es la biblioteca global administrada en el state directory predeterminado; además, carga `<workspace>/skills`, `<workspace>/.agents/skills`, `~/.agents/skills` y `skills.load.extraDirs`. Para un destino personalizado, `UA_SKILLS_DIR` debe apuntar a una raíz declarada en `skills.load.extraDirs`; al enlazar Skills fuera de esa raíz, configurar también `skills.load.allowSymlinkTargets` con el destino real del plugin. Referencia: [OpenClaw Skills](https://docs.openclaw.ai/tools/skills).
- **Nanobot:** `~/.nanobot/workspace/skills/` corresponde al workspace predeterminado. `--workspace` y `--config` permiten seleccionar otra instancia; el instalador no interpreta arbitrariamente todos los perfiles/configs. Para una instancia personalizada, establecer `UA_SKILLS_DIR` en `<workspace-configurado>/skills`. Referencias: [Nanobot Concepts](https://github.com/HKUDS/nanobot/blob/main/docs/concepts.md), [Nanobot CLI](https://github.com/HKUDS/nanobot/blob/main/docs/cli-reference.md).
- **Kimi Code CLI:** `~/.kimi-code/skills/` es el destino global predeterminado. El instalador ahora respeta `KIMI_CODE_HOME` y enlaza en `$KIMI_CODE_HOME/skills/` cuando está definido. La ubicación genérica `~/.agents/skills/` sigue siendo independiente y compartida con otras herramientas. Referencias: [Kimi Code Skills](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/skills), [Data locations](https://www.kimi.com/code/docs/en/kimi-code-cli/configuration/data-locations.html).
- **Codex:** `~/.agents/skills/` está documentada como ubicación de usuario y coincide con el destino del instalador. Referencia: [ChatGPT Skills](https://learn.chatgpt.com/docs/build-skills).
- **Devin:** Devin CLI admite Skills globales en `~/.agents/skills/<name>/SKILL.md` y también en `~/.config/devin/skills/`; en Windows, la ruta específica de configuración global es `%APPDATA%\devin\skills\`. Para distribuir el bundle completo, incluidos hooks y subagentes, se utiliza el plugin nativo `.devin-plugin/plugin.json` y `devin plugins install`. Referencias: [Devin Skills](https://docs.devin.ai/cli/extensibility/skills/overview), [Devin CLI plugins](https://docs.devin.ai/cli/extensibility/plugins/overview), [Hooks](https://docs.devin.ai/cli/extensibility/hooks/overview).
- **Hermes:** `~/.hermes/skills/` está documentada como ubicación principal global y coincide con el destino del instalador. Referencia: [Hermes Skills](https://hermesagent.com/docs/user-guide/features/skills).

**Criterio operativo:** las rutas predeterminadas se mantienen para instalaciones simples y compatibles. Ambos instaladores admiten `UA_SKILLS_DIR` como override explícito para el destino de la plataforma seleccionada; Kimi además resuelve automáticamente `KIMI_CODE_HOME`. Para OpenClaw, el override debe coincidir con una raíz que el producto ya cargue (`skills.load.extraDirs`, workspace, state dir, etc.); para Nanobot debe apuntar al `skills/` del workspace efectivo. El override debe repetirse al desinstalar, porque no se guarda configuración del usuario. No se afirma autodetección de configuraciones personalizadas.

**Devin:** se mantienen ambas modalidades: `install.sh devin` / `install.ps1 devin` enlazan Skills globales a `~/.agents/skills/`; `devin plugins install` registra el bundle nativo y añade namespace, hooks y subagentes. No son vías equivalentes.


### 9.18 Decisiones de distribución adoptadas

Las siguientes decisiones sustituyen las alternativas abiertas de la sección 8:

1. **MCP–Viewer:** `@understand-anything/mcp` declara `understand-anything-viewer` como dependencia runtime. El Viewer se resuelve desde el paquete instalado; `UNDERSTAND_ANYTHING_VIEWER_DIR` es un override administrativo y el fallback al workspace existe solo para desarrollo. La herramienta de dashboard se inicia bajo demanda.
2. **Registry:** npmjs ([registry público](https://registry.npmjs.org/)) es el registry público de los paquetes reutilizables. Los paquetes con scope `@understand-anything` declaran `publishConfig.access = public`; Viewer conserva el nombre npm no scoped ya definido. GitHub Releases queda como canal alternativo de tarballs.
3. **Identidad y atribución:** las URLs y campos `repository` apuntan a `EQ-LABS-TECH/understand-anything`. Los campos `author`/`owner` heredados de los manifiestos de plataforma se conservan sin reinterpretarlos como titularidad legal; los manifiestos npm no añaden un autor no confirmado. Las licencias y archivos de terceros se preservan y deben pasar revisión antes de publicar.
4. **Versionado:** cada paquete conserva SemVer independiente. Los consumidores declaran rangos compatibles en los tarballs publicados; `workspace:*` se conserva en los manifiestos fuente y debe convertirse durante el empaquetado.
5. **Publicación:** utilizar npm staged publishing. El script prepara y envía los tarballs a staging; una persona revisa y aprueba cada paquete con 2FA antes de publicarlo. La ejecución local requiere una sesión npm autenticada; la ejecución desde GitHub Actions debe usar Trusted Publishing OIDC con permiso exclusivo para `npm stage publish` cuando el workflow esté activo. No se habilita publicación directa desde pushes ni se guardan tokens npm en el repositorio. Referencias: [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) y [npm Staged Publishing](https://docs.npmjs.com/staged-publishing/).
6. **Dashboard:** permanece privado y se incorpora como artefacto estático en Viewer; no se publica como dependencia runtime independiente.
7. **Plugin y Skills:** el plugin sigue siendo la unidad de instalación de cada plataforma. El paquete npm `@understand-anything/skill` es la biblioteca runtime consumida por MCP; no sustituye ni representa el directorio de Skills del plugin.

**Estado de implementación:** MCP conecta Viewer como dependencia del workspace; el plugin instala Core desde npm sin pnpm ni compilación durante el uso; los manifiestos configuran npmjs como registry objetivo e incluyen archivos de licencia. No demuestra todavía que los tarballs sean instalables, que los paquetes estén publicados ni que el bootstrap funcione en una instalación limpia. Core debe publicarse antes de que el bootstrap funcione fuera del workspace.


### 9.19 Staging de releases npm

Se incorpora `pnpm release:stage` como flujo manual de release. Ejecuta `pnpm release:stage -- --dry-run` para validar builds, pruebas, tarballs y metadatos sin escribir en npm; utiliza `pnpm release:stage -- --confirm-stage` solo cuando se quiera enviar los paquetes a staging. El script:

1. exige Node.js `>=22.14.0`, la versión de pnpm fijada con integrity hash en ambos workspaces y la utilidad `tar`; el modo `--confirm-stage` también exige npm CLI `>=11.15.0`;
2. instala con lockfile congelado y valida el workspace raíz del repositorio (lint, tests y build de homepage), luego instala y valida el workspace del plugin con `pnpm run validate`;
3. empaqueta cada componente en el orden de dependencias;
4. inspecciona el manifiesto de cada tarball para rechazar dependencias `workspace:` y scripts de ciclo de vida que puedan ejecutarse durante la instalación del consumidor (`preinstall`, `install`, `postinstall`, `prepare`, `prepublish`, `predependencies`, `dependencies`, `postdependencies`); conserva `prepack`, que es necesario para generar los artefactos antes de empaquetar;
5. verifica README y LICENSE, binarios WASM, `BUILD.md`, `.swift-grammar-pin`, `dist/`, ejecutables y recursos del Viewer; También confirma que todos los entry points declarados en `main`, `types`, `bin` y `exports` existan dentro del tarball; `prepack` se conserva para el ciclo de empaquetado y no se ejecuta al instalar el tarball publicado desde npm;
6. en modo `--confirm-stage`, ejecuta `npm stage publish` para cada tarball, sin ejecutar aprobación ni publicación directa; el modo `--dry-run` no escribe en npm.

**Aprobación:** revisar las versiones staged en npmjs.com y aprobar cada una con 2FA. Si el nombre del paquete aún no existe, npm puede crear el placeholder público `0.0.0-stage`; el contenido staged no queda disponible hasta su aprobación. Una falla intermedia puede dejar paquetes anteriores staged, pero ninguno se publica automáticamente.

**Bloqueo operativo:** antes de ejecutar el script, confirmar la propiedad del scope `@understand-anything`, disponibilidad de `understand-anything-viewer` y permisos de publicación. El script no se ha ejecutado y no se ha enviado ningún paquete a npm.


### 9.20 Cierre de Devin, Trae y rutas configurables

- Devin tiene manifiesto nativo en `marketplace/plugins/understand-anything/.devin-plugin/plugin.json`, con nombre y versión alineados al plugin compartido. El plugin registra hooks de ciclo de vida en `hooks.json` en la raíz (formato Devin, sin wrapper `hooks`) y conserva los agentes en `agents/`; los scripts referencian el directorio del plugin mediante `CLAUDE_PLUGIN_ROOT`. La instalación global documentada es `devin plugins install EQ-LABS-TECH/understand-anything#marketplace/plugins/understand-anything`; el instalador genérico conserva `devin` como modalidad de Skills globales en `~/.agents/skills`; el plugin nativo es la modalidad completa.
- El plugin se carga en sesiones locales de CLI/Desktop y en sesiones cloud. Los subagentes personalizados solo se cargan en CLI/Desktop; las sesiones cloud ejecutan hooks de comando, pero omiten hooks de prompt y el evento `SessionEnd`.
- Devin descubre Skills de proyecto en `.agents/skills/<skill-name>/SKILL.md`; la distribución global mediante plugin añade namespace y permite distribuir hooks/agentes del bundle.
- Trae con ID de instalador `trae` usa `~/.trae/skills/` global y `.trae/skills/` de proyecto. Trae CN con ID `trae-cn` usa `~/.trae-cn/skills/` global y `.trae/skills/` de proyecto, según la [documentación de Skills de TRAE](https://docs.trae.cn/ide_skills) y la [comunidad oficial de Trae](https://forum.trae.cn/t/topic/2395). Son dos destinos de instalación del mismo producto, no proveedores de IA distintos.
- Ambos instaladores admiten `UA_SKILLS_DIR` para dirigir la instalación/desinstalación de la plataforma seleccionada a una raíz explícita. El usuario debe mantener el mismo valor en ambos comandos.
- Kimi respeta `KIMI_CODE_HOME` y usa su subdirectorio `skills/`; sin variable, conserva `~/.kimi-code/skills/`.
- OpenClaw y Nanobot mantienen sus destinos predeterminados. Para OpenClaw, un override debe estar ya declarado como raíz de Skills cargada por el producto; para Nanobot, debe ser el subdirectorio `skills/` del workspace efectivo. El instalador no modifica configuración ajena ni intenta inferir un workspace ambiguo.
- La prueba de consistencia de los instaladores cubre los IDs, rutas predeterminadas, override explícito, variable de Kimi y manifiesto Devin. No se ejecutó la suite: las verificaciones siguen pendientes hasta la fase autorizada de validación.


### 9.21 Registro de validación y pendientes (2026-12-07)

Esta sección prevalece sobre las notas de validación pendientes de las subsecciones anteriores cuando exista evidencia posterior. Las descripciones históricas se conservan para trazabilidad.

**Validación local ejecutada en `fix/mcp-remote-dashboard-history-newline`:**

- `pnpm --filter @understand-anything/mcp test`: 3 archivos y 18 pruebas aprobadas.
- `pnpm validate`: builds de Core, Dashboard, Viewer y TypeScript correctos; Core 49 archivos / 1082 pruebas aprobadas / 1 omitida; Dashboard 20 archivos / 135 pruebas aprobadas; Viewer 1 archivo / 12 pruebas aprobadas; MCP 3 archivos / 18 pruebas aprobadas; suite del plugin 23 archivos / 616 pruebas aprobadas / 11 omitidas.
- La corrección de snapshots históricos MCP conserva el salto de línea final, coincide con el SHA-256 del manifiesto y produce JSON legible; la prueba específica está incluida en las 18 pruebas MCP.
- Se corrigió una línea de ayuda sin comentar en `install.sh`, que intentaba ejecutar el texto descriptivo como comando; se añadió una prueba de regresión al harness raíz. Esa prueba todavía no se ha ejecutado.

**Pendientes que siguen abiertos y evidencia requerida:**

| Área | Estado | Evidencia necesaria para cerrar |
| --- | --- | --- |
| Workspace raíz | Pendiente | Ejecutar `pnpm lint`, `pnpm test` y `pnpm build` en esta rama. |
| CI multiplataforma | Pendiente | Checks de GitHub Actions en Linux y Windows asociados al PR. No existen ejecuciones para esta rama mientras no se abra PR. |
| Empaquetado npm | Pendiente | Ejecutar `pnpm release:stage -- --dry-run`; inspeccionar los seis tarballs y sus manifiestos, entry points, binarios y licencias. |
| Instalación externa | Pendiente | Instalar Core, Skill, MCP y Viewer desde paquetes publicados o staged aprobados en proyectos limpios; verificar el bootstrap y el arranque MCP–Viewer. |
| Instaladores | Pendiente | Ejecutar instalación, actualización y desinstalación en macOS/Linux y Windows; correr el harness raíz tras la corrección. |
| Plataformas | Pendiente | Validar manifiestos e instalación limpia en cada plataforma declarada; no inferir compatibilidad por la consistencia estática de los manifiestos. |
| npm y Trusted Publishing | Bloqueado por acceso externo | Confirmar propiedad y permisos del scope `@understand-anything`, disponibilidad del nombre `understand-anything-viewer`, configurar OIDC y comprobar permisos del workflow. No se dispone de evidencia de acceso a esas cuentas desde esta revisión. |
| Staging y aprobación npm | Bloqueado por autorización y credenciales | Ejecutar `--confirm-stage` con sesión npm autorizada; revisar cada paquete staged y aprobarlo manualmente con 2FA. No se ha publicado ni staged ningún paquete. |
| Licencias y procedencia WASM | Bloqueado por revisión legal | Resolver la discrepancia entre metadatos upstream ISC y el texto MIT del LICENSE de Dart; documentar y aprobar la procedencia del binario Swift antes de distribuirlo. |
| Matriz de compatibilidad | Pendiente | Registrar resultados funcionales por lenguaje, sistema operativo, plataforma e integración, incluidas limitaciones explícitas. |

**Límite de alcance:** no se debe marcar como completada la independencia de distribución, ni aprobar los criterios AC-01 a AC-10, a partir de `pnpm validate`. La validación local demuestra el build y las suites del plugin; no demuestra empaquetado, instalación externa, publicación, licencias ni compatibilidad integral.


### 9.22 Contrato de los dos puntos de entrada de Claude Code

El repositorio contiene dos directorios `.claude-plugin/` porque ofrece dos formas distintas de descubrir e instalar los recursos de Claude Code. No son dos copias equivalentes del mismo plugin.

1. **Marketplace del repositorio — `.claude-plugin/marketplace.json`:** declara el catálogo publicado desde la raíz del repositorio. Su entrada utiliza `git-subdir` y dirige la instalación al directorio `marketplace/plugins/understand-anything`.
2. **Plugin de compatibilidad en la raíz — `.claude-plugin/plugin.json`:** permite instalar la raíz del repositorio como plugin desde un origen local, flujo utilizado por `Chat: Install Plugin from Source`. Sus campos `skills` y `agents` apuntan explícitamente a los recursos compartidos dentro de `marketplace/plugins/understand-anything/`. Este manifiesto expone esos componentes; no sustituye al bundle completo distribuido desde el marketplace.
3. **Plugin distribuible — `marketplace/plugins/understand-anything/.claude-plugin/plugin.json`:** es el manifiesto del plugin real que consume la entrada `git-subdir`. Su raíz contiene las Skills, agentes, hooks, scripts y demás recursos propios del plugin; las rutas convencionales se resuelven desde ese directorio.

La implementación compartida permanece en `marketplace/plugins/understand-anything/`. Los manifiestos son puntos de entrada de plataforma y no deben duplicar los recursos ni sus implementaciones.

**Regla de mantenimiento:** conservar ambos niveles mientras se soporten tanto la instalación desde el marketplace remoto como la instalación local desde la raíz. Mantener alineados los metadatos comunes y la versión del plugin; las rutas de componentes deben seguir siendo relativas a la raíz de cada manifiesto. Si se elimina el manifiesto raíz, primero debe retirarse o sustituirse el flujo `Chat: Install Plugin from Source` y validarse la alternativa. No eliminar ni mover ninguno de los dos directorios como una limpieza de duplicados.

**Validación requerida:** ejecutar `claude plugin validate .` para revisar el marketplace y el manifiesto de la raíz, y `claude plugin validate marketplace/plugins/understand-anything` para revisar el plugin distribuible. Después, probar la instalación local y la instalación desde el marketplace en entornos limpios. La validación estática de JSON no demuestra por sí sola que ambas instalaciones carguen todos los componentes esperados.
