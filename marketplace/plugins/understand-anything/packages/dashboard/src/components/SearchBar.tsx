import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { logSearchNavigation, useDashboardStore } from "../store";
import { useI18n } from "../contexts/I18nContext";

const typeBadgeColors: Record<string, string> = {
  file: "text-node-file border border-node-file/30 bg-node-file/10",
  function: "text-node-function border border-node-function/30 bg-node-function/10",
  class: "text-node-class border border-node-class/30 bg-node-class/10",
  module: "text-node-module border border-node-module/30 bg-node-module/10",
  concept: "text-node-concept border border-node-concept/30 bg-node-concept/10",
  config: "text-node-config border border-node-config/30 bg-node-config/10",
  document: "text-node-document border border-node-document/30 bg-node-document/10",
  service: "text-node-service border border-node-service/30 bg-node-service/10",
  table: "text-node-table border border-node-table/30 bg-node-table/10",
  endpoint: "text-node-endpoint border border-node-endpoint/30 bg-node-endpoint/10",
  pipeline: "text-node-pipeline border border-node-pipeline/30 bg-node-pipeline/10",
  schema: "text-node-schema border border-node-schema/30 bg-node-schema/10",
  resource: "text-node-resource border border-node-resource/30 bg-node-resource/10",
  domain: "text-node-concept border border-node-concept/30 bg-node-concept/10",
  flow: "text-node-pipeline border border-node-pipeline/30 bg-node-pipeline/10",
  step: "text-node-function border border-node-function/30 bg-node-function/10",
};

export default function SearchBar() {
  const searchQuery = useDashboardStore((s) => s.searchQuery);
  const searchResults = useDashboardStore((s) => s.searchResults);
  const graph = useDashboardStore((s) => s.graph);
  const setSearchQuery = useDashboardStore((s) => s.setSearchQuery);
  const navigateToNodeInLayer = useDashboardStore((s) => s.navigateToNodeInLayer);
  const searchMode = useDashboardStore((s) => s.searchMode);
  const setSearchMode = useDashboardStore((s) => s.setSearchMode);
  const { t } = useI18n();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const resultRefs = useRef(new Map<string, HTMLButtonElement>());

  // Build a lookup map for node details.
  const nodeMap = useMemo(
    () => new Map((graph?.nodes ?? []).map((n) => [n.id, n])),
    [graph],
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setSearchQuery(e.target.value);
      setActiveIndex(-1);
      setDropdownOpen(true);
    },
    [setSearchQuery],
  );

  const handleSearchModeChange = useCallback(
    (mode: "exact" | "fuzzy") => {
      setSearchMode(mode);
      setDropdownOpen(false);
      setActiveIndex(-1);
    },
    [setSearchMode],
  );

  const handleClearSearch = useCallback(() => {
    setSearchQuery("");
    setDropdownOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  }, [setSearchQuery]);

  const handleResultClick = useCallback(
    (nodeId: string) => {
      const selectedNode = nodeMap.get(nodeId);
      logSearchNavigation("search.selected", {
        nodeId,
        found: Boolean(selectedNode),
        type: selectedNode?.type ?? null,
        name: selectedNode?.name ?? null,
        filePath: selectedNode?.filePath ?? null,
      });
      if (selectedNode) setSearchQuery(selectedNode.name);
      navigateToNodeInLayer(nodeId);
      setDropdownOpen(false);
      setActiveIndex(-1);
    },
    [navigateToNodeInLayer, nodeMap, setSearchQuery],
  );

  const handleInputKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (!dropdownOpen || searchResults.length === 0) {
        if (event.key === "ArrowDown" && searchResults.length > 0) {
          setDropdownOpen(true);
          setActiveIndex(0);
          event.preventDefault();
        }
        return;
      }

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((current) => (current + 1) % searchResults.length);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((current) =>
          current <= 0 ? searchResults.length - 1 : current - 1,
        );
      } else if (event.key === "Enter" && activeIndex >= 0) {
        event.preventDefault();
        const result = searchResults[activeIndex];
        if (result) handleResultClick(result.nodeId);
      }
    },
    [activeIndex, dropdownOpen, handleResultClick, searchResults],
  );

  useEffect(() => {
    setActiveIndex(-1);
    if (resultsRef.current) resultsRef.current.scrollTop = 0;
  }, [searchQuery, searchResults]);

  useEffect(() => {
    if (activeIndex < 0) return;
    const result = searchResults[activeIndex];
    if (!result) return;
    resultRefs.current.get(result.nodeId)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, searchResults]);

  // Close dropdown on Escape.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDropdownOpen(false);
        setActiveIndex(-1);
        inputRef.current?.blur();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Close dropdown after clicking anywhere outside the search component.
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  const showDropdown = dropdownOpen && searchQuery.trim() && searchResults.length > 0;

  useEffect(() => {
    logSearchNavigation("search.ui.state", {
      query: searchQuery,
      mode: searchMode,
      dropdownOpen,
      showDropdown: Boolean(showDropdown),
      resultCount: searchResults.length,
      mappedResultCount: searchResults.filter((result) => nodeMap.has(result.nodeId)).length,
      missingNodeIds: searchResults
        .filter((result) => !nodeMap.has(result.nodeId))
        .slice(0, 30)
        .map((result) => result.nodeId),
      results: searchResults.slice(0, 30).map((result) => {
        const node = nodeMap.get(result.nodeId);
        return {
          nodeId: result.nodeId,
          foundInGraph: Boolean(node),
          type: node?.type ?? null,
          name: node?.name ?? null,
          filePath: node?.filePath ?? null,
        };
      }),
    });
  }, [searchQuery, searchMode, searchResults, dropdownOpen, showDropdown, nodeMap]);

  return (
    <div ref={containerRef} className="relative z-50">
      <div className="flex items-center gap-2 px-3 sm:px-4 py-2 bg-surface border-b border-border-subtle">
        <svg
          className="w-4 h-4 text-text-muted shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <div className="relative flex-1 min-w-0">
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={handleInputChange}
            onKeyDown={handleInputKeyDown}
            onFocus={() => setDropdownOpen(true)}
            placeholder={t.search.placeholder}
            data-testid="search-input"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={Boolean(showDropdown)}
            aria-controls="search-results-list"
            aria-activedescendant={
              activeIndex >= 0 ? `search-result-${searchResults[activeIndex]?.nodeId}` : undefined
            }
            className={`w-full min-w-0 bg-elevated text-text-primary text-sm rounded-lg py-1.5 pl-3 border border-border-subtle focus:outline-none focus:border-accent/50 placeholder-text-muted ${searchQuery.trim() ? "pr-8" : "pr-3"}`}
          />
          {searchQuery.trim() && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Clear search"
              title="Clear search"
              data-testid="search-clear"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center w-6 h-6 rounded text-text-muted hover:text-text-primary hover:bg-surface transition-colors"
            >
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 6l12 12M18 6L6 18"
                />
              </svg>
            </button>
          )}
        </div>
        <div className="flex items-center gap-1 bg-elevated rounded-lg p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => handleSearchModeChange("exact")}
            className={`text-[10px] px-1.5 py-0.5 rounded transition-colors ${
              searchMode === "exact"
                ? "bg-accent/20 text-accent"
                : "text-text-muted hover:text-text-secondary"
            }`}
          >
            Exact
          </button>
          <button
            type="button"
            onClick={() => handleSearchModeChange("fuzzy")}
            className={`text-[10px] px-1.5 py-0.5 rounded transition-colors ${
              searchMode === "fuzzy"
                ? "bg-accent/20 text-accent"
                : "text-text-muted hover:text-text-secondary"
            }`}
          >
            {t.search.fuzzy}
          </button>
          <button
            type="button"
            disabled
            title="Semantic search is unavailable until query embeddings are configured."
            aria-label="Semantic search unavailable"
            className="text-[10px] px-1.5 py-0.5 rounded text-text-muted/50 cursor-not-allowed"
          >
            {t.search.semantic}
          </button>
        </div>
        {searchQuery.trim() && (
          <span className="hidden sm:inline text-xs text-text-muted shrink-0">
            {searchResults.length} {t.search.result}{searchResults.length !== 1 ? "s" : ""}{" "}
            <span className="text-text-muted">({searchMode})</span>
          </span>
        )}
      </div>

      {/* Scrollable search results. */}
      {showDropdown && (
        <div
          ref={resultsRef}
          id="search-results-list"
          role="listbox"
          aria-label={t.search.placeholder}
          data-testid="search-results-list"
          className="absolute left-4 right-4 top-full mt-0.5 glass rounded-lg shadow-xl max-h-[min(60vh,24rem)] overflow-y-auto overscroll-contain"
        >
          {searchResults.map((result, index) => {
            const node = nodeMap.get(result.nodeId);
            if (!node) return null;

            const relevance = Math.round((1 - result.score) * 100);
            const badgeColor = typeBadgeColors[node.type] ?? typeBadgeColors.file;
            const isActive = index === activeIndex;

            return (
              <button
                key={result.nodeId}
                id={`search-result-${result.nodeId}`}
                ref={(element) => {
                  if (element) resultRefs.current.set(result.nodeId, element);
                  else resultRefs.current.delete(result.nodeId);
                }}
                type="button"
                role="option"
                aria-selected={isActive}
                tabIndex={-1}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => handleResultClick(result.nodeId)}
                className={`w-full flex items-center gap-3 px-3 py-2 transition-colors text-left ${
                  isActive ? "bg-elevated" : "hover:bg-elevated"
                }`}
              >
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded ${badgeColor} shrink-0`}
                >
                  {node.type}
                </span>
                <span className="min-w-0 flex-1 flex flex-col">
                  <span className="text-sm text-text-primary truncate">
                    {node.name}
                  </span>
                  <span className="text-[10px] text-text-muted truncate">
                    {node.filePath ?? node.qualifiedName ?? node.id}
                    {node.lineRange ? ` · L${node.lineRange[0]}` : ""}
                  </span>
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="w-16 h-1.5 bg-elevated rounded-full overflow-hidden">
                    <div
                      className="h-full bg-accent rounded-full"
                      style={{ width: `${relevance}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-text-muted w-7 text-right">
                    {relevance}%
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
