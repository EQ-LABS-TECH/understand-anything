import { memo } from "react";
import { Handle, Position } from "@xyflow/react";
import type { NodeProps, Node } from "@xyflow/react";
import { getLayerColor } from "./LayerLegend";
import { LAYER_CLUSTER_HEIGHT, LAYER_CLUSTER_WIDTH } from "../utils/layout";
import { useI18n } from "../contexts/I18nContext";
import { isNodeActivationKey } from "../utils/keyboard";

const complexityColors: Record<string, string> = {
  simple: "text-[var(--color-status-success)]",
  moderate: "text-[var(--color-status-warning)]",
  complex: "text-[var(--color-status-danger)]",
};

export interface LayerClusterData extends Record<string, unknown> {
  layerId: string;
  layerName: string;
  layerDescription: string;
  fileCount: number;
  aggregateComplexity: string;
  layerColorIndex: number;
  searchMatchCount?: number;
  onDrillIn: (layerId: string) => void;
}

export type LayerClusterFlowNode = Node<LayerClusterData, "layer-cluster">;

function LayerClusterNode({
  data,
}: NodeProps<LayerClusterFlowNode>) {
  const color = getLayerColor(data.layerColorIndex);
  const { t } = useI18n();
  const complexityColor =
    complexityColors[data.aggregateComplexity] ?? complexityColors.simple;
  const complexityLabel =
    data.aggregateComplexity === "complex"
      ? t.projectOverview.complex
      : data.aggregateComplexity === "moderate"
        ? t.projectOverview.moderate
        : t.projectOverview.simple;
  const fileCountLabel = (
    data.fileCount === 1
      ? t.projectOverview.fileCountOne
      : t.projectOverview.fileCountMany
  ).replace("{count}", String(data.fileCount));

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${t.nodeLabels.layer}: ${data.layerName}`}
      aria-keyshortcuts="Enter Space"
      onKeyDown={(event) => {
        if (!isNodeActivationKey(event.key, event.target, event.currentTarget)) return;
        event.preventDefault();
        data.onDrillIn(data.layerId);
      }}
      className="relative rounded-xl bg-elevated border border-border-subtle overflow-hidden cursor-pointer transition-all duration-200 hover:border-accent/40 hover:shadow-lg group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      style={{
        width: LAYER_CLUSTER_WIDTH,
        height: LAYER_CLUSTER_HEIGHT,
        boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
      }}
      onClick={() => data.onDrillIn(data.layerId)}
    >
      {/* Left color bar */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1.5 rounded-l-xl"
        style={{ backgroundColor: color.label }}
      />

      <Handle
        type="target"
        position={Position.Top}
        className="!bg-text-muted !w-2 !h-2"
      />

      <div className="pl-5 pr-4 py-4">
        {/* Header row */}
        <div className="flex items-center justify-between mb-2">
          <span
            className="text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: color.label }}
          >
            {t.nodeLabels.layer}
          </span>
          <div className="flex items-center gap-2">
            {data.searchMatchCount != null && data.searchMatchCount > 0 && (
              <span className="text-[10px] font-mono bg-accent/20 text-accent px-1.5 py-0.5 rounded">
                {data.searchMatchCount} {data.searchMatchCount === 1 ? t.nodeLabels.match : t.nodeLabels.matches}
              </span>
            )}
            <span className={`text-[10px] font-mono ${complexityColor}`}>
              {complexityLabel}
            </span>
          </div>
        </div>

        {/* Layer name */}
        <div className="text-lg font-heading text-text-primary mb-1">
          {data.layerName}
        </div>

        {/* Description */}
        <div className="text-[11px] text-text-secondary line-clamp-2 leading-tight mb-3">
          {data.layerDescription}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-text-muted">
            {fileCountLabel}
          </span>
          <span className="text-[10px] text-text-muted opacity-0 group-hover:opacity-100 transition-opacity">
            {t.nodeLabels.clickToExplore} →
          </span>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-text-muted !w-2 !h-2"
      />
    </div>
  );
}

export default memo(LayerClusterNode);
