import { useMemo, useState } from "react";
import { useDashboardStore } from "../store";
import { useI18n } from "../contexts/I18nContext";

type DiffScope = "changed" | "affected";

const NODE_GROUP_TYPES = ["file", "class", "function", "other"] as const;

export default function DiffToggle() {
  const diffMode = useDashboardStore((s) => s.diffMode);
  const toggleDiffMode = useDashboardStore((s) => s.toggleDiffMode);
  const changedNodeIds = useDashboardStore((s) => s.changedNodeIds);
  const affectedNodeIds = useDashboardStore((s) => s.affectedNodeIds);
  const graph = useDashboardStore((s) => s.graph);
  const navigateToNode = useDashboardStore((s) => s.navigateToNode);
  const [activeScope, setActiveScope] = useState<DiffScope | null>(null);
  const { t } = useI18n();
  const groupLabels = {
    file: t.diffToggle.files,
    class: t.diffToggle.classes,
    function: t.diffToggle.functions,
    other: t.diffToggle.otherNodes,
  };

  const hasDiff = changedNodeIds.size > 0;
  const activeNodeIds = activeScope === "changed"
    ? changedNodeIds
    : affectedNodeIds;
  const listedNodes = useMemo(() => {
    if (!activeScope || !graph) return [];
    return graph.nodes
      .filter((node) => activeNodeIds.has(node.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [activeScope, activeNodeIds, graph]);

  const toggleScope = (scope: DiffScope) => {
    setActiveScope((current) => current === scope ? null : scope);
  };

  return (
    <div className="relative flex items-center gap-2">
      <button
        type="button"
        onClick={() => {
          toggleDiffMode();
          setActiveScope(null);
        }}
        disabled={!hasDiff}
        aria-pressed={diffMode && hasDiff}
        className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
          diffMode && hasDiff
            ? "bg-[var(--color-diff-changed-dim)] text-[var(--color-diff-changed)]"
            : hasDiff
              ? "bg-elevated text-text-secondary hover:bg-surface"
              : "bg-elevated text-text-muted cursor-not-allowed"
        }`}
        title={
          hasDiff
            ? diffMode
              ? t.diffToggle.hideOverlay
              : t.diffToggle.showOverlay
            : t.diffToggle.noData
        }
      >
        Diff · {hasDiff ? (diffMode ? t.diffToggle.visible : t.diffToggle.hidden) : t.diffToggle.noData}
      </button>

      {diffMode && hasDiff && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => toggleScope("changed")}
            aria-expanded={activeScope === "changed"}
            aria-pressed={activeScope === "changed"}
            className={`flex items-center gap-1 rounded px-1 py-0.5 text-left text-[11px] transition-colors hover:bg-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
              activeScope === "changed" ? "bg-elevated text-text-primary" : "text-text-secondary"
            }`}
          >
            <span
              className="inline-block w-2 h-2 rounded-full"
              style={{ backgroundColor: "var(--color-diff-changed)" }}
            />
            <span>
              {t.diffToggle.changed}
              <span className="text-text-muted ml-0.5">({changedNodeIds.size})</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => toggleScope("affected")}
            aria-expanded={activeScope === "affected"}
            aria-pressed={activeScope === "affected"}
            className={`flex items-center gap-1 rounded px-1 py-0.5 text-left text-[11px] transition-colors hover:bg-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
              activeScope === "affected" ? "bg-elevated text-text-primary" : "text-text-secondary"
            }`}
          >
            <span
              className="inline-block w-2 h-2 rounded-full"
              style={{ backgroundColor: "var(--color-diff-affected)" }}
            />
            <span>
              {t.diffToggle.affected}
              <span className="text-text-muted ml-0.5">({affectedNodeIds.size})</span>
            </span>
          </button>
        </div>
      )}

      {activeScope && diffMode && (
        <div
          role="region"
          aria-label={activeScope === "changed" ? t.diffToggle.changedNodes : t.diffToggle.affectedNodes}
          className="absolute left-0 top-full z-50 mt-2 w-[min(24rem,80vw)] max-h-[min(65vh,32rem)] overflow-y-auto rounded-lg border border-border-subtle bg-surface shadow-xl"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border-subtle bg-surface px-3 py-2">
            <div>
              <div className="text-xs font-semibold text-text-primary">
                {activeScope === "changed" ? t.diffToggle.changed : t.diffToggle.affected}
              </div>
              <div className="text-[10px] text-text-muted">
                {t.diffToggle.nodesInCurrentGraph.replace("{count}", String(listedNodes.length))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveScope(null)}
              aria-label={t.diffToggle.closeResults}
              className="rounded px-2 py-1 text-xs text-text-muted hover:bg-elevated hover:text-text-primary"
            >
              ×
            </button>
          </div>

          {NODE_GROUP_TYPES.map((groupType) => {
            const nodes = listedNodes.filter((node) =>
              groupType === "other"
                ? !NODE_GROUP_TYPES.some((known) => known !== "other" && known === node.type)
                : node.type === groupType,
            );
            if (nodes.length === 0) return null;
            return (
              <section key={groupType} className="border-b border-border-subtle last:border-b-0">
                <h3 className="sticky top-[3.25rem] bg-elevated/95 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  {groupLabels[groupType]} · {nodes.length}
                </h3>
                <ul className="p-1">
                  {nodes.map((node) => (
                    <li key={node.id}>
                      <button
                        type="button"
                        onClick={() => {
                          navigateToNode(node.id);
                          setActiveScope(null);
                        }}
                        className="w-full rounded px-2.5 py-2 text-left hover:bg-accent/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        <span className="block truncate text-[11px] text-text-primary">{node.name}</span>
                        <span className="block truncate font-mono text-[10px] text-text-muted">
                          {node.filePath ?? node.qualifiedName ?? node.id}
                          {node.lineRange ? `:${node.lineRange[0]}-${node.lineRange[1]}` : ""}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

          {listedNodes.length === 0 && (
            <p className="px-3 py-4 text-xs text-text-muted">
              {t.diffToggle.noMatchingNodes}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
