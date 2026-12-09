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

  it("centers the selected node using its absolute position after layout settles", () => {
    const selectedNodeFitView = graphViewSource.slice(
      graphViewSource.indexOf("function SelectedNodeFitView"),
      graphViewSource.indexOf("// ── Overview"),
    );

    expect(selectedNodeFitView).toContain("internals?.positionAbsolute");
    expect(selectedNodeFitView).toContain("stableFrames < 2");
    expect(selectedNodeFitView).toContain("setCenter(absolute.x + width / 2, absolute.y + height / 2");
    expect(selectedNodeFitView).toContain("zoom: 1.2");
    expect(selectedNodeFitView).not.toContain("fitView({");
  });
});
