import { describe, expect, it } from "vitest";
import { assertPackedFiles, assertPackedManifest, getDeclaredPackageFiles } from "./verify-package.mjs";

const baseManifest = {
  name: "@understand-anything/core",
  version: "0.1.0",
  dependencies: {
    "web-tree-sitter": "^0.26.6",
  },
  scripts: {
    prepack: "pnpm run build",
  },
};

describe("assertPackedManifest", () => {
  it("accepts a release manifest with a packaging-only prepack script", () => {
    expect(() =>
      assertPackedManifest(baseManifest, "@understand-anything/core", "0.1.0"),
    ).not.toThrow();
  });

  it("rejects workspace protocol dependencies in every dependency section", () => {
    for (const section of [
      "dependencies",
      "devDependencies",
      "optionalDependencies",
      "peerDependencies",
    ]) {
      expect(() =>
        assertPackedManifest(
          { ...baseManifest, [section]: { local: "workspace:*" } },
          "@understand-anything/core",
          "0.1.0",
        ),
      ).toThrow(/workspace dependency local/);
    }
  });

  it.each(["preinstall", "install", "postinstall", "prepare", "prepublish", "predependencies", "dependencies", "postdependencies"])(
    "rejects consumer lifecycle script %s",
    (scriptName) => {
      expect(() =>
        assertPackedManifest(
          {
            ...baseManifest,
            scripts: { ...baseManifest.scripts, [scriptName]: "node setup.js" },
          },
          "@understand-anything/core",
          "0.1.0",
        ),
      ).toThrow(new RegExp(scriptName));
    },
  );

  it("rejects package name or version drift", () => {
    expect(() =>
      assertPackedManifest(baseManifest, "@understand-anything/core", "0.2.0"),
    ).toThrow(/manifest mismatch/);
  });
});

describe("assertPackedFiles", () => {
  it("requires every main, types, bin and exports target in the tarball", () => {
    const manifest = {
      name: "@understand-anything/example",
      main: "dist/index.js",
      types: "dist/index.d.ts",
      bin: { example: "bin/example.mjs" },
      exports: {
        ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
        "./subpath": "./dist/subpath.js",
      },
    };
    const entries = new Set([
      "package/dist/index.js",
      "package/dist/index.d.ts",
      "package/bin/example.mjs",
      "package/dist/subpath.js",
    ]);
    expect(() => assertPackedFiles(manifest, entries)).not.toThrow();
  });

  it("rejects a tarball that omits a declared export", () => {
    const manifest = {
      name: "@understand-anything/example",
      exports: { "./subpath": "./dist/subpath.js" },
    };
    expect(() => assertPackedFiles(manifest, new Set())).toThrow(/dist\/subpath\.js/);
  });

  it("rejects package entry points that escape the package directory", () => {
    expect(() =>
      getDeclaredPackageFiles({ name: "unsafe", main: "../outside.js" }),
    ).toThrow(/escapes the package/);
  });
});
