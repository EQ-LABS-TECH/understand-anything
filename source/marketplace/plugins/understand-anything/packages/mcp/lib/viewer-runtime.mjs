import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const REQUIRED_VIEWER_ARTIFACTS = [
  ["bin", "viewer.mjs"],
  ["dist", "index.html"],
  ["bin", "dist", "staleness.js"],
];

function resolveInstalledViewerDir() {
  try {
    return path.dirname(require.resolve("understand-anything-viewer/package.json"));
  } catch {
    return undefined;
  }
}

/**
 * Resolve Viewer from an explicit override, the installed npm dependency, or
 * the workspace fallback used only during repository development.
 */
export function resolveViewerPaths({
  configuredDir = process.env.UNDERSTAND_ANYTHING_VIEWER_DIR,
  fallbackDir,
  resolveInstalledDir = resolveInstalledViewerDir,
} = {}) {
  const explicitDir = typeof configuredDir === "string" ? configuredDir.trim() : "";
  const installedDir = explicitDir ? undefined : resolveInstalledDir();
  const packageDir = explicitDir
    ? path.resolve(explicitDir)
    : installedDir
      ? path.resolve(installedDir)
      : fallbackDir
        ? path.resolve(fallbackDir)
        : undefined;

  if (!packageDir) {
    throw new Error(
      "Viewer dependency is unavailable. Install @understand-anything/mcp with its dependencies, " +
      "or set UNDERSTAND_ANYTHING_VIEWER_DIR to a complete Viewer distribution.",
    );
  }

  const source = explicitDir ? "configured" : installedDir ? "dependency" : "workspace";
  return {
    packageDir,
    bin: path.join(packageDir, "bin", "viewer.mjs"),
    dist: path.join(packageDir, "dist"),
    staleness: path.join(packageDir, "bin", "dist", "staleness.js"),
    configured: Boolean(explicitDir),
    source,
  };
}

/** Return the required relative artifact paths that are absent. */
export function getMissingViewerArtifacts(viewer, existsSync = () => false) {
  return REQUIRED_VIEWER_ARTIFACTS
    .filter((segments) => !existsSync(path.join(viewer.packageDir, ...segments)))
    .map((segments) => segments.join("/"));
}
