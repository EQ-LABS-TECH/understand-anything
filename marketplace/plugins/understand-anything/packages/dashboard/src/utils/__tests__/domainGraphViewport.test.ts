import { describe, expect, it } from "vitest";
import { isDomainGraphViewportReady } from "../domainGraphViewport";

describe("isDomainGraphViewportReady", () => {
  it("waits until the current layout is committed", () => {
    expect(isDomainGraphViewportReady(false, 3, true)).toBe(false);
  });

  it("does not fit an empty graph", () => {
    expect(isDomainGraphViewportReady(true, 0, true)).toBe(false);
  });

  it("waits until React Flow has measured the nodes", () => {
    expect(isDomainGraphViewportReady(true, 3, false)).toBe(false);
  });

  it("allows fitting after layout and node measurements are ready", () => {
    expect(isDomainGraphViewportReady(true, 3, true)).toBe(true);
  });
});
