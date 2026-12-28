import fs from "node:fs";
import { describe, expect, it } from "vitest";

describe("MCP tool annotations", () => {
  it("marks the remote dashboard as side-effecting but non-destructive", () => {
    const entrypoint = new URL("../bin/understand-anything-mcp.mjs", import.meta.url);
    const source = fs.readFileSync(entrypoint, "utf8");
    const start = source.indexOf('server.registerTool(\n  "understand_remote_dashboard"');
    expect(start).toBeGreaterThanOrEqual(0);

    const end = source.indexOf("\n  async ({ repository, branch, port })", start);
    expect(end).toBeGreaterThan(start);
    const registration = source.slice(start, end);

    expect(registration).toMatch(
      /annotations:\s*\{\s*readOnlyHint:\s*false,\s*destructiveHint:\s*false\s*\}/,
    );
  });
});
