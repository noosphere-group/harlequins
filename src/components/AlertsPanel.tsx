import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Fingerprint,
  GitBranch,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { Translations } from '../lib/i18n';
import { alertTitle, CATEGORY_TONE, formatClock } from '../lib/ui';
import type { LogEntry } from '../types/siem';

interface AlertsPanelProps {
  t: Translations;
  logs: LogEntry[];
  selectedLogId: string | null;
  onSelectLog: (log: LogEntry) => void;
  activeTraceId: string | null;
  onSelectTrace: (traceId: string) => void;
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
  const [expandedTech, setExpandedTech] = useState<Record<string, boolean>>({});

  const toggleTech = (id: string) => {
    setExpandedTech((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside className="flex flex-col rounded-3xl border border-line bg-card shadow-xs">
      <div className="flex items-start justify-between gap-2 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rotate-45 bg-rose-500" aria-hidden="true" />
            <h2 className="text-base font-bold tracking-tight text-ink sm:text-lg">
              {t.alerts.title}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-ink-2 sm:text-sm">{t.alerts.subtitle}</p>
        </div>
        <span className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-bold tabular-nums text-ink-2">
          {alerts.length}
        </span>
      </div>

      <div className="max-h-[580px] flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
        {alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-paper/50 px-5 py-14 text-center">
            <ShieldCheck className="h-9 w-9 text-emerald-500" />
            <p className="mt-3 text-sm font-bold text-ink">{t.alerts.emptyTitle}</p>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-ink-2">
              {t.alerts.emptyText}
            </p>
          </div>
        ) : (
          alerts.slice(0, 20).map((alert) => {
            const tone = CATEGORY_TONE[alert.threat_category];
            const isSelected = selectedLogId === alert.id;
            const isTechOpen = Boolean(expandedTech[alert.id]);
            const simPct =
              alert.max_similarity !== null
                ? `${Math.round(alert.max_similarity * 100)}%`
                : '—';

            const subLine =
              alert.threat_category === 'error_spike'
                ? t.alerts.watchedLine
                : alert.is_novel_threat
                  ? t.alerts.blockedNewLine
                  : t.alerts.blockedLine;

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
                className={`animate-row-enter w-full cursor-pointer rounded-2xl border p-4 text-left transition ${
                  isSelected
                    ? 'border-rose-500/50 bg-rose-500/[0.06]'
                    : 'border-line bg-paper/65 hover:border-ink-3/50 hover:bg-paper'
                }`}
              >
                {/* Badge + Clock */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {alert.is_novel_threat ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/14 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                        <Sparkles className="h-3 w-3 text-rose-500" />
                        {t.alerts.newBadge}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                        <Fingerprint className="h-3 w-3 text-indigo-500" />
                        {t.alerts.knownBadge}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${tone.soft} ${tone.text}`}
                    >
                      <span className={`h-1.5 w-1.5 rotate-45 ${tone.dot}`} />
                      {t.categories[alert.threat_category]}
                    </span>
                  </div>

                  <span className="font-mono text-[11px] text-ink-3">
                    {formatClock(alert.created_at)}
                  </span>
                </div>

                {/* Plain-language title */}
                <h3 className="mt-2.5 text-sm font-bold leading-snug text-ink">
                  {alertTitle(t, alert)}
                </h3>

                {/* Plain-language AI reassurance */}
                <p className="mt-1 text-xs leading-relaxed text-ink-2">{subLine}</p>

                {/* Collapsible technical details for judges */}
                <div className="mt-3 border-t border-line/80 pt-2.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleTech(alert.id);
                    }}
                    aria-expanded={isTechOpen}
                    className="inline-flex items-center gap-1 text-xs font-medium text-ink-3 transition hover:text-ink"
                  >
                    {isTechOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                    <span>{isTechOpen ? t.alerts.hideTech : t.alerts.showTech}</span>
                  </button>

                  {isTechOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-2.5 space-y-2 rounded-xl border border-line bg-card p-3 font-mono text-[11px]"
                    >
                      <p className="leading-relaxed text-ink-2">
                        {alert.anomaly_reason || alert.message}
                      </p>

                      <div className="text-[10px] text-ink-3">
                        <span className="font-semibold text-ink">
                          {alert.method} {alert.path}
                        </span>{' '}
                        · {alert.ip_address}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {alert.z_score !== null && (
                          <span className="rounded-md bg-amber-500/14 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                            {t.alerts.zscore}: {alert.z_score.toFixed(2)}σ
                          </span>
                        )}

                        <span className="rounded-md bg-emerald-500/12 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                          {t.alerts.similarity}: {simPct}
                        </span>

                        <span className="rounded-md bg-paper px-2 py-0.5 text-[10px] text-ink-2">
                          {alert.similar_incident_count > 0
                            ? t.alerts.similarCount(alert.similar_incident_count)
                            : t.alerts.firstSeen}
                        </span>

                        {alert.trace_id && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectTrace(alert.trace_id!);
                            }}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                              activeTraceId === alert.trace_id
                                ? 'bg-indigo-600 text-white'
                                : 'bg-indigo-500/12 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300'
                            }`}
                          >
                            <GitBranch className="h-3 w-3" />
                            <span>{t.alerts.journey}: {alert.trace_id}</span>
                          </button>
                        )}
                      </div>
                    </div>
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
