import { AlertTriangle, Fingerprint, GitBranch, Sparkles } from 'lucide-react';
import type { Translations } from '../lib/i18n';
import type { LogEntry, ThreatCategory } from '../types/siem';

interface AlertsPanelProps {
  t: Translations;
  logs: LogEntry[];
  selectedLogId: string | null;
  onSelectLog: (log: LogEntry) => void;
  activeTraceId: string | null;
  onSelectTrace: (traceId: string) => void;
}

function categoryBadgeStyle(category: ThreatCategory): {
  pill: string;
  diamond: string;
} {
  switch (category) {
    case 'sqli':
      return {
        pill: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
        diamond: 'bg-rose-500',
      };
    case 'brute_force':
      return {
        pill: 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300',
        diamond: 'bg-amber-500',
      };
    case 'error_spike':
      return {
        pill: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
        diamond: 'bg-indigo-500',
      };
    case 'novel_anomaly':
      return {
        pill: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        diamond: 'bg-emerald-500',
      };
    default:
      return {
        pill: 'border-zinc-300 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300',
        diamond: 'bg-zinc-500',
      };
  }
}

function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--:--';
  return date.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function AlertsPanel({
  t,
  logs,
  selectedLogId,
  onSelectLog,
  activeTraceId,
  onSelectTrace,
}: AlertsPanelProps) {
  const alerts = logs.filter((l) => l.is_anomaly);

  return (
    <aside className="flex flex-col rounded-lg border border-zinc-200 bg-white/95 shadow-xs transition-colors dark:border-zinc-800/90 dark:bg-zinc-950/90">
      <div className="flex items-start justify-between gap-2 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800/80">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rotate-45 bg-rose-500" aria-hidden="true" />
            <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-100">
              {t.alerts.title}
            </h2>
          </div>
          <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            {t.alerts.subtitle}
          </p>
        </div>
        <span className="rounded-full border border-zinc-200 bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          {t.alerts.totalCount(alerts.length)}
        </span>
      </div>

      <div className="max-h-[540px] flex-1 space-y-2.5 overflow-y-auto p-3">
        {alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-zinc-200 px-4 py-12 text-center dark:border-zinc-800">
            <AlertTriangle className="h-6 w-6 text-zinc-400 dark:text-zinc-600" />
            <p className="mt-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              {t.alerts.emptyTitle}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              {t.alerts.emptySubtitle}
            </p>
          </div>
        ) : (
          alerts.slice(0, 25).map((alert) => {
            const catStyle = categoryBadgeStyle(alert.threat_category);
            const isSelected = selectedLogId === alert.id;
            const simPct =
              alert.max_similarity !== null
                ? `${Math.round(alert.max_similarity * 100)}%`
                : '—';

            return (
              <div
                key={alert.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectLog(alert)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectLog(alert);
                  }
                }}
                className={`animate-row-enter w-full cursor-pointer rounded-md border p-3 text-left transition ${
                  isSelected
                    ? 'border-rose-500/60 bg-rose-500/5 ring-1 ring-rose-500/30 dark:border-rose-500/50 dark:bg-rose-500/10'
                    : 'border-zinc-200/90 bg-zinc-50/70 hover:border-zinc-300 hover:bg-white dark:border-zinc-800/80 dark:bg-zinc-900/50 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/80'
                }`}
              >
                {/* Top Badges Row */}
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${catStyle.pill}`}
                    >
                      <span className={`h-1.5 w-1.5 rotate-45 ${catStyle.diamond}`} />
                      {t.categories[alert.threat_category]}
                    </span>

                    {alert.is_novel_threat ? (
                      <span className="inline-flex items-center gap-1 rounded border border-rose-500/50 bg-linear-to-r from-rose-500/15 to-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                        <Sparkles className="h-2.5 w-2.5 text-rose-500" />
                        {t.alerts.novelBadge}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded border border-indigo-500/35 bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                        <Fingerprint className="h-2.5 w-2.5 text-indigo-500" />
                        {t.alerts.knownBadge}
                      </span>
                    )}
                  </div>

                  <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                    {formatShortTime(alert.created_at)}
                  </span>
                </div>

                {/* Reason / Message */}
                <p className="mt-2 line-clamp-2 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                  {alert.anomaly_reason || alert.message}
                </p>

                {/* Metadata strip: Endpoint + IP */}
                <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                  <span className="truncate font-semibold text-zinc-700 dark:text-zinc-300">
                    {alert.method} {alert.path}
                  </span>
                  <span>·</span>
                  <span>{alert.ip_address}</span>
                </div>

                {/* Telemetry Footer: SQL Z-Score + pgvector Cosine Memory */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-zinc-200/70 pt-2 dark:border-zinc-800/80">
                  {alert.z_score !== null && (
                    <span className="rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                      {t.alerts.zScoreLabel}: {alert.z_score.toFixed(2)}σ
                    </span>
                  )}

                  <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                    {t.alerts.similarityLabel}: {simPct}
                  </span>

                  <span className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
                    {alert.similar_incident_count > 0
                      ? t.alerts.similarCountLabel(alert.similar_incident_count)
                      : t.alerts.firstSeenLabel}
                  </span>

                  {alert.trace_id && (
                    <button
                      type="button"
                      title={t.alerts.filterTraceTooltip}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTrace(alert.trace_id!);
                      }}
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium transition ${
                        activeTraceId === alert.trace_id
                          ? 'border-indigo-500 bg-indigo-500 text-white'
                          : 'border-indigo-500/35 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300'
                      }`}
                    >
                      <GitBranch className="h-2.5 w-2.5" />
                      <span>{alert.trace_id}</span>
                    </button>
                  )}

                  {alert.cluster_label && (
                    <span className="ml-auto truncate font-mono text-[10px] text-indigo-600 dark:text-indigo-400">
                      #{alert.cluster_label}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
