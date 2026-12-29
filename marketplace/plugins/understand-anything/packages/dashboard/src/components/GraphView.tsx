import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  useNodes,
  useEdges,
  useNodesInitialized,
  useNodesState,
  useEdgesState,
  useReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
} from "@xyflow/react";
import type { Edge, Node } from "@xyflow/react";

import CustomNode from "./CustomNode";
import type { CustomFlowNode } from "./CustomNode";
import LayerClusterNode from "./LayerClusterNode";
import type { LayerClusterFlowNode } from "./LayerClusterNode";
import PortalNode from "./PortalNode";
import type { PortalFlowNode } from "./PortalNode";
import ContainerNode from "./ContainerNode";
import type { ContainerFlowNode, ContainerNodeData } from "./ContainerNode";
import Breadcrumb from "./Breadcrumb";
import { useDashboardStore } from "../store";
import type {
  GraphEdge,
  GraphNode,
  KnowledgeGraph,
} from "@understand-anything/core/types";
import {
  NODE_WIDTH,
  NODE_HEIGHT,
  LAYER_CLUSTER_WIDTH,
  LAYER_CLUSTER_HEIGHT,
  PORTAL_NODE_WIDTH,
  PORTAL_NODE_HEIGHT,
  ELK_DEFAULT_LAYOUT_OPTIONS,
  nodesToElkInput,
  mergeElkPositions,
  applyGridLayout,
} from "../utils/layout";
import { applyElkLayout, getMissingElkPositionIds } from "../utils/elk-layout";
import type { ElkChild, ElkEdge, ElkInput } from "../utils/elk-layout";
import {
  aggregateContainerEdges,
  aggregateLayerEdges,
  computePortals,
  findCrossLayerFileNodes,
} from "../utils/edgeAggregation";
import { graphEdgeIdentityKey } from "../utils/graph-edge-identity";
import { deriveContainers } from "../utils/containers";
import type { DerivedContainer } from "../utils/containers";
import { computeLayerStats } from "../utils/layerStats";
import {
  expandCodeHierarchyNodeIds,
  getRelatedFileNodeIds,
  getRelatedSymbolNodeIds,
  getRelatedNodeIds,
  filterClassDetailNodes,
  filterKnowledgeGraph,
  filterLayerConnectionsGraph,
  matchesEdgeFilters,
  filterEdgesByCategory,
  matchesLayerFilter,
  matchesNodeFilters,
} from "../utils/graphFilters";
import { hasPendingStage2Layouts, isLayoutResultCurrent, shouldScheduleStage2Layout } from "../utils/stage2-layout";
import { createLayoutRunGuard } from "../utils/layout-run";
import { createNodeTypeFilterKey } from "../utils/node-type-filter-key";
import { reportDevDiagnostic } from "../utils/dev-diagnostics";
import { areNodeMeasurementsStable, areViewportMeasurementsStable } from "../utils/viewport-measurements";
import { createViewportFitRunController } from "../utils/viewport-fit-run";
import { getSelectionFitNodeIds, shouldRefitAfterSelectionCleared } from "../utils/selection-viewport";

const nodeTypes = {
  custom: CustomNode,
  "layer-cluster": LayerClusterNode,
  portal: PortalNode,
  container: ContainerNode,
};

/**
 * Apply the shared selected-connection treatment without changing topology.
 * A selection outside the rendered subgraph represents its navigation context,
 * so all regular connections in that subgraph remain emphasized.
 */
function applyConnectionLineStyles(
  edges: Edge[],
  selectedNodeId: string | null,
  emphasizeAllWhenUnselected = false,
): Edge[] {
  if (!selectedNodeId && !emphasizeAllWhenUnselected) return edges;

  const selectedNodeIsInGraph = selectedNodeId !== null && edges.some(
    (edge) => edge.source === selectedNodeId || edge.target === selectedNodeId,
  );
  const emphasizeAll = !selectedNodeId || !selectedNodeIsInGraph;

  return edges.map((edge) => {
    const isSelectedEdge = emphasizeAll
      || edge.source === selectedNodeId
      || edge.target === selectedNodeId;

    return {
      ...edge,
      animated: isSelectedEdge,
      style: isSelectedEdge
        ? { ...edge.style, stroke: "var(--color-accent)", strokeWidth: 2.5 }
        : { ...edge.style, stroke: "var(--color-edge-dim)", strokeWidth: 1 },
    };
  });
}

/**
 * Node types rendered in the structural drill-in (layer-detail) canvas.
 *
 * Mirrors every NON-knowledge core NodeType: 5 code + 8 non-code + 3 domain
 * + 6 design (Figma graphs reuse this structural view in v1 — there is no
 * separate design view). Knowledge types (article/entity/topic/claim/source)
 * are intentionally excluded; knowledge graphs render in KnowledgeGraphView.
 *
 * Hoisted to module scope and exported so the guard test can assert design
 * node types stay visible on drill-in (see
 * __tests__/structuralVisibleTypes.test.ts). If a node type listed here is
 * removed — or a new design NodeType is added to core without being added
 * here — that test fails.
 */
export const STRUCTURAL_VISIBLE_TYPES = new Set<string>([
  // code
  "file", "function", "class", "module", "concept",
  // non-code
  "config", "document", "service", "table", "endpoint", "pipeline", "schema", "resource",
  // domain
  "domain", "flow", "step",
  // design (Figma)
  "page", "screen", "component", "componentSet", "instance", "token",
]);

// ── Helper components that must live inside <ReactFlow> ────────────────

/**
 * Pans/zooms to tour-highlighted nodes. Highlighted nodes are usually
 * children of collapsed containers — auto-expand fires synchronously on
 * the same `tourHighlightedNodeIds` change, but their child entries don't
 * appear in React Flow's node list until Stage 2 layout writes the
 * `containerLayoutCache` (async ELK call, hundreds of ms on big layers).
 *
 * We subscribe to React Flow's reactive node list via `useNodes()` so the
 * effect re-runs every time the node set actually changes (Stage 1, Stage
 * 2, expand/collapse). When every highlighted id is present we fit; until
 * then we wait. A 2s fallback timer covers the case where a highlighted
 * id is filtered out and never materialises.
 */
/**
 * Temporary DOM-level diagnostics for layer-detail edge rendering.
 * Captures the rendered SVG paths and node stacking/geometry without
 * changing React Flow state or presentation.
 */
function LayerDetailDomDiagnostics() {
  const navigationLevel = useDashboardStore((s) => s.navigationLevel);
  const activeLayerId = useDashboardStore((s) => s.activeLayerId);
  const detailLevel = useDashboardStore((s) => s.detailLevel);
  const showFunctionsInClassView = useDashboardStore((s) => s.showFunctionsInClassView);
  const nodes = useNodes();
  const edges = useEdges();
  const { getInternalNode } = useReactFlow();

  useEffect(() => {
    if (navigationLevel !== "layer-detail") return;

    let firstFrame = 0;
    let secondFrame = 0;
    let cancelled = false;

    const capture = () => {
      if (cancelled) return;
      const flow = document.querySelector(".react-flow");
      const edgeLayer = flow?.querySelector(".react-flow__edges");
      const nodeLayer = flow?.querySelector(".react-flow__nodes");
      const styleOf = (element: Element | null | undefined) => {
        if (!element) return null;
        const style = window.getComputedStyle(element);
        const bounds = element.getBoundingClientRect();
        return {
          className: element.getAttribute("class"),
          zIndex: style.zIndex,
          position: style.position,
          transform: style.transform,
          opacity: style.opacity,
          visibility: style.visibility,
          display: style.display,
          backgroundColor: style.backgroundColor,
          bounds: {
            x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height,
          },
        };
      };

      const renderedEdges = Array.from(
        flow?.querySelectorAll<SVGPathElement>(".react-flow__edge path") ?? [],
      ).map((path, index) => {
        const style = window.getComputedStyle(path);
        const edgeElement = path.closest(".react-flow__edge");
        let svgBounds: { x: number; y: number; width: number; height: number } | null = null;
        try {
          const bounds = path.getBBox();
          svgBounds = {
            x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height,
          };
        } catch {
          // SVG geometry may be unavailable before the browser completes layout.
        }
        return {
          index,
          edgeId: edgeElement?.getAttribute("data-id") ?? null,
          path: path.getAttribute("d"),
          strokeAttribute: path.getAttribute("stroke"),
          stroke: style.stroke,
          strokeWidth: style.strokeWidth,
          opacity: style.opacity,
          visibility: style.visibility,
          display: style.display,
          svgBounds,
          screenBounds: styleOf(path),
        };
      });

      const renderedNodes = Array.from(
        flow?.querySelectorAll<HTMLElement>(".react-flow__node") ?? [],
      ).map((element) => {
        const style = window.getComputedStyle(element);
        const bounds = element.getBoundingClientRect();
        return {
          id: element.getAttribute("data-id"),
          className: element.className,
          zIndex: style.zIndex,
          transform: style.transform,
          opacity: style.opacity,
          visibility: style.visibility,
          display: style.display,
          backgroundColor: style.backgroundColor,
          bounds: {
            x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height,
          },
        };
      });

      reportDevDiagnostic("topology.layer-detail.dom-render", {
        navigationLevel,
        activeLayerId,
        detailLevel,
        showFunctionsInClassView,
        reactFlowNodeCount: nodes.length,
        reactFlowEdgeCount: edges.length,
        nodes: nodes.map((node) => {
          const internal = getInternalNode(node.id);
          return {
            id: node.id,
            type: node.type ?? null,
            parentId: node.parentId ?? null,
            zIndex: node.zIndex ?? null,
            position: node.position,
            positionAbsolute: internal?.internals?.positionAbsolute ?? null,
            width: internal?.measured?.width ?? node.width ?? null,
            height: internal?.measured?.height ?? node.height ?? null,
          };
        }),
        edges: edges.map((edge) => ({
          id: edge.id,
          source: edge.source,
          target: edge.target,
          type: edge.type ?? "default",
          hidden: edge.hidden ?? false,
          style: edge.style ?? null,
        })),
        layers: {
          edgeLayer: styleOf(edgeLayer),
          nodeLayer: styleOf(nodeLayer),
        },
        renderedEdgeCount: renderedEdges.length,
        renderedEdges: renderedEdges.slice(0, 40),
        renderedNodeCount: renderedNodes.length,
        renderedNodes: renderedNodes.slice(0, 40),
      });
    };

    firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(capture);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
    };
  }, [
    navigationLevel,
    activeLayerId,
    detailLevel,
    showFunctionsInClassView,
    nodes,
    edges,
    getInternalNode,
  ]);

  return null;
}

function TourFitView() {
  const tourHighlightedNodeIds = useDashboardStore((s) => s.tourHighlightedNodeIds);
  const setTourFitPending = useDashboardStore((s) => s.setTourFitPending);
  const { fitView, getInternalNode } = useReactFlow();
  // Subscribe to React Flow's user-node array so this effect re-fires when
  // the node set changes (e.g. Stage 2 finally lands the highlighted ids
  // after the per-step RAF window already gave up). The RAF poll inside
  // covers the common fast path; the `nodes` dep covers slow Stage 2.
  const nodes = useNodes();
  const fittedKeyRef = useRef<string>("");
  const fallbackKeyRef = useRef<string>("");

  useEffect(() => {
    const targetKey = tourHighlightedNodeIds.join("\n");
    if (targetKey === "") {
      fittedKeyRef.current = "";
      fallbackKeyRef.current = "";
      setTourFitPending(false);
      return;
    }
    if (targetKey === fittedKeyRef.current) return;

    // Poll React Flow's internal lookup directly — `useNodes()` reflects
    // user-supplied nodes and may not fire on measure completion. Once
    // every highlighted id has measured dimensions, `fitView({ nodes })`
    // handles the child→absolute coordinate transform itself, which is
    // more reliable than recomputing bbox manually.
    const MAX_FRAMES = 240; // ~4s at 60fps
    let frame = 0;
    let cancelled = false;
    let rafId = 0;
    // After we've already shown the fallback for this step, suppress the
    // "Locating tour highlight…" overlay on subsequent re-fires (each
    // `nodes` change re-enters the effect, but the user has already given
    // up waiting). The retry still runs silently in case Stage 2 lands.
    if (fallbackKeyRef.current !== targetKey) setTourFitPending(true);

    const tick = () => {
      if (cancelled) return;
      let ready = true;
      for (const id of tourHighlightedNodeIds) {
        const internal = getInternalNode(id);
        if (!internal || !internal.measured?.width || !internal.measured?.height) {
          ready = false;
          break;
        }
      }
      if (ready) {
        fitView({
          nodes: tourHighlightedNodeIds.map((id) => ({ id })),
          duration: 500,
          padding: "18.75%",
          maxZoom: 1.2,
          minZoom: 0.4,
        });
        fittedKeyRef.current = targetKey;
        fallbackKeyRef.current = "";
        setTourFitPending(false);
        return;
      }
      if (++frame < MAX_FRAMES) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      // Highlights still not ready after the poll window. Pan into the
      // layer so the user isn't stranded, but DON'T set fittedKeyRef —
      // if Stage 2 lands later, a `nodes` change will re-fire this effect
      // and we'll get another shot at the proper highlight fit.
      // `fallbackKeyRef` prevents the fallback fitView from re-firing on
      // every subsequent nodes update for the same step.
      if (fallbackKeyRef.current !== targetKey) {
        fitView({ duration: 500, padding: 0.3 });
        fallbackKeyRef.current = targetKey;
      }
      setTourFitPending(false);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [tourHighlightedNodeIds, nodes, fitView, getInternalNode, setTourFitPending]);

  return null;
}

/** Fits a selected file together with its visible direct neighbors. */
function SelectedNodeFitView() {
  const selectedNodeId = useDashboardStore((s) => s.selectedNodeId);
  const { getInternalNode, fitView } = useReactFlow();
  const nodes = useNodes();
  const edges = useEdges();
  const fittedPositionRef = useRef<string | null>(null);

  useEffect(() => {
    if (!selectedNodeId) {
      fittedPositionRef.current = null;
      return;
    }

    const selectedNode = nodes.find((node) => node.id === selectedNodeId);
    const selectedNodeType =
      selectedNode?.type === "custom"
        ? (selectedNode.data as CustomFlowNode["data"]).nodeType
        : undefined;
    const visibleNodeIds = new Set(nodes.map((node) => node.id));
    const targetNodeIds = getSelectionFitNodeIds(
      selectedNodeId,
      selectedNodeType,
      edges,
      visibleNodeIds,
    );

    let cancelled = false;
    let rafId = 0;
    let frame = 0;
    let stableFrames = 0;
    let previousPosition = "";

    const tick = () => {
      if (cancelled || ++frame > 240) return;

      const positionParts: string[] = [];
      for (const nodeId of targetNodeIds) {
        const internal = getInternalNode(nodeId);
        const width = internal?.measured?.width ?? 0;
        const height = internal?.measured?.height ?? 0;
        const absolute = internal?.internals?.positionAbsolute;

        if (!internal || !width || !height || !absolute) {
          rafId = requestAnimationFrame(tick);
          return;
        }

        positionParts.push(`${nodeId}:${absolute.x}:${absolute.y}:${width}:${height}`);
      }

      // Stage 2 can reposition child nodes asynchronously. Wait until the
      // selected file and every visible neighbor have stable measurements.
      const positionKey = positionParts.join("|");
      if (positionKey === previousPosition) {
        stableFrames += 1;
      } else {
        previousPosition = positionKey;
        stableFrames = 0;
      }

      if (stableFrames < 2) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (fittedPositionRef.current !== `${selectedNodeId}:${positionKey}`) {
        fitView({
          nodes: targetNodeIds.map((id) => ({ id })),
          duration: 500,
          padding: "18.75%",
          maxZoom: 1.2,
          minZoom: 0.01,
        });
        fittedPositionRef.current = `${selectedNodeId}:${positionKey}`;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [selectedNodeId, nodes, edges, getInternalNode, fitView]);

  return null;
}

// ── Overview level: layers as cluster nodes ────────────────────────────

function useOverviewGraph() {
  const graph = useDashboardStore((s) => s.graph);
  const filters = useDashboardStore((s) => s.filters);
  const nodeTypeFilters = useDashboardStore((s) => s.nodeTypeFilters);
  const nodeIdToLayerId = useDashboardStore((s) => s.nodeIdToLayerId);
  const searchResults = useDashboardStore((s) => s.searchResults);
  const selectedNodeId = useDashboardStore((s) => s.selectedNodeId);
  const drillIntoLayer = useDashboardStore((s) => s.drillIntoLayer);
  const filteredGraph = useMemo(
    () => graph ? filterKnowledgeGraph(graph, filters, nodeTypeFilters) : null,
    [graph, filters, nodeTypeFilters],
  );
  const filteredNodesById = useMemo(
    () => new Map((filteredGraph?.nodes ?? []).map((node) => [node.id, node])),
    [filteredGraph],
  );

  // Build cluster nodes / flow edges / dims synchronously; only the layout
  // call itself is async, so we memo the structural pieces and run ELK in an
  // effect.
  const built = useMemo(() => {
    if (!filteredGraph) {
      return null;
    }
    // Only render layer clusters that still contain nodes after filtering.
    // Keeping empty layers here makes category filters appear to rearrange
    // unrelated content instead of showing an empty result.
    const layers = (filteredGraph.layers ?? []).filter(
      (layer) => layer.nodeIds.length > 0,
    );
    if (layers.length === 0) {
      return null;
    }

    // Build search match counts per layer using the precomputed
    // nodeIdToLayerId index. Reusing the store-level index avoids an extra
    // O(N) pass when search results change frequently.
    const searchMatchByLayer = new Map<string, number>();
    if (searchResults.length > 0) {
      for (const result of searchResults) {
        if (!filteredNodesById.has(result.nodeId)) continue;
        const lid = nodeIdToLayerId.get(result.nodeId);
        if (lid) {
          searchMatchByLayer.set(lid, (searchMatchByLayer.get(lid) ?? 0) + 1);
        }
      }
    }

    // Create cluster nodes. Per-layer aggregation goes through
    // `computeLayerStats`, which iterates `layer.nodeIds` against the
    // `nodesById` index — O(K) per layer instead of the previous
    // O(N) Array.filter that ran `layer.nodeIds.includes(n.id)` (#102).
    const clusterNodes: LayerClusterFlowNode[] = layers.map((layer, i) => {
      const { aggregateComplexity } = computeLayerStats(layer, filteredNodesById);

      return {
        id: layer.id,
        type: "layer-cluster" as const,
        position: { x: 0, y: 0 },
        data: {
          layerId: layer.id,
          layerName: layer.name,
          layerDescription: layer.description,
          fileCount: layer.nodeIds.length,
          aggregateComplexity,
          layerColorIndex: i,
          searchMatchCount: searchMatchByLayer.get(layer.id),
          onDrillIn: drillIntoLayer,
        },
      };
    });

    // Aggregate edges between layers
    const aggregated = aggregateLayerEdges(filteredGraph);
    const flowEdges: Edge[] = applyConnectionLineStyles(aggregated.map((agg, i) => ({
      id: `le-${i}`,
      source: agg.sourceLayerId,
      target: agg.targetLayerId,
      label: `${agg.count}`,
      style: {
        stroke: "var(--color-edge)",
        strokeWidth: Math.min(1 + Math.log2(agg.count + 1), 5),
      },
      labelStyle: { fill: "var(--color-text-secondary)", fontSize: 11, fontWeight: 600 },
    })), selectedNodeId);

    const dims = new Map<string, { width: number; height: number }>();
    for (const n of clusterNodes) {
      dims.set(n.id, { width: LAYER_CLUSTER_WIDTH, height: LAYER_CLUSTER_HEIGHT });
    }

    return { clusterNodes, flowEdges, dims };
  }, [filteredGraph, filteredNodesById, nodeIdToLayerId, searchResults, selectedNodeId, drillIntoLayer]);

  const [overview, setOverview] = useState<{ nodes: Node[]; edges: Edge[] }>({
    nodes: [],
    edges: [],
  });
  // Readiness belongs to the exact structural input whose ELK result was
  // committed, not to a boolean left over from the previous graph.
  const [committedBuilt, setCommittedBuilt] = useState<typeof built>(null);
  const layoutStatus: "computing" | "ready" = committedBuilt === built
    ? "ready"
    : "computing";

  useEffect(() => {
    if (!built) {
      setOverview({ nodes: [], edges: [] });
      setCommittedBuilt(null);
      return;
    }
    const run = createLayoutRunGuard();
    const { clusterNodes, flowEdges, dims } = built;
    const baseNodes = clusterNodes as unknown as Node[];
    const elkInput = nodesToElkInput(baseNodes, flowEdges, dims);
    applyElkLayout(elkInput, { strict: import.meta.env.DEV, phase: "overview" })
      .then(({ positioned, issues }) => {
        if (!run.isCurrent()) return;
        if (issues.length > 0) {
          // Funnel into store so WarningBanner surfaces them. getState()
          // avoids re-creating the closure on every layoutIssues change.
          useDashboardStore.getState().appendLayoutIssues(issues);
        }
        const positionedNodes = mergeElkPositions(baseNodes, positioned);
        setOverview({ nodes: positionedNodes, edges: flowEdges });
        setCommittedBuilt(built);
      })
      .catch((err) => {
        if (!run.isCurrent()) return;
        console.error("[overview ELK] layout failed:", err);
        setOverview({ nodes: baseNodes, edges: flowEdges });
        setCommittedBuilt(built);
      });
    return () => run.cancel();
  }, [built]);

  return { ...overview, layoutStatus };
}

// ── Project-wide symbol exploration ────────────────────────────────────

function useProjectSymbolGraph() {
  const graph = useDashboardStore((s) => s.graph);
  const filters = useDashboardStore((s) => s.filters);
  const nodeTypeFilters = useDashboardStore((s) => s.nodeTypeFilters);
  const detailLevel = useDashboardStore((s) => s.detailLevel);
  const showFunctionsInClassView = useDashboardStore((s) => s.showFunctionsInClassView);
  const projectAllViewActive = useDashboardStore((s) => s.projectAllViewActive);
  const selectedNodeId = useDashboardStore((s) => s.selectedNodeId);
  const searchResults = useDashboardStore((s) => s.searchResults);
  const tourHighlightedNodeIds = useDashboardStore((s) => s.tourHighlightedNodeIds);
  const diffMode = useDashboardStore((s) => s.diffMode);
  const changedNodeIds = useDashboardStore((s) => s.changedNodeIds);
  const affectedNodeIds = useDashboardStore((s) => s.affectedNodeIds);
  const selectNode = useDashboardStore((s) => s.selectNode);

  const built = useMemo(() => {
    if (!graph) return null;
    const roots = new Set(
      graph.layers
        .filter((layer) => matchesLayerFilter(layer.id, filters.layerIds))
        .flatMap((layer) => layer.nodeIds),
    );
    if (roots.size === 0 && !(projectAllViewActive && filters.layerIds.size === 0)) return null;

    const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));
    const eligibleEdges = filterEdgesByCategory(graph.edges, filters);
    const selectedSymbolType = projectAllViewActive
      ? "all"
      : detailLevel === "file"
        ? "file"
        : showFunctionsInClassView ? "function" : "class";
    const expanded = selectedSymbolType === "file"
      ? roots
      : selectedSymbolType === "all" && filters.layerIds.size === 0
        ? new Set(graph.nodes.map((node) => node.id))
        : expandCodeHierarchyNodeIds(
            eligibleEdges,
            nodesById,
            roots,
            selectedSymbolType === "all" || showFunctionsInClassView,
            selectedNodeId,
          );
    if (selectedSymbolType === "all" && filters.layerIds.size > 0) {
      const normalizeFilePath = (filePath: string) =>
        filePath.replace(/\\/g, "/").replace(/^\.\//, "");
      const rootFilePaths = new Set(
        graph.nodes
          .filter((node) => roots.has(node.id) && node.type === "file" && node.filePath)
          .map((node) => normalizeFilePath(node.filePath!)),
      );
      for (const node of graph.nodes) {
        if (
          (node.type === "class" || node.type === "function")
          && node.filePath
          && rootFilePaths.has(normalizeFilePath(node.filePath))
        ) expanded.add(node.id);
      }
    }
    const selectedFileNeighborhood = selectedSymbolType === "file" && selectedNodeId
      ? getRelatedFileNodeIds(eligibleEdges, nodesById, selectedNodeId)
      : null;
    const selectedSymbolNeighborhood =
      (selectedSymbolType === "class" || selectedSymbolType === "function") && selectedNodeId
      ? getRelatedSymbolNodeIds(eligibleEdges, nodesById, selectedNodeId, selectedSymbolType)
      : null;
    const selectedAllNeighborhood =
      selectedSymbolType === "all" && selectedNodeId
        ? getRelatedNodeIds(eligibleEdges, nodesById, selectedNodeId)
        : null;
    const visibleNodes = graph.nodes.filter((node) => {
      const matchesProjection = selectedSymbolType === "all"
        ? node.type === "file" || node.type === "class" || node.type === "function"
        : node.type === selectedSymbolType;
      return expanded.has(node.id)
        && (!selectedFileNeighborhood || selectedFileNeighborhood.has(node.id))
        && (!selectedSymbolNeighborhood || selectedSymbolNeighborhood.has(node.id))
        && (!selectedAllNeighborhood || selectedAllNeighborhood.has(node.id))
        && matchesProjection
        && matchesNodeFilters(node, filters, nodeTypeFilters);
    });
    const visibleIds = new Set(visibleNodes.map((node) => node.id));
    const matchingEdges = eligibleEdges.filter((edge) =>
      visibleIds.has(edge.source)
      && visibleIds.has(edge.target)
      && (!selectedAllNeighborhood || edge.source === selectedNodeId || edge.target === selectedNodeId),
    );
    const visibleEdges = selectedSymbolType === "all"
      ? [...new Map(matchingEdges.map((edge) => [graphEdgeIdentityKey(edge), edge])).values()]
      : matchingEdges;
    const flowNodes = visibleNodes.map((node) => buildCustomFlowNode(node, {
      diffMode,
      changedNodeIds,
      affectedNodeIds,
      onNodeClick: selectNode,
    }));
    const flowEdges: Edge[] = applyConnectionLineStyles(visibleEdges.map((edge, index) => ({
      id: `project-symbol-${index}-${edge.source}-${edge.target}`,
      source: edge.source,
      target: edge.target,
      label: edge.type,
      style: { stroke: "var(--color-edge)", strokeWidth: 1.25 },
      labelStyle: { fill: "var(--color-text-secondary)", fontSize: 9 },
    })), selectedNodeId, selectedSymbolType === "file" || selectedSymbolType === "function" || selectedSymbolType === "all");
    const dims = new Map(flowNodes.map((node) => [
      node.id,
      { width: NODE_WIDTH, height: NODE_HEIGHT },
    ]));
    return { flowNodes, flowEdges, dims, visibleEdges };
  }, [
    graph, filters, nodeTypeFilters, detailLevel, showFunctionsInClassView,
    projectAllViewActive, selectedNodeId, diffMode, changedNodeIds, affectedNodeIds,
  ]);

  const [layout, setLayout] = useState<{ nodes: Node[]; edges: Edge[] }>({ nodes: [], edges: [] });
  const [committedBuilt, setCommittedBuilt] = useState<typeof built>(null);
  const layoutStatus: "computing" | "ready" = committedBuilt === built ? "ready" : "computing";

  useEffect(() => {
    if (!built) {
      setLayout({ nodes: [], edges: [] });
      setCommittedBuilt(null);
      return;
    }
    const run = createLayoutRunGuard();
    const baseNodes = built.flowNodes as unknown as Node[];
    applyElkLayout(nodesToElkInput(baseNodes, built.flowEdges, built.dims), {
      strict: import.meta.env.DEV,
      phase: "project-symbols",
    }).then(({ positioned, issues }) => {
      if (!run.isCurrent()) return;
      if (issues.length > 0) useDashboardStore.getState().appendLayoutIssues(issues);
      setLayout({
        nodes: mergeElkPositions(baseNodes, positioned),
        edges: built.flowEdges,
      });
      setCommittedBuilt(built);
    }).catch((error) => {
      if (!run.isCurrent()) return;
      console.error("[project symbol ELK] layout failed:", error);
      setLayout({ nodes: baseNodes, edges: built.flowEdges });
      setCommittedBuilt(built);
    });
    return () => run.cancel();
  }, [built]);

  const nodes = useMemo(() => {
    const searchMap = new Map(searchResults.map((result) => [result.nodeId, result.score]));
    const tourSet = new Set(tourHighlightedNodeIds);
    return layout.nodes.map((node) => {
      const data = node.data as CustomFlowNode["data"];
      const score = searchMap.get(node.id);
      const selected = node.id === selectedNodeId;
      return {
        ...node,
        zIndex: selected ? 1000 : 0,
        data: {
          ...data,
          isSelected: selected,
          isHighlighted: score !== undefined,
          searchScore: score,
          isTourHighlighted: tourSet.has(node.id),
        },
      };
    });
  }, [layout.nodes, searchResults, tourHighlightedNodeIds, selectedNodeId]);

  return { nodes, edges: layout.edges, layoutStatus };
}

// ── Layer detail level: topology (ELK Stage 1) + visual overlay ─────────

interface LayerDetailTopology {
  nodes: Node[];
  edges: Edge[];
  portalNodes: PortalFlowNode[];
  portalEdges: Edge[];
  filteredEdges: KnowledgeGraph["edges"];
  filteredNodes: GraphNode[];
  containers: DerivedContainer[];
  nodeToContainer: Map<string, string>;
  intraContainer: GraphEdge[];
  source: object | null;
  stage1Tick: number;
}

const EMPTY_TOPOLOGY: LayerDetailTopology = {
  nodes: [],
  edges: [],
  portalNodes: [],
  portalEdges: [],
  filteredEdges: [],
  filteredNodes: [],
  containers: [],
  nodeToContainer: new Map(),
  intraContainer: [],
  source: null,
  stage1Tick: 0,
};

/**
 * Topology hook: derives containers, aggregates inter-container edges, then
 * runs Stage 1 ELK on container atoms (no children rendered yet — Task 12
 * lazy-expands them). Only recomputes when the graph structure, active
 * layer, persona, selection, diff state, focus, or filters change. Does NOT
 * depend on searchResults, tourHighlightedNodeIds, or expandedContainers
 * (Stage 2 concern).
 */
function useLayerDetailTopology(): LayerDetailTopology & {
  layoutStatus: "computing" | "ready";
} {
  const graph = useDashboardStore((s) => s.graph);
  const nodesById = useDashboardStore((s) => s.nodesById);
  const activeLayerId = useDashboardStore((s) => s.activeLayerId);
  const selectedNodeId = useDashboardStore((s) => s.selectedNodeId);
  const selectNode = useDashboardStore((s) => s.selectNode);
  const persona = useDashboardStore((s) => s.persona);
  const diffMode = useDashboardStore((s) => s.diffMode);
  const changedNodeIds = useDashboardStore((s) => s.changedNodeIds);
  const affectedNodeIds = useDashboardStore((s) => s.affectedNodeIds);
  const focusNodeId = useDashboardStore((s) => s.focusNodeId);
  const nodeTypeFilters = useDashboardStore((s) => s.nodeTypeFilters);
  const filters = useDashboardStore((s) => s.filters);
  const drillIntoLayer = useDashboardStore((s) => s.drillIntoLayer);
  const detailLevel = useDashboardStore((s) => s.detailLevel);
  const showFunctionsInClassView = useDashboardStore((s) => s.showFunctionsInClassView);

  const handleNodeSelect = useCallback(
    (nodeId: string) => {
      selectNode(nodeId);
    },
    [selectNode],
  );

  // Stable across renders so ContainerNode's memo() actually short-circuits.
  // Reading toggleContainer via getState() avoids subscribing this hook to
  // expandedContainers — Stage 1 must not relayout on expand.
  const handleContainerToggle = useCallback(
    (id: string) => useDashboardStore.getState().toggleContainer(id),
    [],
  );

  // ── Structural build (synchronous): filtering + containers + nodes/edges
  // pre-layout. Re-runs whenever the inputs that drive container derivation
  // change. The only async piece is the ELK call below.
  const built = useMemo(() => {
    if (!graph || !activeLayerId) return null;

    const activeLayer = graph.layers.find((l) => l.id === activeLayerId);
    if (!activeLayer || !matchesLayerFilter(activeLayerId, filters.layerIds)) return null;

    const layerNodeIds = new Set(activeLayer.nodeIds);
    const selectedNode = selectedNodeId ? nodesById.get(selectedNodeId) : undefined;
    const selectedFileRootId =
      detailLevel === "file" && selectedNode?.type === "file"
        ? selectedNodeId
        : null;

    // When a file is selected from the project-wide Files projection, scope
    // the layer detail to that file and its contained code branches instead
    // of rendering every file in the containing layer.
    const expandedLayerNodeIds = selectedFileRootId
      ? expandCodeHierarchyNodeIds(
          graph.edges,
          nodesById,
          new Set([selectedFileRootId]),
          true,
          selectedFileRootId,
        )
      : detailLevel === "file"
        ? new Set(layerNodeIds)
        : expandCodeHierarchyNodeIds(
            graph.edges,
            nodesById,
            layerNodeIds,
            showFunctionsInClassView,
            selectedNodeId,
          );

    const subFileTypes = new Set(["function", "class"]);
    const allVisibleTypes = STRUCTURAL_VISIBLE_TYPES;

    let filteredGraphNodes = graph.nodes.filter((n) => {
      if (!expandedLayerNodeIds.has(n.id)) return false;
      if (!allVisibleTypes.has(n.type)) return false;
      const isSelectedNode = n.id === selectedNodeId;
      if (persona === "non-technical" && subFileTypes.has(n.type) && !isSelectedNode) return false;
      // An explicit search selection takes precedence over visibility filters
      // so the target can be located without resetting the user's filters.
      if (!isSelectedNode && !matchesNodeFilters(n, filters, nodeTypeFilters)) return false;
      return true;
    });
    
    const typeCounts = filteredGraphNodes.reduce<Record<string, number>>((counts, node) => {
      counts[node.type] = (counts[node.type] ?? 0) + 1;
      return counts;
    }, {});
    reportDevDiagnostic("topology.filtered-nodes", {
      activeLayerId,
      graphNodeCount: graph.nodes.length,
      activeLayerNodeCount: layerNodeIds.size,
      expandedLayerNodeCount: expandedLayerNodeIds.size,
      filters: {
        architectureCategories: [...filters.architectureCategories],
        nodeTypes: [...filters.nodeTypes],
        testContexts: [...filters.testContexts],
        layerIds: [...filters.layerIds],
        edgeCategories: [...filters.edgeCategories],
        complexities: [...filters.complexities],
      },
      nodeTypeFilters,
      filteredNodeCount: filteredGraphNodes.length,
      filteredNodeTypeCounts: typeCounts,
      filteredNodeIds: filteredGraphNodes.map((node) => node.id),
      focusNodeId,
      detailLevel,
    });
    let filteredNodeIds = new Set(filteredGraphNodes.map((n) => n.id));

    let filteredGraphEdges = graph.edges.filter(
      (e) => filteredNodeIds.has(e.source)
        && filteredNodeIds.has(e.target)
        && matchesEdgeFilters(e, filters),
    );
    reportDevDiagnostic("topology.filtered-edges", {
      activeLayerId,
      detailLevel,
      showFunctionsInClassView,
      graphEdgeCount: graph.edges.length,
      filteredNodeCount: filteredGraphNodes.length,
      filteredEdgeCount: filteredGraphEdges.length,
      filteredEdges: filteredGraphEdges.slice(0, 40).map((edge) => ({
        source: edge.source,
        target: edge.target,
        type: edge.type,
      })),
    });

    // Focus mode: 1-hop neighborhood within the layer
    if (focusNodeId && filteredNodeIds.has(focusNodeId)) {
      const focusNeighborIds = new Set<string>([focusNodeId]);
      for (const edge of filteredGraphEdges) {
        if (edge.source === focusNodeId) focusNeighborIds.add(edge.target);
        if (edge.target === focusNodeId) focusNeighborIds.add(edge.source);
      }
      filteredGraphNodes = filteredGraphNodes.filter((n) =>
        focusNeighborIds.has(n.id),
      );
      filteredNodeIds = new Set(filteredGraphNodes.map((n) => n.id));
      filteredGraphEdges = filteredGraphEdges.filter(
        (e) => filteredNodeIds.has(e.source) && filteredNodeIds.has(e.target),
      );
    }

    // Keep file nodes visible in every detail level. Classes/functions are
    // projected onto the same file/folder containers by filePath.
    const basisNodes = filteredGraphNodes.filter((n) => n.type === "file");
    if (detailLevel === "class") {
      filteredGraphNodes = filterClassDetailNodes(filteredGraphNodes, showFunctionsInClassView);
      filteredNodeIds = new Set(filteredGraphNodes.map((n) => n.id));
      filteredGraphEdges = filteredGraphEdges.filter(
        (edge) => filteredNodeIds.has(edge.source) && filteredNodeIds.has(edge.target),
      );
    }

    // Derive containers + bucket edges
    const basisIds = new Set(basisNodes.map((n) => n.id));
    const basisEdges = graph.edges.filter(
      (e) => basisIds.has(e.source) && basisIds.has(e.target),
    );
    const { containers, ungrouped } = deriveContainers(
      filteredGraphNodes,
      filteredGraphEdges,
      activeLayer.containerLabels,
      "Cluster",
      { nodes: basisNodes, edges: basisEdges },
    );
    reportDevDiagnostic("topology.derived-containers", {
      activeLayerId,
      filteredNodeCount: filteredGraphNodes.length,
      filteredNodeIds: filteredGraphNodes.map((node) => node.id),
      containerCount: containers.length,
      containers: containers.map((container) => ({
        id: container.id,
        name: container.name,
        nodeCount: container.nodeIds.length,
        nodeIds: container.nodeIds,
      })),
      ungroupedCount: ungrouped.length,
      ungroupedNodeIds: ungrouped,
    });
    const ungroupedSet = new Set(ungrouped);
    const nodeToContainer = new Map<string, string>();
    for (const c of containers) {
      for (const id of c.nodeIds) nodeToContainer.set(id, c.id);
    }
    // Ungrouped nodes are their own atoms — register them so edge
    // aggregation treats inter-(container,ungrouped) edges as cross-atom.
    for (const id of ungroupedSet) {
      nodeToContainer.set(id, id);
    }
    // Preserve cross-layer portal routing from file-level dependencies even
    // though file nodes are hidden in class view.
    if (detailLevel === "class") {
      const containerByFilePath = new Map<string, string>();
      for (const node of filteredGraphNodes) {
        if (node.type !== "class" && node.type !== "function") continue;
        if (!node.filePath) continue;
        const containerId = nodeToContainer.get(node.id);
        if (containerId) containerByFilePath.set(node.filePath, containerId);
      }
      for (const fileNode of basisNodes) {
        if (!fileNode.filePath) continue;
        const containerId = containerByFilePath.get(fileNode.filePath);
        if (containerId) nodeToContainer.set(fileNode.id, containerId);
      }
    }
    const { intraContainer, interContainerAggregated } = aggregateContainerEdges(
      filteredGraphEdges,
      nodeToContainer,
    );

    // Container size estimate (size memory takes priority).
    // Caps prevent first-paint sprawl: at 100 children sqrt() yields
    // ~3360px which renders as a huge empty box pre-expansion. Stage 2
    // sets the actual size once it's measured, and Task 15 re-flows.
    const STAGE1_MAX_CONTAINER_WIDTH = 800;
    const STAGE1_MAX_CONTAINER_HEIGHT = 600;
    const sizeMemory = useDashboardStore.getState().containerSizeMemory;
    const containerWidth = (c: DerivedContainer) => {
      const memo = sizeMemory.get(c.id)?.width;
      if (memo) return memo;
      const estimate = Math.sqrt(c.nodeIds.length) * NODE_WIDTH * 1.2;
      return Math.min(STAGE1_MAX_CONTAINER_WIDTH, Math.max(NODE_WIDTH, estimate));
    };
    const containerHeight = (c: DerivedContainer) => {
      const memo = sizeMemory.get(c.id)?.height;
      if (memo) return memo;
      const estimate = Math.sqrt(c.nodeIds.length) * NODE_HEIGHT * 1.2;
      return Math.min(STAGE1_MAX_CONTAINER_HEIGHT, Math.max(NODE_HEIGHT, estimate));
    };

    // Build container flow nodes (children NOT rendered yet — Task 12)
    const containerFlowNodes: ContainerFlowNode[] = containers.map((c, idx) => ({
      id: c.id,
      type: "container" as const,
      position: { x: 0, y: 0 },
      width: containerWidth(c),
      height: containerHeight(c),
      data: {
        containerId: c.id,
        name: c.name,
        childCount: c.nodeIds.length,
        strategy: c.strategy,
        colorIndex: idx % 12,
        isExpanded: false,
        hasSearchHits: false,
        isDiffAffected: false, // Task 14 will populate this
        isFocusedViaChild: false,
        onToggle: handleContainerToggle,
      },
    }));

    // Build ungrouped file flow nodes (existing CustomFlowNode shape)
    const ungroupedFlowNodes: CustomFlowNode[] = filteredGraphNodes
      .filter((n) => ungroupedSet.has(n.id))
      .map((node) => ({
        id: node.id,
        type: "custom" as const,
        position: { x: 0, y: 0 },
        data: {
          label: node.name ?? node.filePath?.split("/").pop() ?? node.id,
          nodeType: node.type,
          summary: node.summary,
          complexity: node.complexity,
          tags: node.tags,
          isHighlighted: false,
          searchScore: undefined,
          isSelected: false,
          isTourHighlighted: false,
          isDiffChanged: diffMode && changedNodeIds.has(node.id),
          isDiffAffected: diffMode && affectedNodeIds.has(node.id),
          isDiffFaded: diffMode && !changedNodeIds.has(node.id) && !affectedNodeIds.has(node.id),
          isNeighbor: false,
          isSelectionFaded: false,
          onNodeClick: handleNodeSelect,
        },
      }));

    // Aggregated cross-atom edges (count label, log-scaled stroke).
    // diffMode dims unaffected aggregated edges (no per-edge diff data — we
    // can't tell which underlying edges are impacted without expanding a
    // container, so just fade everything in diff mode at this stage).
    const aggEdges: Edge[] = interContainerAggregated.map((agg, i) => {
      const baseStyle = diffMode
        ? { stroke: "var(--color-edge-dim)", strokeWidth: 1 }
        : {
            stroke: "var(--color-edge)",
            strokeWidth: Math.min(1 + Math.log2(agg.count + 1), 5),
          };
      return {
        id: `agg-${i}`,
        source: agg.sourceContainerId,
        target: agg.targetContainerId,
        label: String(agg.count),
        style: baseStyle,
        labelStyle: {
          fill: diffMode ? "var(--color-text-muted)" : "var(--color-text-secondary)",
          fontSize: 11,
        },
      };
    });

    // Portal nodes for connected external layers (unchanged)
    // Portal aggregation uses the same visible node/edge set as category filters.
    // A hidden remote endpoint must not leave a stale portal connection.
    const filteredLayerGraph = filterLayerConnectionsGraph(graph, filters, nodeTypeFilters);
    const portals = detailLevel === "class" && filteredGraphNodes.length === 0
      ? []
      : computePortals(filteredLayerGraph, activeLayerId);
    const layerIndexMap = new Map(graph.layers.map((l, i) => [l.id, i]));

    const portalNodes: PortalFlowNode[] = portals.map((portal) => ({
      id: `portal:${portal.layerId}`,
      type: "portal" as const,
      position: { x: 0, y: 0 },
      data: {
        targetLayerId: portal.layerId,
        targetLayerName: portal.layerName,
        connectionCount: portal.connectionCount,
        layerColorIndex: layerIndexMap.get(portal.layerId) ?? 0,
        onNavigate: drillIntoLayer,
      },
    }));

    const portalEdges: Edge[] = [];
    let portalEdgeIdx = aggEdges.length;
    for (const portal of portals) {
      const crossFiles = findCrossLayerFileNodes(filteredLayerGraph, activeLayerId, portal.layerId);
      // Dedupe by atom — multiple files in the same container hitting the
      // same portal collapse to one Stage 1 edge. Task 12 will re-route to
      // the actual file ids when the source container expands.
      const seenAtoms = new Set<string>();
      for (const fileId of crossFiles) {
        if (!filteredNodeIds.has(fileId) && !(detailLevel === "class" && basisIds.has(fileId))) continue;
        const atomId = nodeToContainer.get(fileId) ?? fileId;
        if (seenAtoms.has(atomId)) continue;
        seenAtoms.add(atomId);
        portalEdges.push({
          id: `e-${portalEdgeIdx++}`,
          source: atomId,
          target: `portal:${portal.layerId}`,
          style: { stroke: "var(--color-edge-dim)", strokeWidth: 1, strokeDasharray: "4 4" },
          animated: false,
        });
      }
    }

    return {
      containers,
      ungrouped,
      nodeToContainer,
      intraContainer,
      filteredGraphNodes,
      filteredGraphEdges,
      containerFlowNodes,
      ungroupedFlowNodes,
      aggEdges,
      portalNodes,
      portalEdges,
    };
  }, [
    graph,
    nodesById,
    activeLayerId,
    selectedNodeId,
    persona,
    diffMode,
    changedNodeIds,
    affectedNodeIds,
    focusNodeId,
    nodeTypeFilters,
    filters,
    drillIntoLayer,
    detailLevel,
    showFunctionsInClassView,
    handleNodeSelect,
    handleContainerToggle,
  ]);

  // ── Async ELK Stage 1 layout ────────────────────────────────────────────
  // `stage1Tick` is bumped by the Stage 2 effect when an actual container
  // size deviates >20% from the Stage 1 estimate — it forces this effect
  // to re-run with the now-cached actual size in containerSizeMemory so
  // surrounding atoms reflow into the correct positions.
  const stage1Tick = useDashboardStore((s) => s.stage1Tick);
  const [topology, setTopology] = useState<LayerDetailTopology>(EMPTY_TOPOLOGY);
  const [layoutStatus, setLayoutStatus] = useState<"computing" | "ready">("ready");

  useEffect(() => {
    if (!built) {
      setTopology({ ...EMPTY_TOPOLOGY, stage1Tick });
      setLayoutStatus("ready");
      return;
    }
    const run = createLayoutRunGuard();
    const {
      containers,
      nodeToContainer,
      intraContainer,
      filteredGraphNodes,
      filteredGraphEdges,
      containerFlowNodes,
      ungroupedFlowNodes,
      aggEdges,
      portalNodes,
      portalEdges,
    } = built;

    // Build Stage 1 ELK input: containers as opaque atoms + ungrouped files
    // + portals, all at the top level.
    //
    // Read containerSizeMemory at effect-run time so that a Stage 2-driven
    // re-layout (via `stage1Tick`) picks up the freshly measured actual
    // size and routes around the now-correctly-sized atom. The structural
    // memo intentionally does NOT depend on `stage1Tick` (avoids rebuilding
    // the entire layer's structural state), so we override widths from
    // size memory here.
    const sizeMemoryAtRun = useDashboardStore.getState().containerSizeMemory;
    const stage1Children: ElkChild[] = [
      ...containerFlowNodes.map((cn) => {
        const memo = sizeMemoryAtRun.get(cn.id);
        return {
          id: cn.id,
          width: memo?.width ?? cn.width ?? NODE_WIDTH,
          height: memo?.height ?? cn.height ?? NODE_HEIGHT,
        };
      }),
      ...ungroupedFlowNodes.map((un) => ({
        id: un.id,
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
      })),
      ...portalNodes.map((pn) => ({
        id: pn.id,
        width: PORTAL_NODE_WIDTH,
        height: PORTAL_NODE_HEIGHT,
      })),
    ];

    const stage1Edges: ElkEdge[] = [
      ...aggEdges.map((e) => ({
        id: e.id,
        sources: [String(e.source)],
        targets: [String(e.target)],
      })),
      ...portalEdges.map((e) => ({
        id: e.id,
        sources: [String(e.source)],
        targets: [String(e.target)],
      })),
    ];

    reportDevDiagnostic("topology.stage1.input", {
      activeLayerId,
      stage1NodeCount: stage1Children.length,
      stage1NodeIds: stage1Children.map((child) => child.id),
      stage1EdgeCount: stage1Edges.length,
      filteredNodeCount: filteredGraphNodes.length,
      containerCount: containers.length,
    });
    const elkInput: ElkInput = {
      id: "layer",
      layoutOptions: ELK_DEFAULT_LAYOUT_OPTIONS,
      children: stage1Children,
      edges: stage1Edges,
    };

    const allBaseNodes: Node[] = [
      ...(containerFlowNodes as unknown as Node[]),
      ...(ungroupedFlowNodes as unknown as Node[]),
      ...(portalNodes as unknown as Node[]),
    ];
    const stage1FlowEdges = [...aggEdges, ...portalEdges];
    const stage1Dims = new Map(stage1Children.map((child) => [
      child.id,
      { width: child.width ?? NODE_WIDTH, height: child.height ?? NODE_HEIGHT },
    ]));

    const commitStage1Topology = (nodes: Node[], issueCount: number, usedFallback: boolean) => {
      reportDevDiagnostic("topology.stage1.completed", {
        activeLayerId,
        positionedNodeCount: nodes.length,
        positionedNodeIds: nodes.map((node) => node.id),
        filteredNodeCount: filteredGraphNodes.length,
        filteredNodeIds: filteredGraphNodes.map((node) => node.id),
        containerCount: containers.length,
        containers: containers.map((container) => ({ id: container.id, nodeCount: container.nodeIds.length, nodeIds: container.nodeIds })),
        portalNodeCount: portalNodes.length,
        issueCount,
        usedFallback,
      });
      setTopology({
        nodes,
        edges: aggEdges,
        portalNodes,
        portalEdges,
        filteredEdges: filteredGraphEdges,
        filteredNodes: filteredGraphNodes,
        containers,
        nodeToContainer,
        intraContainer,
        source: built,
        stage1Tick,
      });
      setLayoutStatus("ready");
    };

    const commitStage1Fallback = (
      reason: string,
      issues: Awaited<ReturnType<typeof applyElkLayout>>["issues"] = [],
    ) => {
      useDashboardStore.getState().appendLayoutIssues([
        ...issues,
        {
          level: "fatal",
          category: "elk-stage1-layout-failed",
          message: `ELK Stage 1 could not provide a complete layout: ${reason}. A deterministic grid fallback was applied.`,
        },
      ]);
      const fallback = applyGridLayout(allBaseNodes, stage1FlowEdges, stage1Dims);
      commitStage1Topology(fallback.nodes, issues.length + 1, true);
    };

    setLayoutStatus("computing");
    applyElkLayout(elkInput, { strict: import.meta.env.DEV, phase: "layer-detail-stage1" })
      .then(({ positioned, issues }) => {
        if (!run.isCurrent()) return;
        const missingPositionIds = getMissingElkPositionIds(
          stage1Children.map((child) => child.id),
          positioned,
        );
        if (missingPositionIds.length > 0) {
          commitStage1Fallback(
            `missing coordinates for ${missingPositionIds.length} node(s): ${missingPositionIds.join(", ")}`,
            issues,
          );
          return;
        }
        if (issues.length > 0) {
          // Funnel into store so WarningBanner surfaces them.
          useDashboardStore.getState().appendLayoutIssues(issues);
        }
        commitStage1Topology(mergeElkPositions(allBaseNodes, positioned), issues.length, false);
      })
      .catch((err) => {
        if (!run.isCurrent()) return;
        const message = err instanceof Error ? err.message : String(err);
        console.error("[layer-detail Stage 1 ELK] layout failed:", err);
        commitStage1Fallback(message);
      });

    return () => run.cancel();
  }, [built, stage1Tick]);

  // ── Stage 2: lazy per-container layout on expand ───────────────────────
  // Watches expandedContainers and computes ELK on each newly-expanded
  // container's children (without a cache entry). Critically does NOT
  // depend on `built` — expanding a container must not trigger Stage 1
  // relayout of the surrounding atoms.
  const expandedContainers = useDashboardStore((s) => s.expandedContainers);
  const containerLayoutCache = useDashboardStore((s) => s.containerLayoutCache);
  const setContainerLayout = useDashboardStore((s) => s.setContainerLayout);
  const setContainerLayoutFailure = useDashboardStore((s) => s.setContainerLayoutFailure);
  const bumpStage1Tick = useDashboardStore((s) => s.bumpStage1Tick);

  const stage2Containers = topology.containers;
  const stage2Intra = topology.intraContainer;

  useEffect(() => {
    if (stage2Containers.length === 0) return;
    reportDevDiagnostic("topology.stage2.state", {
      expandedContainerIds: [...expandedContainers],
      topologyContainerCount: stage2Containers.length,
      topologyContainers: stage2Containers.map((container) => ({ id: container.id, nodeCount: container.nodeIds.length, nodeIds: container.nodeIds })),
      cacheEntries: [...containerLayoutCache.entries()].map(([id, cache]) => ({ id, childPositionCount: cache.childPositions.size, childIds: [...cache.childPositions.keys()] })),
    });
    const toCompute = [...expandedContainers].filter((id) => {
      const container = stage2Containers.find((candidate) => candidate.id === id);
      return container
        ? shouldScheduleStage2Layout(id, container.nodeIds, containerLayoutCache)
        : false;
    });
    reportDevDiagnostic("topology.stage2.scheduled", {
      expandedContainerIds: [...expandedContainers],
      scheduledContainerIds: toCompute,
      scheduledContainers: toCompute.map((id) => {
        const container = stage2Containers.find((candidate) => candidate.id === id);
        return { id, childCount: container?.nodeIds.length ?? 0, childIds: container?.nodeIds ?? [] };
      }),
    });
    if (toCompute.length === 0) return;

    const run = createLayoutRunGuard();
    // Capture sizeMemory BEFORE any setContainerLayout writes so the
    // deviation check below compares against the size Stage 1 actually
    // used. (setContainerLayout overwrites containerSizeMemory with the
    // new actualSize.)
    const sizeMemoryBefore = useDashboardStore.getState().containerSizeMemory;
    Promise.all(
      toCompute.map(async (containerId) => {
        const c = stage2Containers.find((cc) => cc.id === containerId);
        if (!c) return null;
        const childIds = new Set(c.nodeIds);
        const childEdges = stage2Intra.filter(
          (e) => childIds.has(e.source) && childIds.has(e.target),
        );
        const stage2Children: ElkChild[] = c.nodeIds.map((id) => ({
          id,
          width: NODE_WIDTH,
          height: NODE_HEIGHT,
        }));
        const stage2Edges: ElkEdge[] = childEdges.map((e, i) => ({
          id: `${containerId}-e${i}`,
          sources: [e.source],
          targets: [e.target],
        }));
        const stage2Input: ElkInput = {
          id: containerId,
          layoutOptions: ELK_DEFAULT_LAYOUT_OPTIONS,
          children: stage2Children,
          edges: stage2Edges,
        };
        const memo = sizeMemoryBefore.get(containerId);
        const STAGE1_MAX_W = 800;
        const STAGE1_MAX_H = 600;
        const stage1Width = memo?.width
          ?? Math.min(
            STAGE1_MAX_W,
            Math.max(NODE_WIDTH, Math.sqrt(c.nodeIds.length) * NODE_WIDTH * 1.2),
          );
        const stage1Height = memo?.height
          ?? Math.min(
            STAGE1_MAX_H,
            Math.max(NODE_HEIGHT, Math.sqrt(c.nodeIds.length) * NODE_HEIGHT * 1.2),
          );
        const fallbackSize = { width: stage1Width, height: stage1Height };
        let issues: Awaited<ReturnType<typeof applyElkLayout>>["issues"] = [];
        try {
          const result = await applyElkLayout(stage2Input, {
            strict: import.meta.env.DEV,
            phase: "layer-detail-stage2",
          });
          issues = result.issues;
          const { positioned } = result;
          const missingPositionIds = getMissingElkPositionIds(
            stage2Children.map((child) => child.id),
            positioned,
          );
          const positionedChildIds = new Set(
            (positioned.children ?? []).map((child) => child.id),
          );
          reportDevDiagnostic("topology.stage2.completed", {
            containerId,
            requestedChildCount: stage2Children.length,
            requestedChildIds: stage2Children.map((child) => child.id),
            positionedChildCount: positionedChildIds.size,
            positionedChildIds: [...positionedChildIds],
            missingPositionIds,
            issueCount: issues.length,
          });

          if (missingPositionIds.length > 0) {
            throw new Error(
              `Stage 2 layout omitted finite coordinates for ${missingPositionIds.length} child position(s): ${missingPositionIds.join(", ")}`,
            );
          }
          const childPositions = new Map<string, { x: number; y: number }>();
          let maxX = 0;
          let maxY = 0;
          for (const ch of positioned.children ?? []) {
            const x = ch.x as number;
            const y = ch.y as number;
            const w = ch.width ?? NODE_WIDTH;
            const h = ch.height ?? NODE_HEIGHT;
            childPositions.set(ch.id, { x, y });
            if (x + w > maxX) maxX = x + w;
            if (y + h > maxY) maxY = y + h;
          }
          const actualSize = { width: maxX + 40, height: maxY + 60 };
          const dw = Math.abs(actualSize.width - stage1Width) / stage1Width;
          const dh = Math.abs(actualSize.height - stage1Height) / stage1Height;
          const deviated = dw > 0.2 || dh > 0.2;
          return { containerId, childPositions, actualSize, deviated, issues, fallbackSize };
        } catch (err) {
          return { containerId, error: err, issues, fallbackSize };
        }
      }),
    ).then((results) => {
      if (!run.isCurrent()) return;
      let anyDeviated = false;
      for (const r of results) {
        if (!r) continue;
        if ("error" in r) {
          const errorMessage = r.error instanceof Error ? r.error.message : String(r.error);
          console.error(`[Stage 2 ${r.containerId}] layout failed:`, r.error);
          useDashboardStore.getState().appendLayoutIssues([
            ...r.issues,
            {
              level: "fatal",
              category: "elk-stage2-layout-failed",
              message: `Stage 2 layout failed for container ${r.containerId}: ${errorMessage}. Collapse and expand the container to retry.`,
            },
          ]);
          setContainerLayoutFailure(r.containerId, r.fallbackSize, errorMessage);
          continue;
        }
        if (r.issues.length > 0) {
          // Publish diagnostics only after confirming this run is still current.
          useDashboardStore.getState().appendLayoutIssues(r.issues);
        }
        setContainerLayout(r.containerId, r.childPositions, r.actualSize);
        if (r.deviated) anyDeviated = true;
      }
      // Only bump if at least one container's actual size differed >20%
      // from its Stage 1 estimate. Bumping unconditionally would loop:
      // Stage 1 → Stage 2 → bump → Stage 1 → ... With the >20% gate,
      // after the re-layout containerSizeMemory holds the actual size, so
      // the next Stage 2 sees a 0% deviation and the loop terminates.
      if (anyDeviated) bumpStage1Tick();
    });

    return () => run.cancel();
  }, [
    expandedContainers,
    stage2Containers,
    stage2Intra,
    containerLayoutCache,
    setContainerLayout,
    setContainerLayoutFailure,
    bumpStage1Tick,
  ]);

  // Stage 1 status is committed asynchronously. Until the topology and
  // revision match the current structural build, the previous layout must
  // not be considered ready by GraphView's viewport-fit effect.
  const currentLayoutStatus = isLayoutResultCurrent(
    built,
    topology.source,
    stage1Tick,
    topology.stage1Tick,
  ) ? layoutStatus : "computing";

  return { ...topology, layoutStatus: currentLayoutStatus };
}

/**
 * Build a CustomFlowNode from a GraphNode. Mirrors the shape produced by
 * the inline ungroupedFlowNodes builder in useLayerDetailTopology — kept
 * symmetric so Stage 2 lazy-expanded children look the same as ungrouped
 * file nodes.
 */
function buildCustomFlowNode(
  node: GraphNode,
  opts: {
    diffMode: boolean;
    changedNodeIds: Set<string>;
    affectedNodeIds: Set<string>;
    onNodeClick: (nodeId: string) => void;
  },
): CustomFlowNode {
  return {
    id: node.id,
    type: "custom" as const,
    position: { x: 0, y: 0 },
    data: {
      label: node.name ?? node.filePath?.split("/").pop() ?? node.id,
      nodeType: node.type,
      summary: node.summary,
      complexity: node.complexity,
      tags: node.tags,
      isHighlighted: false,
      searchScore: undefined,
      isSelected: false,
      isTourHighlighted: false,
      isDiffChanged: opts.diffMode && opts.changedNodeIds.has(node.id),
      isDiffAffected: opts.diffMode && opts.affectedNodeIds.has(node.id),
      isDiffFaded:
        opts.diffMode &&
        !opts.changedNodeIds.has(node.id) &&
        !opts.affectedNodeIds.has(node.id),
      isNeighbor: false,
      isSelectionFaded: false,
      onNodeClick: opts.onNodeClick,
    },
  };
}

/**
 * Visual overlay: cheap O(n) pass that applies selection, search, and tour
 * state onto already-positioned nodes. Avoids triggering ELK relayout.
 *
 * Container atoms whose children are focused or selected light up via
 * `isFocusedViaChild` — neighbor sets are mapped through `nodeToContainer`
 * so collapsed containers still show the relationship.
 *
 * Also folds in Stage 2 outputs:
 *   - Expanded children are emitted as React Flow children (`parentId` +
 *     `extent: "parent"`) using cached positions from `containerLayoutCache`.
 *   - Aggregated edges incident to an expanded container are replaced with
 *     the underlying file→file edges from `topo.filteredEdges`.
 */
function useLayerDetailGraph() {
  const selectedNodeId = useDashboardStore((s) => s.selectedNodeId);
  const searchResults = useDashboardStore((s) => s.searchResults);
  const tourHighlightedNodeIds = useDashboardStore((s) => s.tourHighlightedNodeIds);
  const expandedContainers = useDashboardStore((s) => s.expandedContainers);
  const containerLayoutCache = useDashboardStore((s) => s.containerLayoutCache);
  const diffMode = useDashboardStore((s) => s.diffMode);
  const changedNodeIds = useDashboardStore((s) => s.changedNodeIds);
  const affectedNodeIds = useDashboardStore((s) => s.affectedNodeIds);
  const focusNodeId = useDashboardStore((s) => s.focusNodeId);
  const selectNode = useDashboardStore((s) => s.selectNode);
  const expandContainer = useDashboardStore((s) => s.expandContainer);

  const handleNodeSelect = useCallback(
    (nodeId: string) => selectNode(nodeId),
    [selectNode],
  );

  const topo = useLayerDetailTopology();

  // Search navigation must reveal a selected symbol even when the user had
  // previously collapsed its containing file/folder.
  useEffect(() => {
    if (!selectedNodeId) return;
    const containerId = topo.nodeToContainer.get(selectedNodeId);
    if (containerId && containerId !== selectedNodeId) {
      expandContainer(containerId);
    }
  }, [selectedNodeId, topo.nodeToContainer, expandContainer]);

  // Build expanded child nodes from the layout cache for any expanded
  // container whose layout has been computed. Collapsed containers
  // contribute zero children (gating on `expandedContainers`).
  const expandedChildNodes = useMemo<Node[]>(() => {
    if (expandedContainers.size === 0) return [];
    const out: Node[] = [];
    const nodeById = new Map(topo.filteredNodes.map((n) => [n.id, n]));
    reportDevDiagnostic("topology.stage2.expanded-children", {
      expandedContainerIds: [...expandedContainers],
      cacheContainerIds: [...containerLayoutCache.keys()],
      filteredNodeCount: topo.filteredNodes.length,
      filteredNodeIds: topo.filteredNodes.map((node) => node.id),
    });
    for (const containerId of expandedContainers) {
      const cache = containerLayoutCache.get(containerId);
      const container = topo.containers.find((c) => c.id === containerId);
      if (!cache || !container) continue;
      for (const childId of container.nodeIds) {
        const node = nodeById.get(childId);
        const pos = cache.childPositions.get(childId);
        if (!node || !pos) continue;
        const base = buildCustomFlowNode(node, {
          diffMode,
          changedNodeIds,
          affectedNodeIds,
          onNodeClick: handleNodeSelect,
        });
        out.push({
          ...base,
          parentId: containerId,
          extent: "parent",
          position: pos,
        } as Node);
      }
    }
    
    return out;
  }, [
    expandedContainers,
    containerLayoutCache,
    topo.containers,
    topo.nodeToContainer,
    topo.filteredNodes,
    diffMode,
    changedNodeIds,
    affectedNodeIds,
    handleNodeSelect,
  ]);

  // ── Container visual overlay flags (Task 14) ────────────────────────────
  // O(searchResults) — bucket search hits by container atom.
  const searchHitsByContainer = useMemo(() => {
    const m = new Map<string, number>();
    if (searchResults.length === 0) return m;
    for (const r of searchResults) {
      const cid = topo.nodeToContainer.get(r.nodeId);
      // Only count when the file is actually inside a container (cid !== file id).
      if (!cid || cid === r.nodeId) continue;
      m.set(cid, (m.get(cid) ?? 0) + 1);
    }
    return m;
  }, [searchResults, topo.nodeToContainer]);

  // O(changed + affected) — set of container atoms touched by the diff.
  const diffContainers = useMemo(() => {
    const s = new Set<string>();
    if (!diffMode) return s;
    for (const id of changedNodeIds) {
      const cid = topo.nodeToContainer.get(id);
      if (cid && cid !== id) s.add(cid);
    }
    for (const id of affectedNodeIds) {
      const cid = topo.nodeToContainer.get(id);
      if (cid && cid !== id) s.add(cid);
    }
    return s;
  }, [diffMode, changedNodeIds, affectedNodeIds, topo.nodeToContainer]);
  // O(filteredEdges) — focus node's container + 1-hop neighbor containers.
  const focusContainerIds = useMemo(() => {
    const s = new Set<string>();
    if (!focusNodeId) return s;
    const focusCid = topo.nodeToContainer.get(focusNodeId);
    if (focusCid && focusCid !== focusNodeId) s.add(focusCid);
    for (const e of topo.filteredEdges) {
      if (e.source === focusNodeId) {
        const cid = topo.nodeToContainer.get(e.target);
        if (cid && cid !== e.target) s.add(cid);
      } else if (e.target === focusNodeId) {
        const cid = topo.nodeToContainer.get(e.source);
        if (cid && cid !== e.source) s.add(cid);
      }
    }
    return s;
  }, [focusNodeId, topo.filteredEdges, topo.nodeToContainer]);

  // Selection neighbor highlighting for containers: when the selected node
  // (or one of its neighbors) lives inside a container, that container atom
  // should pop visually so the user can see where the relationship lives
  // even when the container is collapsed. We piggyback on `isFocusedViaChild`
  // since ContainerNode already styles that flag (gold border emphasis).
  const selectionContainerIds = useMemo(() => {
    const s = new Set<string>();
    if (!selectedNodeId) return s;
    const selCid = topo.nodeToContainer.get(selectedNodeId);
    if (selCid && selCid !== selectedNodeId) s.add(selCid);
    for (const e of topo.filteredEdges) {
      if (e.source === selectedNodeId) {
        const cid = topo.nodeToContainer.get(e.target);
        if (cid && cid !== e.target) s.add(cid);
      } else if (e.target === selectedNodeId) {
        const cid = topo.nodeToContainer.get(e.source);
        if (cid && cid !== e.source) s.add(cid);
      }
    }
    return s;
  }, [selectedNodeId, topo.filteredEdges, topo.nodeToContainer]);

  // Combine Stage 1 nodes with Stage 2 expanded children, then apply the
  // visual overlay (selection, search, tour) to every CustomFlowNode in
  // the combined set. Container nodes get their own overlay branch.
  const nodes = useMemo(() => {
    const combined: Node[] = [...topo.nodes, ...expandedChildNodes];

    const searchMap = new Map(searchResults.map((r) => [r.nodeId, r.score]));
    const tourSet = new Set(tourHighlightedNodeIds);

    // Build neighbor set for selection highlighting
    const neighborNodeIds = new Set<string>();
    if (selectedNodeId) {
      for (const edge of topo.filteredEdges) {
        if (edge.source === selectedNodeId) neighborNodeIds.add(edge.target);
        if (edge.target === selectedNodeId) neighborNodeIds.add(edge.source);
      }
      neighborNodeIds.add(selectedNodeId);
    }

    const combinedTypeCounts = combined.reduce<Record<string, number>>((counts, node) => {
      const type = node.type ?? "unknown";
      counts[type] = (counts[type] ?? 0) + 1;
      return counts;
    }, {});
    reportDevDiagnostic("topology.layer-detail.react-flow-nodes", {
      stage1NodeCount: topo.nodes.length,
      expandedChildNodeCount: expandedChildNodes.length,
      combinedNodeCount: combined.length,
      combinedNodeTypeCounts: combinedTypeCounts,
      combinedNodeIds: combined.map((node) => node.id),
    });
    return combined.map((node) => {
      // Portal nodes have no overlay state.
      if (node.type === "portal") return node;

      // Container nodes: apply container-specific visual flags.
      if (node.type === "container") {
        const cid = String(node.id);
        const data = node.data as ContainerNodeData;
        const isExpanded = expandedContainers.has(cid);
        const rawHits = searchHitsByContainer.get(cid) ?? 0;
        const hasSearchHits = rawHits > 0;
        const searchHitCount = hasSearchHits ? rawHits : undefined;
        const isDiffAffected = diffContainers.has(cid);
        const isFocusedViaChild =
          focusContainerIds.has(cid) || selectionContainerIds.has(cid);

        // Skip creating a new object if nothing changed.
        if (
          data.isExpanded === isExpanded &&
          data.hasSearchHits === hasSearchHits &&
          data.searchHitCount === searchHitCount &&
          data.isDiffAffected === isDiffAffected &&
          data.isFocusedViaChild === isFocusedViaChild
        ) {
          return node;
        }

        return {
          ...node,
          data: {
            ...data,
            isExpanded,
            hasSearchHits,
            searchHitCount,
            isDiffAffected,
            isFocusedViaChild,
          },
        };
      }

      const searchScore = searchMap.get(node.id);
      const isHighlighted = searchScore !== undefined;
      const isSelected = selectedNodeId === node.id;
      const isTourHighlighted = tourSet.has(node.id);
      const hasSelection = !!selectedNodeId;
      const isNeighbor = hasSelection && neighborNodeIds.has(node.id) && !isSelected;
      const isSelectionFaded = hasSelection && !neighborNodeIds.has(node.id);

      const data = node.data as CustomFlowNode["data"];

      // Skip creating a new object if nothing visual changed
      const selectedZIndex = isSelected ? 1000 : 0;

      if (
        data.isHighlighted === isHighlighted &&
        data.searchScore === searchScore &&
        data.isSelected === isSelected &&
        data.isTourHighlighted === isTourHighlighted &&
        data.isNeighbor === isNeighbor &&
        data.isSelectionFaded === isSelectionFaded &&
        node.zIndex === selectedZIndex
      ) {
        return node;
      }

      return {
        ...node,
        zIndex: selectedZIndex,
        data: { ...data, isHighlighted, searchScore, isSelected, isTourHighlighted, isNeighbor, isSelectionFaded },
      };
    });
  }, [
    topo.nodes,
    expandedChildNodes,
    topo.filteredEdges,
    selectedNodeId,
    searchResults,
    tourHighlightedNodeIds,
    expandedContainers,
    searchHitsByContainer,
    diffContainers,
    focusContainerIds,
    selectionContainerIds,
  ]);

  // Replace aggregated edges incident to an expanded container with the
  // underlying file→file edges from filteredEdges. Aggregated edges where
  // neither endpoint is expanded pass through unchanged. Also surface
  // intra-container edges for each expanded container — these are stored
  // separately on topo.intraContainer (Stage 1 doesn't render them since
  // the children aren't visible there).
  //
  // Important: when only one side of an aggregated edge is expanded, the
  // collapsed side MUST keep its container-atom id as the endpoint —
  // otherwise React Flow would receive edges referencing file ids that
  // aren't rendered (the collapsed container's children don't exist as
  // nodes), and the edges would silently disappear. Multiple file→file
  // edges that collapse to the same (collapsed-atom → expanded-file)
  // pair are deduped.
  const expandedEdges = useMemo<Edge[]>(() => {
    if (expandedContainers.size === 0) return topo.edges;

    const out: Edge[] = [];
    const seen = new Set<string>();
    for (const e of topo.edges) {
      const srcAtom = String(e.source);
      const tgtAtom = String(e.target);
      const srcExpanded = expandedContainers.has(srcAtom);
      const tgtExpanded = expandedContainers.has(tgtAtom);
      if (!srcExpanded && !tgtExpanded) {
        out.push(e);
        continue;
      }
      const matching = topo.filteredEdges.filter((fe) => {
        const fsc = topo.nodeToContainer.get(fe.source);
        const ftc = topo.nodeToContainer.get(fe.target);
        return fsc === srcAtom && ftc === tgtAtom;
      });
      for (const m of matching) {
        const realSrc = srcExpanded ? m.source : srcAtom;
        const realTgt = tgtExpanded ? m.target : tgtAtom;
        const key = graphEdgeIdentityKey({ ...m, source: realSrc, target: realTgt });
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          id: `inflated-${key}`,
          source: realSrc,
          target: realTgt,
          label: m.type,
          style: { stroke: "var(--color-edge)", strokeWidth: 1.5 },
          labelStyle: { fill: "var(--color-text-secondary)", fontSize: 10 },
        });
      }
    }
    // Render original graph edges whenever both endpoints are currently
    // visible. Do not rely only on intraContainer classification: in FN
    // detail, projected symbols can be assigned to different atoms while
    // their actual relationship is still valid and must remain visible.
    const renderedNodeIds = new Set([
      ...topo.nodes.map((node) => node.id),
      ...expandedChildNodes.map((node) => node.id),
    ]);
    for (const e of topo.filteredEdges) {
      if (!renderedNodeIds.has(e.source) || !renderedNodeIds.has(e.target)) continue;
      const key = graphEdgeIdentityKey(e);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: `visible|${key}`,
        source: e.source,
        target: e.target,
        label: e.type,
        style: { stroke: "var(--color-edge)", strokeWidth: 1.5 },
        labelStyle: { fill: "var(--color-text-secondary)", fontSize: 10 },
      });
    }
    const visibleFilteredEdges = topo.filteredEdges.filter(
      (edge) => renderedNodeIds.has(edge.source) && renderedNodeIds.has(edge.target),
    );
    reportDevDiagnostic("topology.layer-detail.expanded-edges", {
      activeLayerId: useDashboardStore.getState().activeLayerId,
      stage1EdgeCount: topo.edges.length,
      filteredEdgeCount: topo.filteredEdges.length,
      visibleFilteredEdgeCount: visibleFilteredEdges.length,
      expandedEdgeCount: out.length,
      renderedNodeCount: renderedNodeIds.size,
      renderedNodeIds: [...renderedNodeIds],
      filteredEdges: topo.filteredEdges.slice(0, 40).map((edge) => ({
        source: edge.source,
        target: edge.target,
        type: edge.type,
        sourceContainer: topo.nodeToContainer.get(edge.source) ?? null,
        targetContainer: topo.nodeToContainer.get(edge.target) ?? null,
        bothEndpointsVisible: renderedNodeIds.has(edge.source) && renderedNodeIds.has(edge.target),
      })),
      expandedEdges: out.slice(0, 40).map((edge) => ({
        source: String(edge.source),
        target: String(edge.target),
        id: edge.id,
      })),
    });
    return out;
  }, [
    topo.edges,
    topo.filteredEdges,
    topo.intraContainer,
    topo.nodeToContainer,
    expandedContainers,
    topo.nodes,
    expandedChildNodes,
  ]);

  const edges = useMemo(() => {
    // Compose: Stage 1 / inflated edges, plus portal edges (Stage 1 sources
    // them off container atoms — re-sourcing on expand is deferred).
    const base = [...expandedEdges, ...topo.portalEdges];
    // Apply the same connection-line treatment used by the other graph views.
    // Existing edge attributes (including dashed portal/diff patterns) are preserved.
    const result = applyConnectionLineStyles(base, selectedNodeId, true);
    reportDevDiagnostic("topology.layer-detail.composed-edges", {
      expandedEdgeCount: expandedEdges.length,
      portalEdgeCount: topo.portalEdges.length,
      composedEdgeCount: result.length,
      selectedNodeId,
      edges: result.slice(0, 40).map((edge) => ({
        id: edge.id,
        source: String(edge.source),
        target: String(edge.target),
        type: edge.label ?? null,
      })),
    });
    return result;
  }, [expandedEdges, topo.portalEdges, selectedNodeId]);

  // Expose container topology so the parent component can initialize and
  // preserve the expansion state without re-deriving containers.
  const containerIds = useMemo(
    () => topo.containers.map((c) => c.id),
    [topo.containers],
  );
  const stage2Pending = useMemo(
    () => hasPendingStage2Layouts(containerIds, expandedContainers, containerLayoutCache),
    [containerIds, expandedContainers, containerLayoutCache],
  );
  return {
    nodes,
    edges,
    nodeToContainer: topo.nodeToContainer,
    containerIds,
    layoutStatus: topo.layoutStatus,
    stage2Pending,
  };
}

// ── Main inner component (must be inside ReactFlowProvider) ────────────

function GraphViewInner() {
  const graph = useDashboardStore((s) => s.graph);
  const selectedNodeId = useDashboardStore((s) => s.selectedNodeId);
  const navigationLevel = useDashboardStore((s) => s.navigationLevel);
  const activeLayerId = useDashboardStore((s) => s.activeLayerId);
  const detailLevel = useDashboardStore((s) => s.detailLevel);
  const showFunctionsInClassView = useDashboardStore((s) => s.showFunctionsInClassView);
  const layerIds = useDashboardStore((s) => s.filters.layerIds);
  const nodeTypeFilters = useDashboardStore((s) => s.nodeTypeFilters);
  const filters = useDashboardStore((s) => s.filters);
  const layerFilterKey = [...layerIds].sort().join("\n");
  const nodeTypeFilterKey = createNodeTypeFilterKey(nodeTypeFilters);
  const graphFilterKey = JSON.stringify({
    nodeTypes: [...filters.nodeTypes].sort(),
    complexities: [...filters.complexities].sort(),
    architectureCategories: [...filters.architectureCategories].sort(),
    testContexts: [...filters.testContexts].sort(),
  });
  const selectNode = useDashboardStore((s) => s.selectNode);
  const drillIntoLayer = useDashboardStore((s) => s.drillIntoLayer);
  const focusNodeId = useDashboardStore((s) => s.focusNodeId);
  const setFocusNode = useDashboardStore((s) => s.setFocusNode);
  const setReactFlowInstance = useDashboardStore((s) => s.setReactFlowInstance);
  const tourHighlightedNodeIds = useDashboardStore((s) => s.tourHighlightedNodeIds);
  const expandContainer = useDashboardStore((s) => s.expandContainer);
  const collapseContainer = useDashboardStore((s) => s.collapseContainer);
  const pendingFocusContainer = useDashboardStore((s) => s.pendingFocusContainer);
  const setPendingFocusContainer = useDashboardStore((s) => s.setPendingFocusContainer);
  const tourFitPending = useDashboardStore((s) => s.tourFitPending);

  const overviewGraph = useOverviewGraph();
  const projectSymbolGraph = useProjectSymbolGraph();
  const projectSymbolViewActive = useDashboardStore((s) => s.projectSymbolViewActive);
  const detailGraph = useLayerDetailGraph();

  const {
    nodes: initialNodes,
    edges: initialEdges,
    nodeToContainer,
    containerIds,
    layoutStatus,
    stage2Pending,
  } = navigationLevel === "overview"
    ? projectSymbolViewActive
      ? { ...projectSymbolGraph, nodeToContainer: undefined, containerIds: undefined, stage2Pending: false }
      : { ...overviewGraph, nodeToContainer: undefined, containerIds: undefined, stage2Pending: false }
    : detailGraph;

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const nodesInitialized = useNodesInitialized();
  const { fitView, getViewport, getNodesBounds, getInternalNode, setCenter } = useReactFlow();

  useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes, setNodes]);

  useEffect(() => {
    setEdges(initialEdges);
  }, [initialEdges, setEdges]);

  useEffect(() => {
    if (navigationLevel !== "layer-detail") return;
    const visibleNodeIds = new Set(nodes.map((node) => node.id));
    const edgesWithMissingEndpoints = edges.filter(
      (edge) => !visibleNodeIds.has(String(edge.source)) || !visibleNodeIds.has(String(edge.target)),
    );
    reportDevDiagnostic("topology.layer-detail.react-flow-edges", {
      navigationLevel,
      activeLayerId,
      detailLevel,
      showFunctionsInClassView,
      nodeCount: nodes.length,
      edgeCount: edges.length,
      edgeIds: edges.map((edge) => edge.id),
      edges: edges.slice(0, 40).map((edge) => ({
        id: edge.id,
        source: String(edge.source),
        target: String(edge.target),
        type: edge.label ?? null,
      })),
      edgesWithMissingEndpoints: edgesWithMissingEndpoints.map((edge) => ({
        id: edge.id,
        source: String(edge.source),
        target: String(edge.target),
        sourceExists: visibleNodeIds.has(String(edge.source)),
        targetExists: visibleNodeIds.has(String(edge.target)),
      })),
    });
  }, [navigationLevel, activeLayerId, detailLevel, showFunctionsInClassView, nodes, edges]);

  // Expand every container when a layer-detail topology is first available.
  // useLayoutEffect applies the state before paint, avoiding an initial frame
  // in which the user would see empty, collapsed containers. The dependency on
  // containerIds means manual collapses remain untouched until the topology
  // itself changes (for example, when entering another layer or filtering).
  useLayoutEffect(() => {
    if (navigationLevel !== "layer-detail" || !containerIds?.length) return;
    for (const containerId of containerIds) expandContainer(containerId);
  }, [navigationLevel, containerIds, expandContainer]);

  // Fit only after the current layout has been committed to React Flow and
  // every node has measured dimensions. A single animation frame is not
  // sufficient: on slower devices the first fit can run before measurement,
  // leaving the graph blank or off-screen until the user changes the zoom.
  const pendingFitRef = useRef(false);
  const viewportFitRun = useRef(createViewportFitRunController()).current;

  const [selectionFitRequest, setSelectionFitRequest] = useState(0);
  const previousSelectionViewportState = useRef({
    selectedNodeId,
    navigationLevel,
    activeLayerId,
    detailLevel,
    showFunctionsInClassView,
    projectSymbolViewActive,
    layerFilterKey,
    nodeTypeFilterKey,
    graphFilterKey,
  });

  useEffect(() => {
    const current = {
      selectedNodeId,
      navigationLevel,
      activeLayerId,
      detailLevel,
      showFunctionsInClassView,
      projectSymbolViewActive,
      layerFilterKey,
      nodeTypeFilterKey,
      graphFilterKey,
    };
    const previous = previousSelectionViewportState.current;
    previousSelectionViewportState.current = current;

    if (!shouldRefitAfterSelectionCleared(previous, current)) return;

    // Reuse the global fit controller after the selected-node focus is cleared.
    // Its existing effect waits for Stage 1/2 and stable React Flow measurements.
    viewportFitRun.request();
    pendingFitRef.current = true;
    setSelectionFitRequest((request) => request + 1);
    reportDevDiagnostic("viewport.fit-requested", {
      reason: "selection-cleared",
      navigationLevel,
      activeLayerId,
      detailLevel,
      showFunctionsInClassView,
      layerFilterKey,
      nodeTypeFilterKey,
    });
  }, [
    selectedNodeId,
    navigationLevel,
    activeLayerId,
    detailLevel,
    showFunctionsInClassView,
    projectSymbolViewActive,
    layerFilterKey,
    nodeTypeFilterKey,
    graphFilterKey,
    viewportFitRun,
  ]);



  useEffect(() => {
    reportDevDiagnostic("viewport.filter-state", {
      nodeTypeFilters,
      nodeTypeFilterKey,
      navigationLevel,
      activeLayerId,
    });
  }, [nodeTypeFilterKey, navigationLevel, activeLayerId]);

  useEffect(() => {
    viewportFitRun.request();
    pendingFitRef.current = true;
    reportDevDiagnostic("viewport.fit-requested", {
      navigationLevel,
      activeLayerId,
      detailLevel,
      showFunctionsInClassView,
      layerFilterKey,
      nodeTypeFilterKey,
    });
  }, [navigationLevel, activeLayerId, projectSymbolViewActive, detailLevel, showFunctionsInClassView, layerFilterKey, nodeTypeFilterKey, graphFilterKey]);

  // This is the actual React Flow node set in overview. Detail topology has
  // its own diagnostic and must not be mistaken for the overview node count.
  useEffect(() => {
    if (navigationLevel !== "overview") return;
    const nodeTypeCounts = nodes.reduce<Record<string, number>>((counts, node) => {
      const type = node.type ?? "unknown";
      counts[type] = (counts[type] ?? 0) + 1;
      return counts;
    }, {});
    reportDevDiagnostic("topology.overview.react-flow-nodes", {
      nodeCount: nodes.length,
      nodeTypeCounts,
      nodeIds: nodes.map((node) => node.id),
    });
  }, [navigationLevel, nodes]);

  useEffect(() => {
    if (!pendingFitRef.current) return;
    const generation = viewportFitRun.current();

    // TourFitView owns the viewport while a tour highlight is active.
    // Do not race its targeted fit with a whole-graph fit.
    if (tourHighlightedNodeIds.length > 0) {
      reportDevDiagnostic("viewport.fit-skipped", {
        reason: "tour-highlight-active",
        highlightedNodeCount: tourHighlightedNodeIds.length,
      });
      pendingFitRef.current = false;
      return;
    }

    const blockers: string[] = [];
    if (nodes.length === 0) blockers.push("no-nodes");
    if (!nodesInitialized) blockers.push("nodes-not-initialized");
    if (layoutStatus !== "ready") blockers.push("layout-not-ready");
    if (stage2Pending) blockers.push("stage2-pending");

    if (blockers.length > 0) {
      reportDevDiagnostic("viewport.fit-waiting", {
        blockers,
        nodeCount: nodes.length,
        initialNodeCount: initialNodes.length,
        nodesInitialized,
        layoutStatus,
        stage2Pending,
        navigationLevel,
        activeLayerId,
        nodeTypeFilterKey,
      });
      return;
    }

    // Ignore the previous layer's nodes while the new layout is being
    // committed through useNodesState.
    const layoutCommitted =
      nodes.length === initialNodes.length &&
      nodes.every((node, index) =>
        node.id === initialNodes[index]?.id &&
        node.position.x === initialNodes[index]?.position.x &&
        node.position.y === initialNodes[index]?.position.y
      );
    if (!layoutCommitted) {
      reportDevDiagnostic("viewport.fit-waiting", {
        blockers: ["layout-not-committed"],
        nodeCount: nodes.length,
        initialNodeCount: initialNodes.length,
        navigationLevel,
        activeLayerId,
        nodeTypeFilterKey,
      });
      return;
    }

    reportDevDiagnostic("viewport.fit-scheduled", {
      nodeCount: nodes.length,
      navigationLevel,
      activeLayerId,
      nodeTypeFilterKey,
    });
    const MAX_MEASUREMENT_FRAMES = 240;
    let frame = 0;
    let stableFrames = 0;
    let previousMeasurements: { id: string; width: number; height: number; x: number; y: number }[] | null = null;
    let previousContainerMeasurement: { width: number; height: number; left: number; top: number } | null = null;
    let stableContainerFrames = 0;
    let raf = 0;

    const waitForStableMeasurements = () => {
      if (!viewportFitRun.isCurrent(generation)) return;
      const measurements = nodes.map((node) => {
        const internal = getInternalNode(node.id);
        const width = internal?.measured?.width ?? 0;
        const height = internal?.measured?.height ?? 0;
        const absolute = internal?.internals?.positionAbsolute;
        if (!internal || width <= 0 || height <= 0 || !absolute) return null;
        return { id: node.id, width, height, x: absolute.x, y: absolute.y };
      });
      const complete = measurements.every((measurement) => measurement !== null);
      const currentMeasurements = complete
        ? measurements as { id: string; width: number; height: number; x: number; y: number }[]
        : null;

      if (areNodeMeasurementsStable(previousMeasurements, currentMeasurements)) {
        stableFrames += 1;
      } else {
        stableFrames = 0;
      }
      previousMeasurements = currentMeasurements;

      // A responsive layout can resize the React Flow canvas after its nodes
      // have already settled. Wait for the canvas geometry too, otherwise
      // fitView may calculate its zoom against a transient viewport size.
      const containerRect = document.querySelector(".react-flow")?.getBoundingClientRect();
      const currentContainerMeasurement = containerRect && containerRect.width > 0 && containerRect.height > 0
        ? {
            width: Math.round(containerRect.width * 100) / 100,
            height: Math.round(containerRect.height * 100) / 100,
            left: Math.round(containerRect.left * 100) / 100,
            top: Math.round(containerRect.top * 100) / 100,
          }
        : null;
      if (areViewportMeasurementsStable(previousContainerMeasurement, currentContainerMeasurement)) {
        stableContainerFrames += 1;
      } else {
        stableContainerFrames = 0;
      }
      previousContainerMeasurement = currentContainerMeasurement;

      if (stableFrames >= 2 && stableContainerFrames >= 2 && currentMeasurements) {
        const fitNodes = nodes.map((node) => ({ id: node.id }));
        // Let React Flow fit the complete node bounds within its configured
        // viewport limits. An arbitrary minZoom clips extensive graphs.
        const fitOptions = {
          nodes: fitNodes,
          duration: 400,
          padding: 0.1429,
        };
        const container = document.querySelector('.react-flow')?.getBoundingClientRect();
        const boundsBefore = getNodesBounds(nodes);
        const viewportBefore = getViewport();
        const nodeGeometry = nodes.map((node) => {
          const internal = getInternalNode(node.id);
          return {
            id: node.id,
            type: node.type ?? null,
            parentId: node.parentId ?? null,
            position: node.position,
            dimensions: { width: node.width ?? null, height: node.height ?? null },
            measured: node.measured ?? null,
            style: { width: node.style?.width ?? null, height: node.style?.height ?? null },
            internal: internal ? {
              positionAbsolute: internal.internals?.positionAbsolute ?? null,
              width: internal.width ?? null,
              height: internal.height ?? null,
              measured: internal.measured ?? null,
            } : null,
            bounds: getNodesBounds([node]),
          };
        });

        reportDevDiagnostic('viewport.fit-geometry.before', {
          generation, nodeCount: nodes.length, navigationLevel, activeLayerId, nodeTypeFilterKey,
          viewport: viewportBefore, bounds: boundsBefore, nodes: nodeGeometry,
          container: container ? { width: container.width, height: container.height, left: container.left, top: container.top } : null,
          fitOptions: {
            padding: fitOptions.padding,
            duration: fitOptions.duration,
          },
          measurementStableFrames: stableFrames,
          stableContainerFrames,
        });

        if (!viewportFitRun.consume(generation)) return;
        // Consume before the animation so measurement-driven rerenders cannot
        // schedule a duplicate fit for the same filter/navigation request.
        pendingFitRef.current = false;
        void fitView(fitOptions).then((fitted) => {
          if (!viewportFitRun.isCurrent(generation)) return;
          reportDevDiagnostic('viewport.fit-geometry.after', {
            generation, fitted, nodeCount: nodes.length, navigationLevel, activeLayerId, nodeTypeFilterKey,
            viewportBefore, viewportAfter: getViewport(), boundsAfter: getNodesBounds(nodes),
            nodes: nodes.map((node) => {
              const internal = getInternalNode(node.id);
              return {
                id: node.id, type: node.type ?? null, parentId: node.parentId ?? null,
                position: node.position,
                dimensions: { width: node.width ?? null, height: node.height ?? null },
                measured: node.measured ?? null,
                style: { width: node.style?.width ?? null, height: node.style?.height ?? null },
                internal: internal ? {
                  positionAbsolute: internal.internals?.positionAbsolute ?? null,
                  width: internal.width ?? null, height: internal.height ?? null, measured: internal.measured ?? null,
                } : null,
                bounds: getNodesBounds([node]),
              };
            }),
            container: container ? { width: container.width, height: container.height, left: container.left, top: container.top } : null,
          });
        });
        return;
      }

      if (++frame >= MAX_MEASUREMENT_FRAMES) {
        if (!viewportFitRun.isCurrent(generation)) return;
        reportDevDiagnostic('viewport.fit-measurement-timeout', {
          generation, nodeCount: nodes.length, navigationLevel, activeLayerId, nodeTypeFilterKey,
          measuredNodeCount: measurements.filter(Boolean).length,
        });
        pendingFitRef.current = false;
        return;
      }
      raf = requestAnimationFrame(waitForStableMeasurements);
    };

    raf = requestAnimationFrame(waitForStableMeasurements);
    return () => cancelAnimationFrame(raf);
  }, [
    nodes,
    initialNodes,
    nodesInitialized,
    layoutStatus,
    stage2Pending,
    selectionFitRequest,
    detailLevel,
    showFunctionsInClassView,
    tourHighlightedNodeIds,
    fitView,
    navigationLevel,
    activeLayerId,
    projectSymbolViewActive,
    nodeTypeFilterKey,
    getInternalNode,
    getNodesBounds,
    getViewport,
  ]);

  // Lock viewport onto a container the user just manually expanded so it
  // appears to expand in place rather than getting yanked off-screen by
  // the surrounding ELK reflow. Re-runs as nodes update (Stage 2 may
  // shift positions a few times) and clears itself after a short window
  // so subsequent layout shifts stop hijacking the viewport.
  useEffect(() => {
    if (!pendingFocusContainer) return;
    const node = nodes.find((n) => n.id === pendingFocusContainer);
    if (!node) return;
    const w =
      (node.width as number | undefined) ??
      ((node.style?.width as number | undefined) ?? 0);
    const h =
      (node.height as number | undefined) ??
      ((node.style?.height as number | undefined) ?? 0);
    const cx = node.position.x + w / 2;
    const cy = node.position.y + h / 2;
    const { zoom } = getViewport();
    setCenter(cx, cy, { zoom, duration: 0 });
  }, [pendingFocusContainer, nodes, getViewport, setCenter]);

  useEffect(() => {
    if (!pendingFocusContainer) return;
    const t = window.setTimeout(() => setPendingFocusContainer(null), 1200);
    return () => window.clearTimeout(t);
  }, [pendingFocusContainer, setPendingFocusContainer]);

  // ── Contextual expansion triggers ──────────────────────────────────────
  // Focus and tour may reveal a container that contains a requested node.

  // Focus: when focusNodeId resolves to a node inside a container, expand it.
  // Reading expandContainer is stable (Zustand setter); intentionally omitting
  // expandedContainers from deps so focus changes are the only trigger.
  useEffect(() => {
    if (!focusNodeId || !nodeToContainer) return;
    const cid = nodeToContainer.get(focusNodeId);
    // Self-maps mean ungrouped nodes have cid === focusNodeId — skip those.
    if (cid && cid !== focusNodeId) expandContainer(cid);
  }, [focusNodeId, nodeToContainer, expandContainer]);

  // Tour: expand containers needed for the current step, and release any
  // containers we expanded for the previous step that aren't needed now.
  // Containers the user expanded manually aren't tracked here, so they're
  // never auto-collapsed. stopTour resets tourHighlightedNodeIds to [],
  // which falls through to the "release all" branch.
  const tourBorrowedContainersRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!nodeToContainer) return;

    const needed = new Set<string>();
    for (const nid of tourHighlightedNodeIds) {
      const cid = nodeToContainer.get(nid);
      if (cid && cid !== nid) needed.add(cid);
    }

    const stillBorrowed = new Set<string>();
    for (const cid of tourBorrowedContainersRef.current) {
      if (needed.has(cid)) {
        stillBorrowed.add(cid);
      } else {
        collapseContainer(cid);
      }
    }

    const expandedNow = useDashboardStore.getState().expandedContainers;
    for (const cid of needed) {
      if (!expandedNow.has(cid)) {
        expandContainer(cid);
        stillBorrowed.add(cid);
      }
    }

    tourBorrowedContainersRef.current = stillBorrowed;
  }, [tourHighlightedNodeIds, nodeToContainer, expandContainer, collapseContainer]);

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: { id: string }) => {
      if (navigationLevel === "overview") {
        if (projectSymbolViewActive) {
          selectNode(node.id);
        } else {
          drillIntoLayer(node.id);
          // Keep the clicked layer selected so INFO can inspect it immediately.
          selectNode(node.id);
        }
      } else if (node.id.startsWith("portal:")) {
        const targetLayerId = node.id.replace("portal:", "");
        drillIntoLayer(targetLayerId);
      } else {
        selectNode(node.id);
      }
    },
    [navigationLevel, projectSymbolViewActive, drillIntoLayer, selectNode],
  );

  const onPaneClick = useCallback(() => {
    selectNode(null);
  }, [selectNode]);

  if (!graph) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-root rounded-lg">
        <p className="text-text-muted text-sm">No knowledge graph loaded</p>
      </div>
    );
  }

  return (
    <div className="h-full w-full relative">
      <Breadcrumb />
      {focusNodeId && navigationLevel === "layer-detail" && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-10">
          <button
            onClick={() => setFocusNode(null)}
            className="px-4 py-2 rounded-full bg-elevated border border-gold/30 text-gold text-xs font-semibold tracking-wider uppercase hover:bg-gold/10 transition-colors flex items-center gap-2 shadow-lg"
          >
            <span>Showing neighborhood</span>
            <span className="text-text-muted">&times;</span>
          </button>
        </div>
      )}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        onPaneClick={onPaneClick}
        onInit={setReactFlowInstance}
        nodeTypes={nodeTypes}
        nodesDraggable={false}
        nodesConnectable={false}
        edgesFocusable={false}
        edgesReconnectable={false}
        elementsSelectable={false}
        minZoom={0.01}
        maxZoom={2}
      >
        <Background variant={BackgroundVariant.Dots} color="var(--color-edge-dot)" gap={20} size={1} />
        <Controls />
        <MiniMap
          nodeColor="var(--color-elevated)"
          maskColor="var(--glass-bg)"
          className="!bg-surface !border !border-border-subtle"
        />
        <TourFitView />
        <SelectedNodeFitView />
        <LayerDetailDomDiagnostics />
      </ReactFlow>
      {layoutStatus === "ready" && nodes.length === 0 && !tourFitPending && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <p className="rounded-lg border border-border-subtle bg-surface/90 px-4 py-2 text-sm text-text-muted">
            No nodes match the active filters.
          </p>
        </div>
      )}
      {(layoutStatus === "computing" || tourFitPending) && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "var(--glass-bg-heavy)",
            pointerEvents: "none",
            zIndex: 10,
          }}
        >
          <span style={{ color: "var(--color-accent)", fontSize: 14 }}>
            {tourFitPending ? "Locating tour highlight…" : "Computing layout…"}
          </span>
        </div>
      )}
    </div>
  );
}

export default function GraphView() {
  return (
    <ReactFlowProvider>
      <GraphViewInner />
    </ReactFlowProvider>
  );
}