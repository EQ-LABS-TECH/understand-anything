# Contribuir a Understand Anything

Gracias por tu interés en contribuir a Understand Anything. Esta guía describe cómo preparar cambios, validarlos y proponerlos para revisión.

## Formas de contribuir

- **Informar errores:** abre una incidencia con pasos de reproducción y evidencia.
- **Proponer funcionalidades:** describe el problema, el caso de uso y el resultado esperado.
- **Mejorar documentación:** sigue el estándar UA y redacta la documentación propia en español.
- **Contribuir código:** corrige errores, incorpora funcionalidades o mejora el rendimiento.
- **Mejorar pruebas:** añade cobertura para comportamientos, contratos y casos límite.

## Preparar el entorno

### Requisitos

- Node.js versión 26 o superior.
- pnpm 12.30.1, según el campo packageManager de la raíz y del plugin.
- Git.

### Obtener el repositorio

```bash
git clone https://github.com/EQ-LABS-TECH/understand-anything.git
cd understand-anything
```

### Instalar dependencias

```bash
pnpm install
pnpm --dir marketplace/plugins/understand-anything install
```

El repositorio contiene el workspace principal y un workspace independiente para el plugin distribuible. Instala las dependencias de ambos cuando el cambio afecte a los dos.

## Validación

Desde la raíz del repositorio:

```bash
pnpm lint
pnpm lint:md
pnpm test
pnpm build
```

Para validar el plugin distribuible:

```bash
pnpm --dir marketplace/plugins/understand-anything validate
```

Para validar un paquete específico, consulta primero su package.json y ejecuta el script desde el workspace del plugin. Por ejemplo:

```bash
pnpm --dir marketplace/plugins/understand-anything --filter @understand-anything/core build
pnpm --dir marketplace/plugins/understand-anything --filter @understand-anything/core test
```

No marques una validación como ejecutada si solo se revisó su comando o configuración. Registra el entorno, el comando exacto y el resultado observado.

## Flujo de cambios

1. Sincroniza tu rama de trabajo con la rama base acordada.
2. Comprueba el estado del árbol de trabajo antes de modificar archivos.
3. Realiza un cambio acotado y coherente.
4. Añade o actualiza las pruebas y documentos afectados.
5. Ejecuta las validaciones pertinentes.
6. Revisa el diff completo, incluidos archivos añadidos, modificados, renombrados y eliminados.
7. Prepara un commit con un mensaje descriptivo.
8. Abre una solicitud de cambios cuando corresponda y atiende las observaciones de revisión.

No incluyas en un mismo cambio modificaciones ajenas a su objetivo. No publiques paquetes, despliegues ni integres cambios en la rama principal sin las autorizaciones requeridas por el proceso de mantenimiento.

## Convención de commits

Utiliza mensajes breves y descriptivos, preferiblemente con estos prefijos:

- feat: nueva funcionalidad.
- fix: corrección de comportamiento.
- docs: cambios documentales.
- test: pruebas nuevas o actualizadas.
- refactor: reorganización interna sin cambio funcional intencional.
- build: compilación, empaquetado o dependencias.
- ci: automatización de integración continua.
- chore: mantenimiento general.

## Pruebas

- Utiliza Vitest para las suites JavaScript y TypeScript.
- Mantén las pruebas junto al paquete o área que verifican, de acuerdo con su estructura actual.
- Cubre resultados correctos, errores, límites y compatibilidad.
- Para cambios en instaladores, valida los sistemas operativos y destinos afectados; las pruebas estáticas no sustituyen una instalación real.
- Para cambios documentales, valida Markdown, nomenclatura, metadatos y enlaces.

El benchmark de repositorios grandes está descrito en docs/benchmarks/UA-RUN-001_Procedimiento_Benchmark_Monorepos_Grandes.md. Utilízalo cuando el cambio requiera evidencia de escala, duración o memoria que no pueda obtenerse con fixtures de CI.

## Estilo de código

- Mantén TypeScript en modo estricto.
- Define tipos explícitos para entradas y salidas públicas.
- Prefiere unknown a any cuando el tipo sea realmente desconocido.
- Sigue el estilo, formato y organización existentes en el paquete afectado.
- Mantén las funciones y módulos enfocados.
- Evita dependencias entre el plugin portable y archivos que solo existan en la raíz del repositorio contenedor.

## Documentación y localización

La documentación propia se redacta en español y sigue docs/engineering/UA-STD-001_Estandar_Documental.md. Los archivos de localización que generan contenido en otros idiomas son recursos funcionales y se mantienen separados de la documentación normativa.

Antes de añadir o modificar documentación heredada, evalúa su vigencia y valor. No la conviertas automáticamente en normativa ni la elimines sin revisar el conocimiento que contiene.

## Informes de errores

Incluye, cuando corresponda, descripción del problema, pasos mínimos para reproducirlo, resultado esperado y observado, sistema operativo, versiones de Node.js y pnpm, salida completa del error y registros o fixtures que permitan verificar el caso.

## Propuestas de funcionalidades

Describe el problema, los usuarios afectados, el comportamiento esperado, las alternativas consideradas y las implicaciones de arquitectura o compatibilidad.

## Lista de comprobación para solicitudes de cambios

- [ ] El cambio respeta las convenciones del repositorio.
- [ ] Se añadieron o actualizaron las pruebas pertinentes.
- [ ] Se ejecutaron y registraron las validaciones afectadas.
- [ ] La documentación propia está en español y sigue el estándar UA.
- [ ] Se revisó el diff completo y no hay cambios ajenos al alcance.
- [ ] Se identificaron riesgos, limitaciones y validaciones pendientes.
- [ ] Las versiones de paquetes y manifiestos se actualizaron cuando corresponde.
- [ ] No se publicó ni desplegó nada sin autorización.

## Revisión y ayuda

Las solicitudes de cambios se revisan mediante los controles automatizados y la revisión de los mantenedores. Para preguntas o incidencias, utiliza los canales habilitados en el repositorio y consulta primero la documentación vigente.

Al contribuir, aceptas que tus aportaciones se distribuyan bajo la licencia MIT del proyecto.

Gracias por ayudar a mejorar Understand Anything.
