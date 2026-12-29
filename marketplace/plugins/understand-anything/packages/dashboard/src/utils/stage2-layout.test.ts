import { describe, expect, it } from "vitest";
import { hasPendingStage2Layouts, isLayoutResultCurrent, shouldScheduleStage2Layout } from "./stage2-layout";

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

describe("shouldScheduleStage2Layout", () => {
  it("schedules a container with no cache or incomplete successful cache", () => {
    expect(shouldScheduleStage2Layout("a", ["n1"], new Map())).toBe(true);
    expect(shouldScheduleStage2Layout("a", ["n1", "n2"], new Map([
      ["a", { status: "success" as const, childPositions: new Map([["n1", {}]]) }],
    ]))).toBe(true);
  });

  it("does not reschedule a terminal failure until its cache is cleared for retry", () => {
    const cache = new Map([
      ["a", { status: "error" as const, childPositions: new Map<string, unknown>() }],
    ]);
    expect(shouldScheduleStage2Layout("a", ["n1"], cache)).toBe(false);
    expect(hasPendingStage2Layouts(["a"], new Set(["a"]), cache)).toBe(false);
    cache.delete("a");
    expect(shouldScheduleStage2Layout("a", ["n1"], cache)).toBe(true);
  });

  it("does not reschedule a complete successful cache", () => {
    const cache = new Map([
      ["a", { status: "success" as const, childPositions: new Map([["n1", {}]]) }],
    ]);
    expect(shouldScheduleStage2Layout("a", ["n1"], cache)).toBe(false);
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
