import { useDashboardStore } from "../store";
import { useI18n } from "../contexts/I18nContext";

export default function Breadcrumb() {
  const navigationLevel = useDashboardStore((s) => s.navigationLevel);
  const activeLayerId = useDashboardStore((s) => s.activeLayerId);
  const graph = useDashboardStore((s) => s.graph);
  const layerIds = useDashboardStore((s) => s.filters.layerIds);
  const navigateToOverview = useDashboardStore((s) => s.navigateToOverview);
  const navigateToLayerOverview = useDashboardStore((s) => s.navigateToLayerOverview);
  const { t } = useI18n();

  const activeLayer = graph?.layers.find((l) => l.id === activeLayerId);
  const overviewLayerId =
    navigationLevel === "overview" && layerIds.size === 1
      ? [...layerIds][0]
      : null;
  const overviewLayer = overviewLayerId
    ? graph?.layers.find((l) => l.id === overviewLayerId)
    : undefined;

  return (
    <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
      {navigationLevel === "overview" && !overviewLayer && (
        <div className="px-4 py-2 rounded-full bg-elevated border border-border-subtle text-xs font-semibold tracking-wider uppercase text-text-secondary shadow-lg">
          {t.breadcrumb.projectOverview}
        </div>
      )}

      {navigationLevel === "overview" && overviewLayer && (
        <div className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-elevated border border-gold/30 text-xs font-semibold tracking-wider uppercase shadow-lg">
          <button
            type="button"
            onClick={navigateToOverview}
            className="text-gold hover:text-gold-bright transition-colors"
          >
            {t.breadcrumb.project}
          </button>
          <span className="text-text-muted">›</span>
          <span className="text-text-primary">{overviewLayer.name}</span>
        </div>
      )}

      {navigationLevel === "layer-detail" && (
        <div className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-elevated border border-gold/30 text-xs font-semibold tracking-wider uppercase shadow-lg">
          <button
            onClick={navigateToOverview}
            className="text-gold hover:text-gold-bright transition-colors"
          >
            {t.breadcrumb.project}
          </button>
          <span className="text-text-muted">›</span>
          <button
            type="button"
            onClick={() => {
              if (activeLayerId) navigateToLayerOverview(activeLayerId);
            }}
            disabled={!activeLayerId}
            aria-label={activeLayer?.name ?? t.layer.defaultName}
            className="text-text-primary hover:text-gold-bright transition-colors disabled:cursor-default"
          >
            {activeLayer?.name ?? t.layer.defaultName}
          </button>
          <span className="text-text-muted ml-1 text-[10px] normal-case tracking-normal">
            ({t.breadcrumb.escBack})
          </span>
        </div>
      )}
    </div>
  );
}
