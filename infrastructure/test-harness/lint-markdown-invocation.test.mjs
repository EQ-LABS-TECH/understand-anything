import { describe, expect, it } from "vitest";
import { buildNodeScriptInvocation } from "../../scripts/lib/node-script-invocation.mjs";

describe("Markdown lint pnpm invocation", () => {
  it("starts pnpm.cjs through Node and preserves paths with spaces as one argument", () => {
    const pnpmCli = "C:\\Program Files\\nodejs\\node_modules\\corepack\\dist\\pnpm.cjs";
    const invocation = buildNodeScriptInvocation(
      pnpmCli,
      ["dlx", "markdownlint-cli2@0.24.2", ":docs/architecture/guide with spaces.md"],
      "C:\\Program Files\\nodejs\\node.exe",
    );

    expect(invocation).toEqual({
      command: "C:\\Program Files\\nodejs\\node.exe",
      args: [
        pnpmCli,
        "dlx",
        "markdownlint-cli2@0.24.2",
        ":docs/architecture/guide with spaces.md",
      ],
    });
  });
});
