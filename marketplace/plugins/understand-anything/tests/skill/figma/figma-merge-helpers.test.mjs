import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  loadAnalysisBatches,
  loadUsableDesignGraph,
} from '../../../skills/understand-figma/figma-merge-helpers.mjs';

describe('Figma merge helper file boundaries', () => {
  it.runIf(process.platform !== 'win32')('does not read a symlinked analysis batch', () => {
    const root = mkdtempSync(join(tmpdir(), 'ua-figma-batches-'));
    const external = mkdtempSync(join(tmpdir(), 'ua-figma-batch-external-'));
    try {
      writeFileSync(join(external, 'private.json'), JSON.stringify({ nodes: [{ id: 'external' }] }));
      symlinkSync(
        join(external, 'private.json'),
        join(root, 'analysis-batch-external.json'),
        'file',
      );
      const warnings = [];
      expect(loadAnalysisBatches(root, { warn: (message) => warnings.push(message) })).toEqual([]);
      expect(warnings.join('\n')).toContain('symbolic links');
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(external, { recursive: true, force: true });
    }
  });

  it.runIf(process.platform !== 'win32')('rejects a symlinked persisted design graph', () => {
    const root = mkdtempSync(join(tmpdir(), 'ua-figma-graph-'));
    const external = mkdtempSync(join(tmpdir(), 'ua-figma-graph-external-'));
    try {
      const graphPath = join(root, 'knowledge-graph.json');
      const externalPath = join(external, 'knowledge-graph.json');
      writeFileSync(externalPath, JSON.stringify({ kind: 'design', nodes: [], edges: [] }));
      symlinkSync(externalPath, graphPath, 'file');
      expect(loadUsableDesignGraph(graphPath, {
        validateGraph: () => ({ success: true }),
      })).toBeNull();
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(external, { recursive: true, force: true });
    }
  });
});
