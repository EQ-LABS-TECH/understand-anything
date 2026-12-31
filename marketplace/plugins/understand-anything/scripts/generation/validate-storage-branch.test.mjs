import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const scriptPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "validate-storage-branch.mjs",
);

function validate({ storage = "ua-graphs", source = "main", defaultBranch = "main" } = {}) {
  return execFileSync(process.execPath, [scriptPath], {
    encoding: "utf8",
    env: {
      ...process.env,
      STORAGE_BRANCH: storage,
      SOURCE_REF: source,
      DEFAULT_BRANCH: defaultBranch,
    },
  });
}

describe("graph storage branch isolation", () => {
  it("accepts a valid dedicated storage branch", () => {
    expect(validate()).toContain("ua-graphs");
  });

  it("rejects a storage branch equal to the source branch", () => {
    expect(() => validate({ storage: "feature/source", source: "feature/source" }))
      .toThrow(/must differ from both source and default branches/);
  });

  it("rejects a storage branch equal to the default branch", () => {
    expect(() => validate({ storage: "main", source: "release", defaultBranch: "main" }))
      .toThrow(/must differ from both source and default branches/);
  });

  it("rejects malformed branch names", () => {
    expect(() => validate({ storage: "refs/heads/ua-graphs" }))
      .toThrow(/STORAGE_BRANCH is not a valid Git branch name/);
  });

  it("rejects missing source or default branch identity", () => {
    expect(() => validate({ source: "" })).toThrow(/SOURCE_REF is required/);
    expect(() => validate({ defaultBranch: "" })).toThrow(/DEFAULT_BRANCH is required/);
  });
});
