import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '../../..');
const graphConsumerSkills = ['understand-chat', 'understand-explain', 'understand-diff', 'understand-onboard', 'understand-domain'];

describe('graph-consuming skills', () => {
  it.each(graphConsumerSkills)('%s checks graph freshness within the project boundary', skillName => {
    const content = readFileSync(resolve(repoRoot, 'skills', skillName, 'SKILL.md'), 'utf-8');
    for (const token of ['gitCommitHash', 'git rev-parse HEAD', 'git rev-parse --verify --end-of-options "${GRAPH_COMMIT_RAW}^{commit}"', 'git diff --name-only "$GRAPH_COMMIT" HEAD -- .', 'git diff --cached --name-only -- .', 'git diff --name-only -- .', 'git ls-files --others --exclude-standard -- .']) expect(content).toContain(token);
    expect(content).toMatch(/pathspec -- \. es obligatorio/i);
    expect(content).toMatch(/diferencia de hashes no implica obsolescencia/i);
    expect(content).toMatch(/(?:Ignora el directorio de datos seleccionado|Ignora UA_DIR)/i);
    expect(content).toMatch(/advierte[\s\S]{0,220}ejecutar \/understand/i);
    expect(content).not.toContain('git diff --name-only "$GRAPH_COMMIT_RAW" HEAD -- .');
  });
  it('understand-domain skips the existing-graph preflight when --full is selected', () => {
    const content = readFileSync(resolve(repoRoot, 'skills', 'understand-domain', 'SKILL.md'), 'utf-8');
    expect(content).toContain('--full');
    expect(content).toMatch(/Si el grafo existe y la comprobación termina[\s\S]{0,220}Con --full, omite la comprobación previa/i);
    expect(content).toMatch(/Si existe y no se indicó --full, comprueba su vigencia/i);
  });
});
