import { describe, expect, it } from "vitest";
import {
  isAnySelection,
  matchesOptionalSelection,
  matchesSelection,
} from "./filter-contract";

describe("filter selection contract", () => {
  it("treats an empty selection as Any", () => {
    const selected = new Set<string>();
    expect(isAnySelection(selected)).toBe(true);
    expect(matchesSelection("file", selected)).toBe(true);
    expect(matchesOptionalSelection(undefined, selected)).toBe(true);
  });

  it("matches any selected value within one group", () => {
    const selected = new Set(["file", "class"]);
    expect(matchesSelection("file", selected)).toBe(true);
    expect(matchesSelection("class", selected)).toBe(true);
    expect(matchesSelection("function", selected)).toBe(false);
  });

  it("requires a known matching value when a group is active", () => {
    const selected = new Set(["structural"]);
    expect(matchesOptionalSelection("structural", selected)).toBe(true);
    expect(matchesOptionalSelection("semantic", selected)).toBe(false);
    expect(matchesOptionalSelection(null, selected)).toBe(false);
  });
});
