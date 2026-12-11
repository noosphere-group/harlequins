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
        pill: 'bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
        diamond: 'bg-rose-500',
      };
    case 'brute_force':
      return {
        pill: 'bg-amber-500/12 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
        diamond: 'bg-amber-500',
      };
    case 'error_spike':
      return {
        pill: 'bg-indigo-500/10 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
        diamond: 'bg-indigo-500',
      };
    case 'novel_anomaly':
      return {
        pill: 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
        diamond: 'bg-emerald-500',
      };
    default:
      return {
        pill: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
        diamond: 'bg-zinc-500',
      };
  }
}

function getHumanAlertTitle(t: Translations, alert: LogEntry): string {
  switch (alert.threat_category) {
    case 'sqli':
      return t.alerts.humanTitleSqli;
    case 'brute_force':
      return t.alerts.humanTitleBruteForce;
    case 'error_spike':
      return t.alerts.humanTitleErrorSpike;
    case 'novel_anomaly':
      return t.alerts.humanTitleNovel;
    default:
      return alert.is_novel_threat ? t.alerts.humanTitleNovel : t.alerts.humanTitleKnown;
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
  const [expandedTech, setExpandedTech] = useState<Record<string, boolean>>({});

  const toggleTech = (id: string) => {
    setExpandedTech((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside className="flex flex-col rounded-2xl border border-zinc-200/75 bg-white/95 shadow-xs transition-colors dark:border-zinc-800/70 dark:bg-zinc-950/90">
      <div className="flex items-start justify-between gap-2 border-b border-zinc-100 px-5 py-4 dark:border-zinc-800/70">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rotate-45 bg-rose-500" aria-hidden="true" />
            <h2 className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              {t.alerts.title}
            </h2>
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {t.alerts.subtitle}
          </p>
        </div>
        <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
          {t.alerts.totalCount(alerts.length)}
        </span>
      </div>

      <div className="max-h-[580px] flex-1 space-y-3 overflow-y-auto p-4">
        {alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200/80 px-5 py-14 text-center dark:border-zinc-800">
            <ShieldCheck className="h-8 w-8 text-emerald-500/80" />
            <p className="mt-3 text-sm font-medium text-zinc-800 dark:text-zinc-200">
              {t.alerts.emptyTitle}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {t.alerts.emptySubtitle}
            </p>
          </div>
        ) : (
          alerts.slice(0, 25).map((alert) => {
            const catStyle = categoryBadgeStyle(alert.threat_category);
            const isSelected = selectedLogId === alert.id;
            const isTechOpen = Boolean(expandedTech[alert.id]);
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
                className={`animate-row-enter w-full cursor-pointer rounded-xl border p-4 text-left transition ${
                  isSelected
                    ? 'border-rose-500/45 bg-rose-50/50 ring-1 ring-rose-500/20 dark:border-rose-500/40 dark:bg-rose-950/20'
                    : 'border-zinc-200/70 bg-zinc-50/50 hover:border-zinc-300 hover:bg-white dark:border-zinc-800/70 dark:bg-zinc-900/40 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/70'
                }`}
              >
                {/* Top Status & Timestamp */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${catStyle.pill}`}
                    >
                      <span className={`h-1.5 w-1.5 rotate-45 ${catStyle.diamond}`} />
                      {t.categories[alert.threat_category]}
                    </span>

                    {alert.is_novel_threat ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2 py-0.5 text-[10px] font-bold tracking-wide text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                        <Sparkles className="h-2.5 w-2.5 text-rose-500" />
                        {t.alerts.novelBadge}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                        <Fingerprint className="h-2.5 w-2.5 text-indigo-500" />
                        {t.alerts.knownBadge}
                      </span>
                    )}
                  </div>

                  <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                    {formatShortTime(alert.created_at)}
                  </span>
                </div>

                {/* Plain-language Human Title */}
                <h3 className="mt-2.5 text-sm font-semibold leading-snug text-zinc-950 dark:text-zinc-50">
                  {getHumanAlertTitle(t, alert)}
                </h3>

                {/* Plain-language AI Protection Line */}
                <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {alert.is_novel_threat
                    ? t.alerts.aiBlockedNovelLine
                    : t.alerts.aiBlockedLine}
                </p>

                {/* Discreet Technical Details Accordion */}
                <div className="mt-3 border-t border-zinc-200/60 pt-2.5 dark:border-zinc-800/70">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleTech(alert.id);
                    }}
                    aria-expanded={isTechOpen}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                  >
                    {isTechOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isTechOpen ? t.alerts.hideTechDetails : t.alerts.showTechDetails}
                    </span>
                  </button>

                  {isTechOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-2.5 space-y-2 rounded-lg bg-zinc-100/75 p-2.5 font-mono text-[11px] dark:bg-zinc-950/75"
                    >
                      <p className="leading-relaxed text-zinc-700 dark:text-zinc-300">
                        {alert.anomaly_reason || alert.message}
                      </p>

                      <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                          {alert.method} {alert.path}
                        </span>{' '}
                        · {alert.ip_address}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {alert.z_score !== null && (
                          <span className="rounded bg-amber-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                            {t.alerts.zScoreLabel}: {alert.z_score.toFixed(2)}σ
                          </span>
                        )}

                        <span className="rounded bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                          {t.alerts.similarityLabel}: {simPct}
                        </span>

                        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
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
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
                              activeTraceId === alert.trace_id
                                ? 'bg-indigo-600 text-white'
                                : 'bg-indigo-500/12 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300'
                            }`}
                          >
                            <GitBranch className="h-2.5 w-2.5" />
                            <span>{alert.trace_id}</span>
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
