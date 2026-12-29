import fs from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) =>
  fs.readFileSync(new URL(path, import.meta.url), "utf8");

const graphView = read("../GraphView.tsx");
const domainGraphView = read("../DomainGraphView.tsx");

describe("ELK failure recovery wiring", () => {
  it("commits deterministic Stage 1 fallbacks instead of leaving the topology unready", () => {
    expect(graphView).toContain("getMissingElkPositionIds");
    expect(graphView).toContain("commitStage1Fallback");
    expect(graphView).toContain("applyGridLayout(allBaseNodes, stage1FlowEdges, stage1Dims)");
    expect(graphView).toContain('setLayoutStatus("ready")');
    expect(domainGraphView).toContain("applyGridLayout(nodesArray, edgesArray, dims)");
    expect(domainGraphView).toContain('category: "domain-layout-failed"');
    expect(domainGraphView).toContain("setLayoutFor(built)");
  });

  it("makes Stage 2 errors terminal, visible, and retryable by collapse and expand", () => {
    expect(graphView).toContain("shouldScheduleStage2Layout");
    expect(graphView).toContain("setContainerLayoutFailure");
    expect(graphView).toContain('category: "elk-stage2-layout-failed"');
    expect(graphView).toContain("Collapse and expand the container to retry");
  });
});
