import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const skill = readFileSync(resolve(__dirname, '../../../skills/understand/SKILL.md'), 'utf-8');
const hook = readFileSync(resolve(__dirname, '../../../hooks/auto-update-prompt.md'), 'utf-8');
const analyzer = readFileSync(resolve(__dirname, '../../../agents/file-analyzer.md'), 'utf-8');

describe('incremental execution contract', () => {
  it.each([skill, hook])('uses the deterministic incremental helpers and plan', content => {
    for (const token of ['prepare-incremental.mjs', 'finalize-incremental.mjs', 'filesToReanalyze', 'batch-existing.json', 'incremental-plan.json', 'PARTIAL_UPDATE', 'ARCHITECTURE_UPDATE', 'FULL_UPDATE']) expect(content).toContain(token);
    expect(content).toMatch(/artefactos generados[\s\S]{0,260}(?:no avances|no actualices)[\s\S]{0,120}meta\.json/i);
  });
  it('keeps partial updates directed and escalates architecture only when requested', () => {
    expect(skill).toMatch(/PARTIAL_UPDATE[\s\S]{0,260}(?:No despaches|no ejecutes)[\s\S]{0,120}(?:arquitectura|architecture)[\s\S]{0,120}(?:tour|recorrido)/i);
    expect(skill).toMatch(/ARCHITECTURE_UPDATE[\s\S]{0,240}(?:architecture-analyzer|arquitectura)[\s\S]{0,180}(?:tour-builder|tour)/i);
    expect(skill).toMatch(/ambas acciones incrementales[\s\S]{0,180}assemble-reviewer/i);
    expect(hook).toMatch(/PARTIAL_UPDATE[\s\S]{0,220}(?:no despaches|no despacha)[\s\S]{0,120}(?:agentes|architecture-analyzer)/i);
  });
  it('preserves explicit graph review without making it part of automatic updates', () => {
    expect(skill).toContain('--review');
    expect(skill).toMatch(/invocación manual[\s\S]{0,220}graph-reviewer/i);
    expect(hook).toMatch(/No despaches assemble-reviewer ni graph-reviewer para actualizaciones automáticas/i);
  });
  it.each([skill, hook])('requires deterministic symbol validation and a bounded repair', content => {
    for (const token of ['incremental-symbol-baseline.json', 'validate-incremental-symbols.mjs', 'incremental-symbol-report.json', 'prepare-symbol-retry.mjs', 'incremental-symbol-retry.json', 'previousSymbols', 'missingSymbols']) expect(content).toContain(token);
    expect(content).toMatch(/(?:independiente|independientemente)[\s\S]{0,100}comprobación[\s\S]{0,100}símbolos/i);
    expect(content).toMatch(/(?:un único reintento|una reparación|como máximo una reparación) dirigida/i);
  });
  it('accounts for every previous symbol, including nested class methods', () => {
    expect(analyzer).toContain('previousSymbols');
    expect(analyzer).toContain('classes[].methods');
    expect(analyzer).toMatch(/inventario explícito[\s\S]{0,180}previousSymbols/i);
    expect(analyzer).toMatch(/ID y nombre[\s\S]{0,160}(?:eliminado|silenciosamente)/i);
    expect(analyzer).toMatch(/símbolos nuevos[\s\S]{0,100}filtro de significancia/i);
  });
});
