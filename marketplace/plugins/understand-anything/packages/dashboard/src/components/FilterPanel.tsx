import { useEffect, useRef } from "react";
import { useDashboardStore, ALL_NODE_TYPES, ALL_COMPLEXITIES, ALL_EDGE_CATEGORIES, ALL_ARCHITECTURE_CATEGORIES, ALL_CLASSIFICATION_FILTER_VALUES, ALL_TEST_CONTEXTS } from "../store";
import type { NodeType, Complexity, EdgeCategory, NodeCategory } from "../store";
import type { TestContext } from "@understand-anything/core/types";
import { useI18n } from "../contexts/I18nContext";

export default function FilterPanel() {
  const graph = useDashboardStore((s) => s.graph);
  const viewMode = useDashboardStore((s) => s.viewMode);
  const filters = useDashboardStore((s) => s.filters);
  const setFilters = useDashboardStore((s) => s.setFilters);
  const resetFilters = useDashboardStore((s) => s.resetFilters);
  const hasActiveFilters = useDashboardStore((s) => s.hasActiveFilters);
  const filterPanelOpen = useDashboardStore((s) => s.filterPanelOpen);
  const toggleFilterPanel = useDashboardStore((s) => s.toggleFilterPanel);
  const { t } = useI18n();

  const containerRef = useRef<HTMLDivElement>(null);

  const allNodeTypes = ALL_NODE_TYPES;
  const allComplexities = ALL_COMPLEXITIES;
  const allEdgeCategories = ALL_EDGE_CATEGORIES;
  const allArchitectureCategories = ALL_ARCHITECTURE_CATEGORIES;
  const allTestContexts = ALL_TEST_CONTEXTS;
  const layers = graph?.layers ?? [];

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        if (filterPanelOpen) {
          toggleFilterPanel();
        }
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [filterPanelOpen, toggleFilterPanel]);

  const toggleArchitectureCategory = (category: NodeCategory) => {
    const next = new Set(filters.architectureCategories);
    if (next.has(category)) next.delete(category);
    else next.add(category);
    setFilters({ architectureCategories: next });
  };
  const selectAllArchitectureCategories = () =>
    setFilters({ architectureCategories: new Set(ALL_CLASSIFICATION_FILTER_VALUES) });
  const clearArchitectureCategories = () =>
    setFilters({ architectureCategories: new Set() });

  const toggleTestContext = (context: TestContext) => {
    const next = new Set(filters.testContexts);
    if (next.has(context)) next.delete(context);
    else next.add(context);
    setFilters({ testContexts: next });
  };
  const selectAllTestContexts = () => setFilters({ testContexts: new Set(allTestContexts) });
  const clearTestContexts = () => setFilters({ testContexts: new Set() });

  const selectAllNodeTypes = () => setFilters({ nodeTypes: new Set(allNodeTypes) });
  const clearNodeTypes = () => setFilters({ nodeTypes: new Set() });

  const toggleNodeType = (type: NodeType) => {
    const newTypes = new Set(filters.nodeTypes);
    if (newTypes.has(type)) {
      newTypes.delete(type);
    } else {
      newTypes.add(type);
    }
    setFilters({ nodeTypes: newTypes });
  };

  const selectAllComplexities = () => setFilters({ complexities: new Set(allComplexities) });
  const clearComplexities = () => setFilters({ complexities: new Set() });

  const toggleComplexity = (complexity: Complexity) => {
    const newComplexities = new Set(filters.complexities);
    if (newComplexities.has(complexity)) {
      newComplexities.delete(complexity);
    } else {
      newComplexities.add(complexity);
    }
    setFilters({ complexities: newComplexities });
  };

  const selectAllLayers = () => setFilters({ layerIds: new Set(layers.map((layer) => layer.id)) });
  const clearLayers = () => setFilters({ layerIds: new Set() });

  const toggleLayer = (layerId: string) => {
    const newLayers = new Set(filters.layerIds);
    if (newLayers.has(layerId)) newLayers.delete(layerId);
    else newLayers.add(layerId);
    setFilters({ layerIds: newLayers });
  };

  const selectAllEdgeCategories = () => setFilters({ edgeCategories: new Set(allEdgeCategories) });
  const clearEdgeCategories = () => setFilters({ edgeCategories: new Set() });

  const toggleEdgeCategory = (category: EdgeCategory) => {
    const newCategories = new Set(filters.edgeCategories);
    if (newCategories.has(category)) {
      newCategories.delete(category);
    } else {
      newCategories.add(category);
    }
    setFilters({ edgeCategories: newCategories });
  };

  const isActive = hasActiveFilters();

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={toggleFilterPanel}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors ${
          isActive
            ? "bg-gold/20 text-gold hover:bg-gold/30"
            : "bg-elevated text-text-secondary hover:text-text-primary"
        }`}
        title={t.filterPanel.title}
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
          />
        </svg>
        {t.common.filter}
      </button>

      {filterPanelOpen && (
        <div className="absolute right-0 top-full mt-2 w-72 glass rounded-lg shadow-xl overflow-hidden animate-fade-slide-in z-50">
          <div className="p-4 space-y-4 max-h-[min(80vh,36rem)] overflow-y-auto">
            {/* Architectural Categories */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">{t.filterPanel.architectureCategories}</h3>
                <div className="flex items-center gap-2 text-[11px]">
                  {filters.architectureCategories.size === 0 ? <span className="text-gold">{t.filterPanel.any}</span> : <button onClick={clearArchitectureCategories} className="text-text-secondary hover:text-gold">{t.filterPanel.clear}</button>}
                  <button onClick={selectAllArchitectureCategories} className="text-text-secondary hover:text-gold">{t.filterPanel.selectAll}</button>
                </div>
              </div>
              <div className="space-y-1.5">
                {allArchitectureCategories.map((category) => (
                  <label key={category} className="flex items-center gap-2 cursor-pointer hover:bg-elevated/50 rounded px-2 py-1 transition-colors">
                    <input
                      type="checkbox"
                      checked={filters.architectureCategories.has(category)}
                      onChange={() => toggleArchitectureCategory(category)}
                      className="w-3.5 h-3.5 rounded border-border-subtle bg-elevated checked:bg-gold checked:border-gold focus:ring-0 focus:ring-offset-0 cursor-pointer"
                    />
                    <span className="text-sm text-text-primary capitalize">{category}</span>
                  </label>
                ))}
                <label className="flex items-center gap-2 cursor-pointer hover:bg-elevated/50 rounded px-2 py-1 transition-colors">
                  <input
                    type="checkbox"
                    checked={filters.architectureCategories.has("unknown")}
                    onChange={() => toggleArchitectureCategory("unknown")}
                    className="w-3.5 h-3.5 rounded border-border-subtle bg-elevated checked:bg-gold checked:border-gold focus:ring-0 focus:ring-offset-0 cursor-pointer"
                  />
                  <span className="text-sm text-text-secondary">{t.filterPanel.unclassified}</span>
                </label>
              </div>
            </div>

            {/* Test Context */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">{t.filterPanel.testContext}</h3>
                <div className="flex items-center gap-2 text-[11px]">
                  {filters.testContexts.size === 0 ? <span className="text-gold">{t.filterPanel.any}</span> : <button onClick={clearTestContexts} className="text-text-secondary hover:text-gold">{t.filterPanel.clear}</button>}
                  <button onClick={selectAllTestContexts} className="text-text-secondary hover:text-gold">{t.filterPanel.selectAll}</button>
                </div>
              </div>
              <div className="space-y-1.5">
                {allTestContexts.map((context) => (
                  <label key={context} className="flex items-center gap-2 cursor-pointer hover:bg-elevated/50 rounded px-2 py-1 transition-colors">
                    <input
                      type="checkbox"
                      checked={filters.testContexts.has(context)}
                      onChange={() => toggleTestContext(context)}
                      className="w-3.5 h-3.5 rounded border-border-subtle bg-elevated checked:bg-gold checked:border-gold focus:ring-0 focus:ring-offset-0 cursor-pointer"
                    />
                    <span className="text-sm text-text-primary capitalize">{context}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Node Types */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">{t.filterPanel.nodeTypes}</h3>
                <div className="flex items-center gap-2 text-[11px]">
                  {filters.nodeTypes.size === 0 ? <span className="text-gold">{t.filterPanel.any}</span> : <button onClick={clearNodeTypes} className="text-text-secondary hover:text-gold">{t.filterPanel.clear}</button>}
                  <button onClick={selectAllNodeTypes} className="text-text-secondary hover:text-gold">{t.filterPanel.selectAll}</button>
                </div>
              </div>
              <div className="space-y-1.5">
                {allNodeTypes.map((type) => (
                  <label
                    key={type}
                    className="flex items-center gap-2 cursor-pointer hover:bg-elevated/50 rounded px-2 py-1 transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={filters.nodeTypes.has(type)}
                      onChange={() => toggleNodeType(type)}
                      className="w-3.5 h-3.5 rounded border-border-subtle bg-elevated checked:bg-gold checked:border-gold focus:ring-0 focus:ring-offset-0 cursor-pointer"
                    />
                    <span className="text-sm text-text-primary capitalize">{type}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Complexity */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">{t.filterPanel.complexity}</h3>
                <div className="flex items-center gap-2 text-[11px]">
                  {filters.complexities.size === 0 ? <span className="text-gold">{t.filterPanel.any}</span> : <button onClick={clearComplexities} className="text-text-secondary hover:text-gold">{t.filterPanel.clear}</button>}
                  <button onClick={selectAllComplexities} className="text-text-secondary hover:text-gold">{t.filterPanel.selectAll}</button>
                </div>
              </div>
              <div className="space-y-1.5">
                {allComplexities.map((complexity) => (
                  <label
                    key={complexity}
                    className="flex items-center gap-2 cursor-pointer hover:bg-elevated/50 rounded px-2 py-1 transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={filters.complexities.has(complexity)}
                      onChange={() => toggleComplexity(complexity)}
                      className="w-3.5 h-3.5 rounded border-border-subtle bg-elevated checked:bg-gold checked:border-gold focus:ring-0 focus:ring-offset-0 cursor-pointer"
                    />
                    <span className="text-sm text-text-primary capitalize">{complexity}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Layers */}
            {layers.length > 0 && viewMode !== "domain" && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">{t.filterPanel.layers}</h3>
                  <div className="flex items-center gap-2 text-[11px]">
                    {filters.layerIds.size === 0 ? <span className="text-gold">{t.filterPanel.any}</span> : <button onClick={clearLayers} className="text-text-secondary hover:text-gold">{t.filterPanel.clear}</button>}
                    <button onClick={selectAllLayers} className="text-text-secondary hover:text-gold">{t.filterPanel.selectAll}</button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  {layers.map((layer) => (
                    <label
                      key={layer.id}
                      className="flex items-center gap-2 cursor-pointer hover:bg-elevated/50 rounded px-2 py-1 transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={filters.layerIds.has(layer.id)}
                        onChange={() => toggleLayer(layer.id)}
                        className="w-3.5 h-3.5 rounded border-border-subtle bg-elevated checked:bg-gold checked:border-gold focus:ring-0 focus:ring-offset-0 cursor-pointer"
                      />
                      <div className="w-2 h-2 rounded-full bg-gold/50 shrink-0" />
                      <span className="text-sm text-text-primary">{layer.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Edge Categories */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">{t.filterPanel.edgeCategories}</h3>
                <div className="flex items-center gap-2 text-[11px]">
                  {filters.edgeCategories.size === 0 ? <span className="text-gold">{t.filterPanel.any}</span> : <button onClick={clearEdgeCategories} className="text-text-secondary hover:text-gold">{t.filterPanel.clear}</button>}
                  <button onClick={selectAllEdgeCategories} className="text-text-secondary hover:text-gold">{t.filterPanel.selectAll}</button>
                </div>
              </div>
              <div className="space-y-1.5">
                {allEdgeCategories.map((category) => (
                  <label
                    key={category}
                    className="flex items-center gap-2 cursor-pointer hover:bg-elevated/50 rounded px-2 py-1 transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={filters.edgeCategories.has(category)}
                      onChange={() => toggleEdgeCategory(category)}
                      className="w-3.5 h-3.5 rounded border-border-subtle bg-elevated checked:bg-gold checked:border-gold focus:ring-0 focus:ring-offset-0 cursor-pointer"
                    />
                    <span className="text-sm text-text-primary capitalize">
                      {category.replace(/-/g, " ")}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Reset Button */}
            {isActive && (
              <button
                onClick={resetFilters}
                className="w-full px-3 py-1.5 text-sm bg-elevated hover:bg-gold/20 text-text-secondary hover:text-gold rounded-lg transition-colors"
              >
                {t.common.resetAll}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
