import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(__dirname, '../../..');
const scanScript = join(pluginRoot, 'skills', 'understand-figma', 'figma-scan.mjs');
const mergeScript = join(pluginRoot, 'skills', 'understand-figma', 'figma-merge.mjs');

describe('Figma scripts UA data directory boundary', () => {
  it.each(['.ua', '.understand-anything'])(
    'rejects an externally linked %s directory before reading or writing',
    (dataDirName) => {
      const projectRoot = mkdtempSync(join(tmpdir(), 'ua-figma-project-'));
      const external = mkdtempSync(join(tmpdir(), 'ua-figma-external-'));
      try {
        symlinkSync(
          external,
          join(projectRoot, dataDirName),
          process.platform === 'win32' ? 'junction' : 'dir',
        );

        const scan = spawnSync(
          process.execPath,
          [scanScript, projectRoot, 'https://www.figma.com/file/1234567890123456789012/Test'],
          { encoding: 'utf8' },
        );
        const merge = spawnSync(process.execPath, [mergeScript, projectRoot], {
          encoding: 'utf8',
        });

        expect(scan.status).not.toBe(0);
        expect(scan.stderr).toContain('Unsafe UA data path');
        expect(merge.status).not.toBe(0);
        expect(merge.stderr).toContain('Unsafe UA data path');
      } finally {
        rmSync(projectRoot, { recursive: true, force: true });
        rmSync(external, { recursive: true, force: true });
      }
    },
  );
});
