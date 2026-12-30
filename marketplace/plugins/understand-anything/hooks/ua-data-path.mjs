import { lstatSync, realpathSync } from 'node:fs';
import { isAbsolute, join, parse, relative, resolve, sep } from 'node:path';

export function assertNoSymlinkComponents(targetPath) {
  const absoluteTarget = resolve(targetPath);
  const root = parse(absoluteTarget).root;
  let current = root;

  for (const segment of relative(root, absoluteTarget).split(sep).filter(Boolean)) {
    current = join(current, segment);
    try {
      const entry = lstatSync(current);
      if (entry.isSymbolicLink()) {
        throw new Error('Unsafe UA data path: symbolic links are not allowed');
      }
    } catch (error) {
      if (error?.code === 'ENOENT') break;
      throw error;
    }
  }

  return absoluteTarget;
}

function assertNoSymlinkPath(projectRoot, targetPath) {
  const realRoot = realpathSync(projectRoot);
  const absoluteTarget = resolve(targetPath);
  const relativeTarget = relative(realRoot, absoluteTarget);
  if (
    relativeTarget === '..' ||
    relativeTarget.startsWith(`..${sep}`) ||
    isAbsolute(relativeTarget)
  ) {
    throw new Error('Unsafe UA data path: path escapes the project root');
  }

  let current = realRoot;
  for (const segment of relativeTarget.split(sep).filter(Boolean)) {
    current = join(current, segment);
    try {
      const entry = lstatSync(current);
      if (entry.isSymbolicLink()) {
        throw new Error('Unsafe UA data path: symbolic links are not allowed');
      }
      const realEntry = realpathSync(current);
      const relativeEntry = relative(realRoot, realEntry);
      if (
        relativeEntry === '..' ||
        relativeEntry.startsWith(`..${sep}`) ||
        isAbsolute(relativeEntry)
      ) {
        throw new Error('Unsafe UA data path: resolved path escapes the project root');
      }
    } catch (error) {
      if (error?.code === 'ENOENT') break;
      throw error;
    }
  }
}

export function resolveUaDir(projectRoot) {
  const root = realpathSync(projectRoot);
  const legacyPath = join(root, '.understand-anything');
  try {
    const legacy = lstatSync(legacyPath);
    if (legacy.isSymbolicLink()) {
      throw new Error('Unsafe UA data path: symbolic links are not allowed');
    }
    if (!legacy.isDirectory()) {
      throw new Error('Unsafe UA data path: legacy data path is not a directory');
    }
    assertNoSymlinkPath(root, legacyPath);
    return legacyPath;
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }

  const currentPath = join(root, '.ua');
  try {
    const current = lstatSync(currentPath);
    if (current.isSymbolicLink()) {
      throw new Error('Unsafe UA data path: symbolic links are not allowed');
    }
    if (!current.isDirectory()) {
      throw new Error('Unsafe UA data path: data path is not a directory');
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  assertNoSymlinkPath(root, currentPath);
  return currentPath;
}

export function resolveUaPath(projectRoot, ...segments) {
  const root = realpathSync(projectRoot);
  const dataDir = resolveUaDir(root);
  const target = resolve(dataDir, ...segments);
  const relativeTarget = relative(dataDir, target);
  if (
    relativeTarget === '..' ||
    relativeTarget.startsWith(`..${sep}`) ||
    isAbsolute(relativeTarget)
  ) {
    throw new Error('Unsafe UA data path: path escapes the UA data directory');
  }
  assertNoSymlinkPath(root, target);
  return target;
}
