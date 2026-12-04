import path from "node:path";

const REQUIRED_VIEWER_ARTIFACTS = [
  ["bin", "viewer.mjs"],
  ["dist", "index.html"],
  ["bin", "dist", "staleness.js"],
];

/**
 * Resolve a Viewer distribution without assuming that MCP is installed in the
 * same workspace. The fallback is supplied by the caller and is intended only
 * for development inside the monorepo.
 */
export function resolveViewerPaths({
  configuredDir = process.env.UNDERSTAND_ANYTHING_VIEWER_DIR,
  fallbackDir,
} = {}) {
  if (!configuredDir && !fallbackDir) {
    throw new Error(
      "Viewer directory is not configured. Set UNDERSTAND_ANYTHING_VIEWER_DIR.",
    );
  }

  const packageDir = path.resolve(configuredDir || fallbackDir);
  return {
    packageDir,
    bin: path.join(packageDir, "bin", "viewer.mjs"),
    dist: path.join(packageDir, "dist"),
    staleness: path.join(packageDir, "bin", "dist", "staleness.js"),
    configured: Boolean(configuredDir),
  };
}

/** Return the required relative artifact paths that are absent. */
export function getMissingViewerArtifacts(viewer, existsSync = () => false) {
  return REQUIRED_VIEWER_ARTIFACTS
    .filter((segments) => !existsSync(path.join(viewer.packageDir, ...segments)))
    .map((segments) => segments.join("/"));
}
