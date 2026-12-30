import { randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { resolveUaDir, resolveUaPath } from '../../hooks/ua-data-path.mjs';

export function createUaFileOps(projectRoot) {
  const root = realpathSync(projectRoot);
  const uaDir = resolveUaDir(root);

  function resolvePath(path) {
    const absolutePath = resolve(path);
    const relativePath = relative(uaDir, absolutePath);
    if (
      isAbsolute(relativePath)
      || relativePath === '..'
      || relativePath.startsWith(`..${sep}`)
      || relativePath.startsWith(sep)
    ) {
      throw new Error('Unsafe UA data path: path escapes the UA data directory');
    }
    const segments = relativePath.split(sep).filter(Boolean);
    return segments.length === 0 ? uaDir : resolveUaPath(root, ...segments);
  }

  function readJson(path, fallback = null) {
    const safePath = resolvePath(path);
    if (!existsSync(safePath)) return fallback;
    return JSON.parse(readFileSync(safePath, 'utf-8'));
  }

  function writeJsonAtomic(path, value) {
    const safeTarget = resolvePath(path);
    const tempName = `${basename(safeTarget)}.tmp-${randomUUID()}`;
    const safeTemp = resolvePath(join(dirname(safeTarget), tempName));
    try {
      writeFileSync(safeTemp, `${JSON.stringify(value, null, 2)}\n`, {
        encoding: 'utf-8',
        flag: 'wx',
      });
      const verifiedTarget = resolvePath(path);
      renameSync(safeTemp, verifiedTarget);
      return JSON.parse(readFileSync(verifiedTarget, 'utf-8'));
    } catch (error) {
      rmSync(safeTemp, { force: true });
      throw error;
    }
  }

  function ensureDirectory(path) {
    const safePath = resolvePath(path);
    mkdirSync(safePath, { recursive: true });
    return resolvePath(path);
  }

  function remove(path) {
    const safePath = resolvePath(path);
    if (safePath === uaDir) {
      throw new Error('Refusing to remove the UA data root');
    }
    rmSync(safePath, { recursive: true, force: true });
  }

  return {
    resolvePath,
    exists(path) {
      return existsSync(resolvePath(path));
    },
    readJson,
    readText(path) {
      return readFileSync(resolvePath(path), 'utf-8');
    },
    writeJsonAtomic,
    ensureDirectory,
    remove,
    readDirectory(path) {
      return readdirSync(resolvePath(path));
    },
  };
}
