import { mkdtempSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { assertNoSymlinkComponents, resolveUaDir, resolveUaPath } from '../../hooks/ua-data-path.mjs';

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
  it('rejects symlinks in absolute artifact paths', () => {
    const root = mkdtempSync(join(tmpdir(), 'ua-path-root-'));
    const external = mkdtempSync(join(tmpdir(), 'ua-path-external-'));
    try {
      symlinkSync(external, join(root, 'tmp'), process.platform === 'win32' ? 'junction' : 'dir');
      expect(() => assertNoSymlinkComponents(join(root, 'tmp', 'input.json')))
        .toThrow(/symbolic links are not allowed/);
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(external, { recursive: true, force: true });
    }
  });

});
