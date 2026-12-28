import { describe, expect, it } from "vitest";
import { graphEdgeIdentityKey } from "./graph-edge-identity";

describe("graphEdgeIdentityKey", () => {
  it("does not collide when endpoint fields contain the legacy delimiter", () => {
    const left = graphEdgeIdentityKey({ source: "a|b", target: "c", type: "imports" });
    const right = graphEdgeIdentityKey({ source: "a", target: "b|c", type: "imports" });
    expect(left).not.toBe(right);
  });

  it("preserves parallel edges with different metadata", () => {
    const left = graphEdgeIdentityKey({
      source: "source",
      target: "target",
      type: "imports",
      weight: 0.2,
    });
    const right = graphEdgeIdentityKey({
      source: "source",
      target: "target",
      type: "imports",
      weight: 0.8,
    });
    expect(left).not.toBe(right);
  });

  it("is stable when metadata property insertion order differs", () => {
    const left = graphEdgeIdentityKey({
      source: "source",
      target: "target",
      type: "imports",
      metadata: { z: 1, a: { y: 2, b: 3 } },
    });
    const right = graphEdgeIdentityKey({
      source: "source",
      target: "target",
      type: "imports",
      metadata: { a: { b: 3, y: 2 }, z: 1 },
    });
    expect(left).toBe(right);
  });
});
