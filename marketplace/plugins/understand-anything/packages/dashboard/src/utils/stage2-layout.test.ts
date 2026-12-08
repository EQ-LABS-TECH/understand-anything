import { describe, expect, it } from "vitest";
import { hasPendingStage2Layouts } from "./stage2-layout";

describe("hasPendingStage2Layouts", () => {
  it("returns false when no current container is expanded", () => {
    expect(hasPendingStage2Layouts(["a", "b"], new Set(), new Map())).toBe(false);
  });

  it("returns true when an expanded container has no Stage 2 cache", () => {
    expect(hasPendingStage2Layouts(["a", "b"], new Set(["b"]), new Map())).toBe(true);
  });

  it("returns false when every expanded current container has a layout", () => {
    expect(
      hasPendingStage2Layouts(
        ["a", "b"],
        new Set(["a", "b"]),
        new Map([["a", {}], ["b", {}]]),
      ),
    ).toBe(false);
  });

  it("ignores expanded IDs that do not belong to the current topology", () => {
    expect(hasPendingStage2Layouts(["a"], new Set(["stale"]), new Map())).toBe(false);
  });
});
