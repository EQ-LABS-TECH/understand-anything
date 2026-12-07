## Resumen

<!-- Describe en una o dos frases qué cambia este PR y por qué. -->

## Incidencias relacionadas

<!-- Ejemplo: Closes #123 o Refs #456. Dejar vacío si no hay incidencia. -->

## Cambios incluidos

<!-- Enumera los cambios funcionales, técnicos y documentales relevantes. -->

## Validación ejecutada

Marca únicamente las comprobaciones que realmente se ejecutaron:

- [ ] `pnpm install --frozen-lockfile` en la raíz del repositorio.
- [ ] `pnpm lint`.
- [ ] `pnpm test`.
- [ ] `pnpm build`.
- [ ] `pnpm --dir marketplace/plugins/understand-anything install --frozen-lockfile`.
- [ ] `pnpm --dir marketplace/plugins/understand-anything validate`.
- [ ] Pruebas específicas de los paquetes afectados (indicar el comando y resultado).
- [ ] `pnpm --dir marketplace/plugins/understand-anything release:stage -- --dry-run` (cuando el cambio afecte a distribución o empaquetado).
- [ ] Prueba manual de los flujos afectados (describir entorno y resultado).
- [ ] GitHub Actions CI en Linux y Windows aprobadas.

## Versionado y distribución

- [ ] No requiere cambio de versión (documentación, pruebas o cambio interno sin release).
- [ ] Versiones actualizadas según la política SemVer independiente de los paquetes afectados.
- [ ] Versiones de los manifiestos de plataforma alineadas cuando cambie la versión del plugin.
- [ ] No se ejecutó publicación npm ni aprobación de paquetes staged como parte de este PR.

## Riesgos y limitaciones

<!-- Indica incompatibilidades, validaciones pendientes, bloqueos externos o riesgos conocidos. -->
