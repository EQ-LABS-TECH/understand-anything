import { describe, expect, it } from "vitest";
import { assertSemVer } from "./semver.mjs";

describe("assertSemVer", () => {
  it.each([
    "0.0.0", "1.2.3", "1.2.3-alpha", "1.2.3-alpha.1", "1.2.3-0",
    "1.2.3+build.5", "1.2.3-rc.1+build.5",
  ])("accepts valid SemVer %s", (version) => {
    expect(assertSemVer(version)).toBe(version);
  });

  it.each([
    "01.2.3", "1.02.3", "1.2", "1.2.3-01", "1.2.3+",
    "1.2.3 & whoami", "1.2.3|whoami", "", null, 123,
  ])("rejects invalid version %s", (version) => {
    expect(() => assertSemVer(version, "Package version")).toThrow(
      "Package version must be a valid SemVer version",
    );
  });
});
