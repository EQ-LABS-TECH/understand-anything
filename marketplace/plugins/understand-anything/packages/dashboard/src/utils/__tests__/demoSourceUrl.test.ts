import { describe, expect, it } from "vitest";
import { buildDemoSourceUrl } from "../demoSourceUrl";

describe("buildDemoSourceUrl", () => {
  it("links to the analyzed revision and selected line range", () => {
    expect(
      buildDemoSourceUrl(
        "https://github.com/Egonex-AI/Understand-Anything/",
        "abc123",
        "src/components/Graph View.tsx",
        [12, 24],
      ),
    ).toBe(
      "https://github.com/Egonex-AI/Understand-Anything/blob/abc123/src/components/Graph%20View.tsx#L12-L24",
    );
  });

  it("falls back to main when the graph has no source revision", () => {
    expect(
      buildDemoSourceUrl(
        "https://github.com/Egonex-AI/Understand-Anything",
        undefined,
        "src/index.ts",
      ),
    ).toBe(
      "https://github.com/Egonex-AI/Understand-Anything/blob/main/src/index.ts",
    );
  });
});
