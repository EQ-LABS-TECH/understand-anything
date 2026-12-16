import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const skill = readFileSync(resolve(__dirname, '../../../skills/understand/SKILL.md'), 'utf-8');
const hook = readFileSync(resolve(__dirname, '../../../hooks/auto-update-prompt.md'), 'utf-8');
const analyzer = readFileSync(resolve(__dirname, '../../../agents/file-analyzer.md'), 'utf-8');

function assertContains(content, token, context) {
  expect(content.includes(token), `${context}: falta "${token}"`).toBe(true);
}
function assertMatches(content, pattern, context) {
  expect(pattern.test(content), `${context}: no cumple el patrón ${pattern}`).toBe(true);
}

describe('incremental execution contract', () => {
  it.each([skill, hook])('uses the deterministic incremental helpers and plan', content => {
    for (const token of ['prepare-incremental.mjs', 'finalize-incremental.mjs', 'filesToReanalyze', 'batch-existing.json', 'incremental-plan.json', 'PARTIAL_UPDATE', 'ARCHITECTURE_UPDATE', 'FULL_UPDATE']) assertContains(content, token, 'Contrato incremental');
    assertMatches(content, /artefactos generados[\\s\\S]{0,260}(?:no avances|no actualices)[\\s\\S]{0,120}meta\\.json/i, 'Protección de metadatos para artefactos generados');
  });
  it('keeps partial updates directed and escalates architecture only when requested', () => {
    assertMatches(skill, /PARTIAL_UPDATE[\\s\\S]{0,260}(?:No despaches|no ejecutes)[\\s\\S]{0,120}(?:arquitectura|architecture)[\\s\\S]{0,120}(?:tour|recorrido)/i, 'Actualización parcial');
    assertMatches(skill, /ARCHITECTURE_UPDATE[\\s\\S]{0,240}(?:architecture-analyzer|arquitectura)[\\s\\S]{0,180}(?:tour-builder|tour)/i, 'Actualización de arquitectura');
    assertMatches(skill, /ambas acciones incrementales[\\s\\S]{0,180}assemble-reviewer/i, 'Revisión manual');
    assertMatches(hook, /PARTIAL_UPDATE[\\s\\S]{0,220}(?:no despaches|no despacha)[\\s\\S]{0,120}(?:agentes|architecture-analyzer)/i, 'Agentes en actualización parcial');
  });
  it('preserves explicit graph review without making it part of automatic updates', () => {
    assertContains(skill, '--review', 'Revisión manual');
    assertMatches(skill, /invocación manual[\\s\\S]{0,220}graph-reviewer/i, 'Revisor de grafo');
    assertMatches(hook, /No despaches assemble-reviewer ni graph-reviewer para actualizaciones automáticas/i, 'Revisión automática');
  });
  it.each([skill, hook])('requires deterministic symbol validation and a bounded repair', content => {
    for (const token of ['incremental-symbol-baseline.json', 'validate-incremental-symbols.mjs', 'incremental-symbol-report.json', 'prepare-symbol-retry.mjs', 'incremental-symbol-retry.json', 'previousSymbols', 'missingSymbols']) assertContains(content, token, 'Validación incremental de símbolos');
    assertMatches(content, /(?:independiente|independientemente)[\\s\\S]{0,100}comprobación[\\s\\S]{0,100}símbolos/i, 'Validación independiente de símbolos');
    assertMatches(content, /(?:un único reintento|una reparación|como máximo una reparación) dirigida/i, 'Límite de reparación');
  });
  it('accounts for every previous symbol, including nested class methods', () => {
    assertContains(analyzer, 'previousSymbols', 'Inventario de símbolos previos');
    assertContains(analyzer, 'classes[].methods', 'Métodos anidados');
    assertMatches(analyzer, /inventario explícito[\\s\\S]{0,180}previousSymbols/i, 'Inventario explícito');
    assertMatches(analyzer, /ID y nombre[\\s\\S]{0,160}(?:eliminado|silenciosamente)/i, 'Diagnóstico de símbolos omitidos');
    assertMatches(analyzer, /símbolos nuevos[\\s\\S]{0,100}filtro de significancia/i, 'Filtro de significancia');
  });
});
