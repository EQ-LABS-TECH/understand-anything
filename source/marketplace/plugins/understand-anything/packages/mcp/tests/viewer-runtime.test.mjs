import { describe, expect, it, vi } from "vitest";
import path from "node:path";
import {
  getMissingViewerArtifacts,
  resolveViewerPaths,
} from "../lib/viewer-runtime.mjs";

describe("resolveViewerPaths", () => {
  it("uses the configured distribution directory", () => {
    const viewer = resolveViewerPaths({
      configuredDir: "C:\\tools\\understand-anything-viewer",
      fallbackDir: "/workspace/packages/viewer",
    });

    expect(viewer.packageDir).toBe(
      path.resolve("C:\\tools\\understand-anything-viewer"),
    );
    expect(viewer.configured).toBe(true);
    expect(viewer.bin).toBe(
      path.join(viewer.packageDir, "bin", "viewer.mjs"),
    );
  });

  it("uses the environment variable when no explicit directory is passed", () => {
    const previous = process.env.UNDERSTAND_ANYTHING_VIEWER_DIR;
    process.env.UNDERSTAND_ANYTHING_VIEWER_DIR = "/opt/configured-viewer";

    try {
      const viewer = resolveViewerPaths({ fallbackDir: "/workspace/packages/viewer" });

      expect(viewer.packageDir).toBe(path.resolve("/opt/configured-viewer"));
      expect(viewer.configured).toBe(true);
    } finally {
      if (previous === undefined) {
        delete process.env.UNDERSTAND_ANYTHING_VIEWER_DIR;
      } else {
        process.env.UNDERSTAND_ANYTHING_VIEWER_DIR = previous;
      }
    }
  });

  it("uses the workspace fallback only when no directory is configured", () => {
    const viewer = resolveViewerPaths({
      configuredDir: "",
      fallbackDir: "/workspace/packages/viewer",
    });

    expect(viewer.packageDir).toBe(path.resolve("/workspace/packages/viewer"));
    expect(viewer.configured).toBe(false);
  });

  it("fails clearly when neither directory is available", () => {
    expect(() => resolveViewerPaths({ configuredDir: "", fallbackDir: "" }))
      .toThrow("Viewer directory is not configured");
  });
});

describe("getMissingViewerArtifacts", () => {
  it("reports each missing artifact using distribution-relative paths", () => {
    const viewer = resolveViewerPaths({
      configuredDir: "/opt/understand-anything-viewer",
    });
    const existsSync = vi.fn((candidate) =>
      candidate.endsWith(path.join("bin", "viewer.mjs")),
    );

    expect(getMissingViewerArtifacts(viewer, existsSync)).toEqual([
      "dist/index.html",
      "bin/dist/staleness.js",
    ]);
    expect(existsSync).toHaveBeenCalledTimes(3);
  });

  it("returns no missing artifacts for a complete distribution", () => {
    const viewer = resolveViewerPaths({
      configuredDir: "/opt/understand-anything-viewer",
    });

    expect(getMissingViewerArtifacts(viewer, () => true)).toEqual([]);
  });
});
