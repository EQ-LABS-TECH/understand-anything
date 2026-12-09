import fs from "node:fs";
import { describe, expect, it } from "vitest";

const searchBarSource = fs.readFileSync(
  new URL("../SearchBar.tsx", import.meta.url),
  "utf8",
);
const graphViewSource = fs.readFileSync(
  new URL("../GraphView.tsx", import.meta.url),
  "utf8",
);

describe("search results navigation", () => {
  it("renders the complete result set instead of truncating it to five", () => {
    expect(searchBarSource).toContain("searchResults.map((result, index)");
    expect(searchBarSource).not.toContain("searchResults.slice(0, 5)");
  });

  it("makes the result list vertically scrollable within the viewport", () => {
    expect(searchBarSource).toContain("max-h-[min(60vh,24rem)]");
    expect(searchBarSource).toContain("overflow-y-auto");
    expect(searchBarSource).toContain("overscroll-contain");
  });

  it("supports keyboard navigation and keeps the active result visible", () => {
    expect(searchBarSource).toContain('event.key === "ArrowDown"');
    expect(searchBarSource).toContain('event.key === "ArrowUp"');
    expect(searchBarSource).toContain('event.key === "Enter"');
    expect(searchBarSource).toContain('scrollIntoView({ block: "nearest" })');
  });


  it("shows the selected node name in the search input", () => {
    const selectionHandler = searchBarSource.slice(
      searchBarSource.indexOf("const handleResultClick"),
      searchBarSource.indexOf("const handleInputKeyDown"),
    );

    expect(selectionHandler).toContain("setSearchQuery(selectedNode.name)");
    expect(selectionHandler).toContain("navigateToNodeInLayer(nodeId)");
  });

  it("keeps a selected search node at a readable zoom level", () => {
    const selectedNodeFitView = graphViewSource.slice(
      graphViewSource.indexOf("function SelectedNodeFitView"),
      graphViewSource.indexOf("// ── Overview"),
    );

    expect(selectedNodeFitView).toContain("maxZoom: 1.2");
    expect(selectedNodeFitView).toContain("minZoom: 0.4");
    expect(selectedNodeFitView).not.toContain("minZoom: 0.01");
  });
});
