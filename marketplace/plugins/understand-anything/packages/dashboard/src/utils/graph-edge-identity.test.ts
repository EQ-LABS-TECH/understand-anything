import { describe, expect, it } from "vitest";
import { graphEdgeIdentityKey } from "./graph-edge-identity";

describe("graphEdgeIdentityKey", () => {
  it("does not collide when endpoint fields contain the legacy delimiter", () => {
    const left = graphEdgeIdentityKey({ source: "a|b", target: "c", type: "imports" });
    const right = graphEdgeIdentityKey({ source: "a", target: "b|c", type: "imports" });
    expect(left).not.toBe(right);
  });

  it("preserves parallel edges with different direction, description, and weight", () => {
    const base = {
      source: "source",
      target: "target",
      type: "imports",
      direction: "forward",
      description: "primary import",
      weight: 0.5,
    };
    const identities = [
      graphEdgeIdentityKey(base),
      graphEdgeIdentityKey({ ...base, direction: "backward" }),
      graphEdgeIdentityKey({ ...base, description: "secondary import" }),
      graphEdgeIdentityKey({ ...base, weight: 0.8 }),
    ];

    expect(new Set(identities).size).toBe(4);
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
