import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const workflowPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../../../.github/workflows/ua-graph-generation.yml",
);
const workflow = readFileSync(workflowPath, "utf8");

describe("Understand Anything graph generation workflow contract", () => {
  it("pins every external action to a full commit SHA", () => {
    const refs = [...workflow.matchAll(/^\s*-?\s*uses:\s*[^@\s]+@([^\s#]+)/gm)]
      .map((match) => match[1]);

    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(ref).toMatch(/^[a-f0-9]{40}$/i);
    }
  });

  it("keeps workflow permissions read-only and write access job-scoped", () => {
    const topLevel = workflow.match(
      /^permissions:\s*\n((?:[ \t]+[^\n]*\n)+)/m,
    )?.[1] ?? "";
    expect(topLevel).toMatch(/^\s+contents:\s*read\s*$/m);
    expect(topLevel).not.toMatch(/^\s+contents:\s*write\s*$/m);
    expect(workflow).toMatch(
      /^  generate-and-publish:\s*\n(?:[ \t]+[^\n]*\n)*?    permissions:\s*\n      contents:\s*write\s*$/m,
    );
  });

  it("does not persist checkout credentials for source or analyzer", () => {
    const checkouts = workflow.match(/persist-credentials:\s*false/g) ?? [];
    expect(checkouts).toHaveLength(2);
  });

  it("runs the tested storage-branch isolation guard before publishing", () => {
    const guard = workflow.indexOf("node scripts/generation/validate-storage-branch.mjs");
    const publish = workflow.indexOf("node scripts/generation/publish-graph.mjs");
    expect(guard).toBeGreaterThan(-1);
    expect(publish).toBeGreaterThan(guard);
  });
});
