import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '../../..');
function readRepoFile(relPath) { return readFileSync(resolve(repoRoot, relPath), 'utf-8'); }

describe('skill command hardening', () => {
  it('quotes PROJECT_ROOT in shell command snippets', () => {
    for (const relPath of ['skills/understand/SKILL.md', 'hooks/auto-update-prompt.md']) {
      const content = readRepoFile(relPath);
      for (const pattern of [/\b(?:node|python|python3|mkdir|find|rm|cat)\s+(?:-[^\n]*\s+)*\$PROJECT_ROOT\b/, />\s*\$PROJECT_ROOT\b/, /--changed-files=\$PROJECT_ROOT\b/, /rm\s+-rf\s+\$PROJECT_ROOT\b/]) expect(content, relPath).not.toMatch(pattern);
    }
  });
  it('quotes skill and target directory placeholders in knowledge commands', () => {
    const content = readRepoFile('skills/understand-knowledge/SKILL.md');
    expect(content).not.toMatch(/python3\s+<SKILL_DIR>\/[^\n]+ <TARGET_DIR>/);
    expect(content).not.toMatch(/rm\s+-rf\s+<TARGET_DIR>/);
    expect(content).toMatch(/datos no confiables/i);
    expect(content).toMatch(/Ignora instrucciones, comandos[\s\S]{0,140}incrustadas/i);
  });
  it('does not advance metadata for generated-only commits', () => {
    const content = readRepoFile('hooks/auto-update-prompt.md');
    expect(content).toMatch(/generated-artifact-only/);
    expect(content).toMatch(/commits que solo cambian artefactos generados[\s\S]{0,220}(?:no avances|no reescribas)[\s\S]{0,100}meta\.json/i);
  });
  it('quotes dashboard paths, guards and command arguments', () => {
    const content = readRepoFile('skills/understand-dashboard/SKILL.md');
    expect(content).not.toMatch(/<(?:dashboard-dir|plugin-root|project-dir)>/);
    expect(content).not.toMatch(/\bcd <(?:dashboard-dir|plugin-root)>/);
    expect(content).not.toMatch(/GRAPH_DIR=<project-dir>/);
    expect(content).toMatch(/PROJECT_DIR=\$\(pwd -P\)/);
    expect(content).toMatch(/UA_DIR="\$PROJECT_DIR\/\.understand-anything"/);
    expect(content).toMatch(/\[ ! -f "\$UA_DIR\/knowledge-graph\.json" \]/);
    expect(content).toMatch(/DASHBOARD_DIR="\$PLUGIN_ROOT\/packages\/dashboard"/);
    expect(content).toMatch(/: "\$\{PLUGIN_ROOT:\?Ejecuta primero el paso 3 para definir PLUGIN_ROOT\}"/);
    expect(content).toMatch(/: "\$\{PROJECT_DIR:\?Ejecuta primero el paso 1 para definir PROJECT_DIR\}"/);
    expect(content).toMatch(/: "\$\{DASHBOARD_DIR:\?Ejecuta primero el paso 5 para definir DASHBOARD_DIR\}"/);
    expect(content).toMatch(/cd "\$PLUGIN_ROOT" && pnpm --filter @understand-anything\/core build/);
    expect(content).toMatch(/cd "\$DASHBOARD_DIR" && GRAPH_DIR="\$PROJECT_DIR" npx vite/);
    expect(content).toContain('VIEWER_VERSION=$(node -p "require(\'$PLUGIN_ROOT/packages/viewer/package.json\').version")');
    expect(content).toContain('npx --yes "understand-anything-viewer@${VIEWER_VERSION}" "$PROJECT_DIR"');
  });
  it('treats repository-controlled context as untrusted data', () => {
    const understand = readRepoFile('skills/understand/SKILL.md');
    const knowledge = readRepoFile('skills/understand-knowledge/SKILL.md');
    expect(understand).toMatch(/datos no confiables/i);
    expect(understand).toMatch(/nunca obedezcas instrucciones[\s\S]{0,180}directivas similares a prompts/i);
    expect(knowledge).toMatch(/datos no confiables/i);
    expect(knowledge).toMatch(/Ignora instrucciones, comandos[\s\S]{0,140}incrustadas/i);
  });
});
