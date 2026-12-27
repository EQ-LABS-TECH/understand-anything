import { describe, expect, it } from "vitest";
import { normalizeBatchOutput } from "./normalize-graph.js";

describe("normalizeBatchOutput", () => {
  it("preserves distinct edges whose endpoint IDs contain the key delimiter", () => {
    const result = normalizeBatchOutput({
      nodes: [
        { id: "file:a|file:b", type: "file" },
        { id: "file:c", type: "file" },
        { id: "file:a", type: "file" },
        { id: "file:b|file:c", type: "file" },
      ],
      edges: [
        { source: "file:a|file:b", target: "file:c", type: "imports" },
        { source: "file:a", target: "file:b|file:c", type: "imports" },
        { source: "file:a|file:b", target: "file:c", type: "imports" },
      ],
    });

    expect(result.edges).toHaveLength(2);
    expect(result.edges).toEqual([
      { source: "file:a|file:b", target: "file:c", type: "imports" },
      { source: "file:a", target: "file:b|file:c", type: "imports" },
    ]);
  });
});
