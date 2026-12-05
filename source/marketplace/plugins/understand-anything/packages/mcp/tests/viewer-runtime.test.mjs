import { describe, expect, it, vi } from "vitest";
import path from "node:path";
import {
  getMissingViewerArtifacts,
  resolveViewerPaths,
} from "../lib/viewer-runtime.mjs";

describe("resolveViewerPaths", () => {
  it("uses the configured distribution directory before installed packages", () => {
    const resolveInstalledDir = vi.fn(() => "/registry/node_modules/understand-anything-viewer");
    const viewer = resolveViewerPaths({
      configuredDir: "C:\\tools\\understand-anything-viewer",
      fallbackDir: "/workspace/packages/viewer",
      resolveInstalledDir,
    });
    expect(viewer.packageDir).toBe(path.resolve("C:\\tools\\understand-anything-viewer"));
    expect(viewer.configured).toBe(true);
    expect(viewer.source).toBe("configured");
    expect(resolveInstalledDir).not.toHaveBeenCalled();
    expect(viewer.bin).toBe(path.join(viewer.packageDir, "bin", "viewer.mjs"));
  });

  it("uses the installed npm dependency by default", () => {
    const viewer = resolveViewerPaths({
      configuredDir: "",
      fallbackDir: "/workspace/packages/viewer",
      resolveInstalledDir: () => "/registry/node_modules/understand-anything-viewer",
    });
    expect(viewer.packageDir).toBe(path.resolve("/registry/node_modules/understand-anything-viewer"));
    expect(viewer.configured).toBe(false);
    expect(viewer.source).toBe("dependency");
  });

  it("uses the workspace fallback only when the npm dependency is unavailable", () => {
    const viewer = resolveViewerPaths({
      configuredDir: "",
      fallbackDir: "/workspace/packages/viewer",
      resolveInstalledDir: () => undefined,
    });
    expect(viewer.packageDir).toBe(path.resolve("/workspace/packages/viewer"));
    expect(viewer.configured).toBe(false);
    expect(viewer.source).toBe("workspace");
  });

  it("fails clearly when no configured, installed, or development Viewer exists", () => {
    expect(() => resolveViewerPaths({
      configuredDir: "",
      fallbackDir: "",
      resolveInstalledDir: () => undefined,
    })).toThrow("Viewer dependency is unavailable");
  });

  it("uses the environment variable when no explicit directory is passed", () => {
    const previous = process.env.UNDERSTAND_ANYTHING_VIEWER_DIR;
    process.env.UNDERSTAND_ANYTHING_VIEWER_DIR = "/opt/configured-viewer";
    try {
      const viewer = resolveViewerPaths({
        fallbackDir: "/workspace/packages/viewer",
        resolveInstalledDir: () => "/registry/node_modules/understand-anything-viewer",
      });
      expect(viewer.packageDir).toBe(path.resolve("/opt/configured-viewer"));
      expect(viewer.configured).toBe(true);
      expect(viewer.source).toBe("configured");
    } finally {
      if (previous === undefined) delete process.env.UNDERSTAND_ANYTHING_VIEWER_DIR;
      else process.env.UNDERSTAND_ANYTHING_VIEWER_DIR = previous;
    }
  });
});

describe("getMissingViewerArtifacts", () => {
  it("reports each missing artifact using distribution-relative paths", () => {
    const viewer = resolveViewerPaths({ configuredDir: "/opt/understand-anything-viewer" });
    const existsSync = vi.fn((candidate) => candidate.endsWith(path.join("bin", "viewer.mjs")));
    expect(getMissingViewerArtifacts(viewer, existsSync)).toEqual([
      "dist/index.html",
      "bin/dist/staleness.js",
    ]);
    expect(existsSync).toHaveBeenCalledTimes(3);
  });

  it("returns no missing artifacts for a complete distribution", () => {
    const viewer = resolveViewerPaths({ configuredDir: "/opt/understand-anything-viewer" });
    expect(getMissingViewerArtifacts(viewer, () => true)).toEqual([]);
  });
});
