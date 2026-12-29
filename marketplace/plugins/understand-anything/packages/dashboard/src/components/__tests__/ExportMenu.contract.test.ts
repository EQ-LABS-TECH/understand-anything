import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { locales } from "../../locales";

const read = (path: string) =>
  fs.readFileSync(new URL(path, import.meta.url), "utf8");

const exportMenu = read("../ExportMenu.tsx");
const domainGraphView = read("../DomainGraphView.tsx");

describe("ExportMenu contracts", () => {
  it("uses the React Flow instance owned by the visible view", () => {
    expect(exportMenu).toContain(
      "selectExportInstance(s.viewMode, s.reactFlowInstance, s.domainReactFlowInstance)",
    );
    expect(domainGraphView).toContain("onInit={setDomainReactFlowInstance}");
    expect(domainGraphView).toContain("setDomainReactFlowInstance(null)");
  });

  it("uses absolute positions for nested nodes, edges, and SVG bounds", () => {
    expect(exportMenu).toContain("positionAbsolute");
    expect(exportMenu).toContain("buildExportNodeLayouts");
    expect(exportMenu).toContain("calculateExportBounds");
    expect(exportMenu).toContain("exportNodesById.get(edge.source)");
    expect(exportMenu).toContain("position.x + offsetX");
  });

  it("localizes SVG failure messages and provides export errors in every locale", () => {
    expect(exportMenu).toContain("alert(t.export.errors.graphNotReady)");
    expect(exportMenu).toContain("alert(t.export.errors.noNodes)");
    expect(exportMenu).toContain("alert(t.export.errors.svgFailed.replace");
    expect(exportMenu).not.toContain('alert("Graph not ready for export")');
    expect(exportMenu).not.toContain('alert("No nodes to export")');

    const requiredKeys = [
      "graphNotReady",
      "noNodes",
      "pngRenderFailed",
      "canvasContextFailed",
      "pngEncodingFailed",
      "pngFailed",
      "svgFailed",
      "noGraphLoaded",
      "jsonFailed",
    ] as const;
    for (const [localeKey, locale] of Object.entries(locales)) {
      for (const key of requiredKeys) {
        expect(locale.export.errors[key], `${localeKey}.${key}`).toBeTruthy();
      }
      expect(locale.export.errors.pngFailed).toContain("{error}");
      expect(locale.export.errors.svgFailed).toContain("{error}");
      expect(locale.export.errors.jsonFailed).toContain("{error}");
    }
  });
});
