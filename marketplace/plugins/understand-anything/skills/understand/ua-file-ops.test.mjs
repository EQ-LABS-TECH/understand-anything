import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createUaFileOps } from './ua-file-ops.mjs';

let projectRoot;
let externalRoot;

afterEach(() => {
  if (projectRoot) rmSync(projectRoot, { recursive: true, force: true });
  if (externalRoot) rmSync(externalRoot, { recursive: true, force: true });
  projectRoot = undefined;
  externalRoot = undefined;
});

describe('UA file operations', () => {
  it('reads and atomically writes regular files inside the selected data directory', () => {
    projectRoot = mkdtempSync(join(tmpdir(), 'ua-file-ops-project-'));
    const ops = createUaFileOps(projectRoot);
    const directory = ops.ensureDirectory(join(projectRoot, '.ua', 'intermediate'));
    const file = join(directory, 'state.json');
    ops.writeJsonAtomic(file, { safe: true });
    expect(ops.readJson(file)).toEqual({ safe: true });
  });

  it('rejects a symlinked intermediate directory before reading or writing', () => {
    projectRoot = mkdtempSync(join(tmpdir(), 'ua-file-ops-project-'));
    externalRoot = mkdtempSync(join(tmpdir(), 'ua-file-ops-external-'));
    mkdirSync(join(projectRoot, '.ua'));
    writeFileSync(join(externalRoot, 'outside.json'), '{"external":true}');
    symlinkSync(externalRoot, join(projectRoot, '.ua', 'intermediate'), process.platform === 'win32' ? 'junction' : 'dir');
    const ops = createUaFileOps(projectRoot);
    const target = join(projectRoot, '.ua', 'intermediate', 'outside.json');
    expect(() => ops.readJson(target)).toThrow(/symbolic links are not allowed/);
    expect(() => ops.writeJsonAtomic(target, { overwritten: true })).toThrow(/symbolic links are not allowed/);
    expect(readFileSync(join(externalRoot, 'outside.json'), 'utf-8')).toBe('{"external":true}');
  });

  it.skipIf(process.platform === 'win32')('rejects a symlinked target file before overwriting its external target', () => {
    projectRoot = mkdtempSync(join(tmpdir(), 'ua-file-ops-project-'));
    externalRoot = mkdtempSync(join(tmpdir(), 'ua-file-ops-external-'));
    mkdirSync(join(projectRoot, '.ua'));
    mkdirSync(join(projectRoot, '.ua', 'intermediate'));
    const externalFile = join(externalRoot, 'outside.json');
    writeFileSync(externalFile, '{"external":true}');
    symlinkSync(externalFile, join(projectRoot, '.ua', 'intermediate', 'state.json'), 'file');
    const ops = createUaFileOps(projectRoot);
    expect(() => ops.writeJsonAtomic(join(projectRoot, '.ua', 'intermediate', 'state.json'), { overwritten: true }))
      .toThrow(/symbolic links are not allowed/);
    expect(readFileSync(externalFile, 'utf-8')).toBe('{"external":true}');
  });

  it('refuses to remove the UA data root', () => {
    projectRoot = mkdtempSync(join(tmpdir(), 'ua-file-ops-project-'));
    mkdirSync(join(projectRoot, '.ua'));
    const ops = createUaFileOps(projectRoot);
    expect(() => ops.remove(join(projectRoot, '.ua'))).toThrow(/Refusing to remove the UA data root/);
    expect(existsSync(join(projectRoot, '.ua'))).toBe(true);
  });
});
