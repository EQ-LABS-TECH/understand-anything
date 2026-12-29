import fs from "node:fs";
import { describe, expect, it } from "vitest";

const exportMenuSource = fs.readFileSync(
  new URL("../ExportMenu.tsx", import.meta.url),
  "utf8",
);
const domainGraphViewSource = fs.readFileSync(
  new URL("../DomainGraphView.tsx", import.meta.url),
  "utf8",
);

describe("active-view graph export", () => {
  it("uses the domain React Flow instance while the domain view is active", () => {
    expect(exportMenuSource).toContain(
      's.viewMode === "domain" ? s.domainReactFlowInstance : s.reactFlowInstance',
    );
  });

  it("registers the domain instance and clears it when the view unmounts", () => {
    expect(domainGraphViewSource).toContain("onInit={setDomainReactFlowInstance}");
    expect(domainGraphViewSource).toContain("setDomainReactFlowInstance(null)");
  });

  it("localizes export errors through the active locale", () => {
    expect(exportMenuSource).toContain("t.export.errors.pngFailed");
    expect(exportMenuSource).toContain("t.export.errors.svgFailed");
    expect(exportMenuSource).toContain("t.export.errors.jsonFailed");
    expect(exportMenuSource).not.toContain("Failed to export PNG:");
  });
});
