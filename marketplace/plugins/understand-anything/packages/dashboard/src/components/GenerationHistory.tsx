import { useEffect, useState } from "react";
import { useI18n } from "../contexts/I18nContext";

interface GenerationManifest {
  generationId: string;
  repository: string;
  requestedRef: string;
  commitSha: string;
  completedAt: string;
  analyzerVersion: string;
  analyzerCommitSha?: string;
  schemaVersion: string;
  trigger: string;
  mode: string;
  nodeCount: number;
  edgeCount: number;
}

interface GenerationHistoryResponse {
  latest: { generationId: string } | null;
  generations: GenerationManifest[];
}

interface GenerationDiff {
  nodes: { added: string[]; removed: string[]; changed: string[] };
  edges: { added: string[]; removed: string[]; changed: string[] };
}

export default function GenerationHistory({ accessToken }: { accessToken: string }) {
  const { t, localeKey } = useI18n();
  const labels = t.generationHistory;
  const [history, setHistory] = useState<GenerationHistoryResponse | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [diff, setDiff] = useState<GenerationDiff | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (import.meta.env.VITE_DEMO_MODE === "true") return;
    const controller = new AbortController();
    const query = `?token=${encodeURIComponent(accessToken)}`;
    fetch(`/graph-history.json${query}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<GenerationHistoryResponse>;
      })
      .then((result) => {
        if (controller.signal.aborted) return;
        setHistory(result);
        const latest = result.latest?.generationId ?? result.generations[0]?.generationId ?? "";
        const previous = result.generations.find((item) => item.generationId !== latest)?.generationId ?? "";
        setTo(latest);
        setFrom(previous);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason));
      });
    return () => controller.abort();
  }, [accessToken]);

  useEffect(() => {
    if (!from || !to || from === to) {
      setDiff(null);
      setError(null);
      return;
    }
    const controller = new AbortController();
    setError(null);
    const query = new URLSearchParams({ token: accessToken, from, to });
    fetch(`/graph-diff.json?${query.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<GenerationDiff>;
      })
      .then((result) => {
        if (!controller.signal.aborted) setDiff(result);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : String(reason));
        setDiff(null);
      });
    return () => controller.abort();
  }, [accessToken, from, to]);

  if (import.meta.env.VITE_DEMO_MODE === "true" || (!history && !error)) return null;
  if (error) return null;
  if (!history || history.generations.length === 0) return null;

  const label = (item: GenerationManifest) =>
    `${new Date(item.completedAt).toLocaleString(localeKey)} · ${item.commitSha.slice(0, 7)}`;

  return (
    <section className="mt-5 border-t border-border-subtle pt-4">
      <h3 className="text-[11px] font-semibold text-accent uppercase tracking-wider mb-3">
        {labels.title}
      </h3>
      <div className="space-y-2 text-xs">
        {history.generations.slice(0, 5).map((item) => (
          <div key={item.generationId} className="flex items-center justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <div className="text-text-primary truncate">{item.repository}@{item.requestedRef}</div>
              <div className="text-text-secondary truncate">
                {label(item)} · {item.nodeCount} {labels.nodes} · {item.edgeCount} {labels.edges}
              </div>
              <div className="text-text-muted truncate">
                {labels.analyzer} {item.analyzerVersion} ({item.analyzerCommitSha?.slice(0, 7) ?? labels.legacy}) · {labels.schema} {item.schemaVersion} · {item.trigger}/{item.mode}
              </div>
            </div>
            <span className="text-text-muted font-mono shrink-0">
              {item.generationId === history.latest?.generationId ? labels.latest : ""}
            </span>
          </div>
        ))}
      </div>

      {history.generations.length > 1 && (
        <div className="mt-4 space-y-2">
          <label className="block text-[10px] text-text-muted uppercase tracking-wider">
            {labels.compare}
          </label>
          <select
            aria-label={labels.from}
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="w-full bg-elevated border border-border-subtle rounded-md px-2 py-1.5 text-xs text-text-primary"
          >
            {history.generations.map((item) => (
              <option key={item.generationId} value={item.generationId}>{label(item)}</option>
            ))}
          </select>
          <select
            aria-label={labels.to}
            value={to}
            onChange={(event) => setTo(event.target.value)}
            className="w-full bg-elevated border border-border-subtle rounded-md px-2 py-1.5 text-xs text-text-primary"
          >
            {history.generations.map((item) => (
              <option key={item.generationId} value={item.generationId}>{label(item)}</option>
            ))}
          </select>
          {diff && (
            <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
              <div className="bg-elevated rounded-md p-2">
                <div className="text-text-secondary mb-1">{labels.nodes}</div>
                <div className="font-mono text-text-primary">
                  +{diff.nodes.added.length} / -{diff.nodes.removed.length} / ~{diff.nodes.changed.length}
                </div>
              </div>
              <div className="bg-elevated rounded-md p-2">
                <div className="text-text-secondary mb-1">{labels.edges}</div>
                <div className="font-mono text-text-primary">
                  +{diff.edges.added.length} / -{diff.edges.removed.length} / ~{diff.edges.changed.length}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
