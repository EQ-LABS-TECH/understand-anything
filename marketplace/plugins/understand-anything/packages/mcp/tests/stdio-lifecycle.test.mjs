import fs from "node:fs";
import { describe, expect, it } from "vitest";

describe("MCP stdio lifecycle integration", () => {
  it("uses the SDK handle for graceful shutdown and reports transport errors to stderr", () => {
    const entrypoint = new URL("../bin/understand-anything-mcp.mjs", import.meta.url);
    const source = fs.readFileSync(entrypoint, "utf8");
    expect(source).toMatch(/await stdioHandle\?\.close\(\)/);
    expect(source).toMatch(/stdioHandle = serveStdio\(\(\) => createServer\(\), \{[\s\S]*?onerror\(error\)/);
    expect(source).toMatch(/console\.error\(.*stdio transport error/);
    expect(source).toMatch(/process\.stdin\.once\("close", \(\) => \{ void dashboardLifecycle\.closeAll\(\); \}\)/);
    expect(source).not.toMatch(/process\.exit\(/);
    expect(source).not.toMatch(/process\.on\("exit"/);
  });
});
