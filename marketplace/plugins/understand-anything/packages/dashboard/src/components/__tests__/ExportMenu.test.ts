import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { selectExportInstance } from "../../utils/export-layout";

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
    const structural = { id: "structural" };
    const domain = { id: "domain" };
    expect(exportMenuSource.includes("selectExportInstance(")).toBe(true);
    expect(selectExportInstance("domain", structural, domain)).toBe(domain);
    expect(selectExportInstance("structural", structural, domain)).toBe(structural);
  });

  it("registers the domain instance and clears it when the view unmounts", () => {
    expect(domainGraphViewSource.includes("onInit={setDomainReactFlowInstance}")).toBe(true);
    expect(domainGraphViewSource.includes("setDomainReactFlowInstance(null)")).toBe(true);
  });

  it("localizes export errors through the active locale", () => {
    expect(exportMenuSource.includes("t.export.errors.pngFailed")).toBe(true);
    expect(exportMenuSource.includes("t.export.errors.svgFailed")).toBe(true);
    expect(exportMenuSource.includes("t.export.errors.jsonFailed")).toBe(true);
    expect(exportMenuSource.includes("Failed to export PNG:")).toBe(false);
  });
});
