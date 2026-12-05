import { describe, expect, it } from "vitest";
import { assertPackedManifest } from "./verify-package.mjs";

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
