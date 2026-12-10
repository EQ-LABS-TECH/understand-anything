import { describe, expect, it } from "vitest";
import { hasPendingStage2Layouts, isLayoutResultCurrent } from "./stage2-layout";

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

describe("isLayoutResultCurrent", () => {
  it.each(["INFRA", "DOMAIN", "CONFIG"])(
    "does not accept the previous four-node topology while %s is being cleared",
    (category) => {
      const previousBuild: { filter: string | null; nodeCount: number } = {
        filter: category,
        nodeCount: 4,
      };
      const restoredBuild: { filter: string | null; nodeCount: number } = {
        filter: null,
        nodeCount: 380,
      };

      expect(isLayoutResultCurrent(restoredBuild, previousBuild, 1, 1)).toBe(false);
      expect(isLayoutResultCurrent(restoredBuild, restoredBuild, 1, 1)).toBe(true);
    },
  );

  it("rejects a result from an earlier Stage 1 revision of the same input", () => {
    const build = { nodeCount: 380 };
    expect(isLayoutResultCurrent(build, build, 2, 1)).toBe(false);
    expect(isLayoutResultCurrent(build, build, 2, 2)).toBe(true);
  });

  it("accepts the empty topology when no structural input exists", () => {
    expect(isLayoutResultCurrent(null, null, 0, 0)).toBe(true);
  });
});

describe("hasExpectedNodeDimensions", () => {
  it("accepts measurements matching the current layout dimensions", async () => {
    const { hasExpectedNodeDimensions } = await import("./stage2-layout");
    expect(hasExpectedNodeDimensions(300, 180, 300, 180)).toBe(true);
  });

  it("rejects stale or incomplete measurements", async () => {
    const { hasExpectedNodeDimensions } = await import("./stage2-layout");
    expect(hasExpectedNodeDimensions(300, 180, 320, 180)).toBe(false);
    expect(hasExpectedNodeDimensions(300, 180, 300, undefined)).toBe(false);
    expect(hasExpectedNodeDimensions(300, 180, 0, 180)).toBe(false);
  });
});
