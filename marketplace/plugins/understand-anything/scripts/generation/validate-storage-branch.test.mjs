import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const scriptPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "validate-storage-branch.mjs",
);

function validate({
  storage = "ua-graphs",
  source = "main",
  defaultBranch = "main",
} = {}) {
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

function failureOutput(options) {
  try {
    validate(options);
    return "";
  } catch (error) {
    return String(error.stderr ?? error.message);
  }
}

describe("graph storage branch isolation", () => {
  it("accepts a valid dedicated storage branch", () => {
    expect(validate()).toContain("ua-graphs");
  });

  it("rejects a storage branch equal to the source branch", () => {
    expect(failureOutput({ storage: "feature/source", source: "feature/source" }))
      .toContain("must differ from both source and default branches");
  });

  it("rejects a storage branch equal to the default branch", () => {
    expect(failureOutput({ storage: "main", source: "release", defaultBranch: "main" }))
      .toContain("must differ from both source and default branches");
  });

  it("rejects malformed branch names", () => {
    expect(failureOutput({ storage: "refs/heads/ua-graphs" }))
      .toContain("STORAGE_BRANCH is not a valid Git branch name");
  });

  it("rejects missing source or default branch identity", () => {
    expect(failureOutput({ source: "" })).toContain("SOURCE_REF is required");
    expect(failureOutput({ defaultBranch: "" })).toContain("DEFAULT_BRANCH is required");
  });
});
