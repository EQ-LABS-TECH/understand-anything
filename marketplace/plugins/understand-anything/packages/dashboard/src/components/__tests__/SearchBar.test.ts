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
  it("provides an accessible name for the search combobox", () => {
    expect(searchBarSource).toContain("aria-label={t.search.placeholder}");
  });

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


  it("exposes exact and fuzzy modes while keeping semantic unavailable without embeddings", () => {
    expect(searchBarSource).toContain('handleSearchModeChange("exact")');
    expect(searchBarSource).toContain('handleSearchModeChange("fuzzy")');
    expect(searchBarSource).toContain('setSearchMode(mode)');
    expect(searchBarSource).toContain('disabled');
    expect(searchBarSource).toContain("Semantic search is unavailable until query embeddings are configured.");
  });

  it("closes the result list when switching between Exact and Fuzzy", () => {
    const modeHandler = searchBarSource.slice(
      searchBarSource.indexOf("const handleSearchModeChange"),
      searchBarSource.indexOf("const handleResultClick"),
    );

    expect(modeHandler).toContain("setDropdownOpen(false)");
    expect(modeHandler).toContain("setActiveIndex(-1)");
    expect(searchBarSource).toContain('handleSearchModeChange("exact")');
    expect(searchBarSource).toContain('handleSearchModeChange("fuzzy")');
  });

  it("provides a clear action that resets the query and keeps the input focused", () => {
    expect(searchBarSource).toContain("const handleClearSearch = useCallback");
    expect(searchBarSource).toContain('setSearchQuery("")');
    expect(searchBarSource).toContain('data-testid="search-clear"');
    expect(searchBarSource).toContain('aria-label="Clear search"');
    expect(searchBarSource).toContain("inputRef.current?.focus()");
    expect(searchBarSource).toContain('className="relative flex-1 min-w-0"');
    expect(searchBarSource).not.toContain("max-w-md");
  });

  it("closes the result list on clicks outside the search component", () => {
    expect(searchBarSource).toContain('document.addEventListener("click", handleClickOutside)');
    expect(searchBarSource).toContain('document.removeEventListener("click", handleClickOutside)');
    expect(searchBarSource).toContain("!containerRef.current.contains(e.target as Node)");
    expect(searchBarSource).toContain("setDropdownOpen(false)");
    expect(searchBarSource).toContain("setActiveIndex(-1)");
  });

  it("shows the file location to distinguish nodes with identical names", () => {
    expect(searchBarSource).toContain("node.filePath ?? node.qualifiedName ?? node.id");
    expect(searchBarSource).toContain("node.lineRange[0]");
  });

  it("shows the selected node name in the search input", () => {
    const selectionHandler = searchBarSource.slice(
      searchBarSource.indexOf("const handleResultClick"),
      searchBarSource.indexOf("const handleInputKeyDown"),
    );

    expect(selectionHandler).toContain("setSearchQuery(selectedNode.name)");
    expect(selectionHandler).toContain('setViewMode("structural")');
    expect(selectionHandler.indexOf('setViewMode("structural")'))
      .toBeLessThan(selectionHandler.indexOf("navigateToNodeInLayer(nodeId)"));
    expect(selectionHandler).toContain("navigateToNodeInLayer(nodeId)");
  });

  it("applies edge-category filters before deriving project-symbol neighborhoods", () => {
    expect(graphViewSource).toContain("const eligibleEdges = filterEdgesByCategory(graph.edges, filters)");
    expect(graphViewSource).toContain("getRelatedFileNodeIds(eligibleEdges, nodesById, selectedNodeId)");
    expect(graphViewSource).toContain("getRelatedSymbolNodeIds(eligibleEdges, nodesById, selectedNodeId, selectedSymbolType)");
    expect(graphViewSource).toContain("getRelatedNodeIds(eligibleEdges, nodesById, selectedNodeId)");
    expect(graphViewSource).toContain("const matchingEdges = eligibleEdges.filter");
  });

  it("expands the selected node's container and raises it above the container", () => {
    const detailGraph = graphViewSource.slice(
      graphViewSource.indexOf("function useLayerDetailGraph"),
    );

    expect(detailGraph).toContain("topo.nodeToContainer.get(selectedNodeId)");
    expect(detailGraph).toContain("expandContainer(containerId)");
    expect(detailGraph).toContain("zIndex: selectedZIndex");
    expect(detailGraph).toContain("const selectedZIndex = isSelected ? 1000 : 0");
  });

  it("fits the selected file and its visible symbols after layout settles", () => {
    const selectedNodeFitView = graphViewSource.slice(
      graphViewSource.indexOf("function SelectedNodeFitView"),
      graphViewSource.indexOf("// ── Overview"),
    );

    expect(selectedNodeFitView).toContain("internals?.positionAbsolute");
    expect(selectedNodeFitView).toContain("stableFrames < 2");
    expect(selectedNodeFitView).toContain("getSelectionFitNodeIds(");
    expect(selectedNodeFitView).toContain("fitView({");
    expect(selectedNodeFitView).toContain("nodes: targetNodeIds.map((id) => ({ id }))");
    expect(selectedNodeFitView).toContain("minZoom: 0.01");
    expect(selectedNodeFitView).not.toContain("setCenter(");
  });

  it("consumes Escape in the search input only when the dropdown is open", () => {
    expect(searchBarSource).toContain('if (event.key === "Escape" && dropdownOpen)');
    expect(searchBarSource).toContain("event.stopPropagation()");
    expect(searchBarSource).toContain("setDropdownOpen(false)");
    expect(searchBarSource).not.toContain('document.addEventListener("keydown", handleKeyDown)');
  });

  it("fits extensive graphs without an arbitrary minimum zoom and waits for the canvas to stabilize", () => {
    expect(graphViewSource).toContain("areNodeMeasurementsStable(previousMeasurements, currentMeasurements)");
    expect(graphViewSource).toContain("areViewportMeasurementsStable(previousContainerMeasurement, currentContainerMeasurement)");
    expect(graphViewSource).toContain("stableContainerFrames >= 2");
    expect(graphViewSource).not.toContain("minZoom: 0.05");
    expect(graphViewSource).not.toContain("maxZoom: 1.1");
  });
});
