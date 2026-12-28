import { mkdtempSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { resolveUaDir, resolveUaPath } from '../../hooks/ua-data-path.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));

describe('UA data path boundary', () => {
  it('rejects traversal outside the selected data directory', () => {
    const root = mkdtempSync(join(tmpdir(), 'ua-path-root-'));
    try {
      expect(() => resolveUaPath(root, '..', 'outside.json'))
        .toThrow(/escapes the UA data directory/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it.each(['.ua', '.understand-anything'])('rejects linked %s roots', (name) => {
    const root = mkdtempSync(join(tmpdir(), 'ua-path-root-'));
    const external = mkdtempSync(join(tmpdir(), 'ua-path-external-'));
    try {
      symlinkSync(external, join(root, name), process.platform === 'win32' ? 'junction' : 'dir');
      expect(() => resolveUaDir(root)).toThrow(/symbolic links are not allowed/);
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(external, { recursive: true, force: true });
    }
  });

  it('rejects linked nested directories', () => {
    const root = mkdtempSync(join(tmpdir(), 'ua-path-root-'));
    const external = mkdtempSync(join(tmpdir(), 'ua-path-external-'));
    try {
      mkdirSync(join(root, '.ua'));
      symlinkSync(external, join(root, '.ua', 'intermediate'), process.platform === 'win32' ? 'junction' : 'dir');
      expect(() => resolveUaPath(root, 'intermediate', 'batch-1.json'))
        .toThrow(/symbolic links are not allowed/);
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(external, { recursive: true, force: true });
    }
  });
});
