import { describe, expect, it } from "vitest";
import { sourceRepositoryUrl } from "./sourceRepositoryUrl";

const repository = "https://github.com/EQ-LABS-TECH/understand-anything";
const commit = "a".repeat(40);

describe("sourceRepositoryUrl", () => {
  it("builds a permalink for a repository file", () => {
    expect(sourceRepositoryUrl(repository, commit, "src/index.ts")).toBe(
      `${repository}/blob/${commit}/src/index.ts`,
    );
  });

  it("encodes spaces and Unicode path segments without encoding separators", () => {
    expect(sourceRepositoryUrl(repository, commit, "src/my folder/ñandú.ts")).toBe(
      `${repository}/blob/${commit}/src/my%20folder/%C3%B1and%C3%BA.ts`,
    );
  });

  it("normalizes redundant dot and slash segments", () => {
    expect(sourceRepositoryUrl(repository, commit, "./src//index.ts")).toBe(
      `${repository}/blob/${commit}/src/index.ts`,
    );
  });

  it("rejects parent traversal", () => {
    expect(sourceRepositoryUrl(repository, commit, "src/../secret.ts")).toBeNull();
  });

  it("rejects absolute paths", () => {
    expect(sourceRepositoryUrl(repository, commit, "/src/index.ts")).toBeNull();
  });

  it("rejects Windows-style path separators", () => {
    expect(sourceRepositoryUrl(repository, commit, "src\\\\..\\\\secret.ts")).toBeNull();
  });

  it("rejects missing repository or commit", () => {
    expect(sourceRepositoryUrl(undefined, commit, "src/index.ts")).toBeNull();
    expect(sourceRepositoryUrl(repository, undefined, "src/index.ts")).toBeNull();
  });

  it("rejects non-GitHub or malformed repository URLs", () => {
    expect(sourceRepositoryUrl("https://example.com/org/repo", commit, "src/index.ts")).toBeNull();
    expect(sourceRepositoryUrl("https://github.com/org", commit, "src/index.ts")).toBeNull();
    expect(sourceRepositoryUrl("https://github.com/org/repo?tab=code", commit, "src/index.ts")).toBeNull();
  });

  it("rejects malformed commit identifiers", () => {
    expect(sourceRepositoryUrl(repository, "main", "src/index.ts")).toBeNull();
  });
});
