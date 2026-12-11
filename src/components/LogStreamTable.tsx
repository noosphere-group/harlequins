import { useMemo, useState } from 'react';
import { ChevronRight, GitBranch, X } from 'lucide-react';
import type { Translations } from '../lib/i18n';
import {
  CATEGORY_TONE,
  formatClock,
  getOutcome,
  humanSentence,
  OUTCOME_PILL,
  relativeTime,
} from '../lib/ui';
import type { LogEntry } from '../types/siem';

type FilterMode = 'all' | 'threats';
type ViewMode = 'simple' | 'tech';

interface LogStreamTableProps {
  t: Translations;
  logs: LogEntry[];
  selectedLog: LogEntry | null;
  onSelectLog: (log: LogEntry | null) => void;
  activeTraceId: string | null;
  onSelectTrace: (traceId: string | null) => void;
}

export function LogStreamTable({
  t,
  logs,
  selectedLog,
  onSelectLog,
  activeTraceId,
  onSelectTrace,
}: LogStreamTableProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [view, setView] = useState<ViewMode>('simple');

  const threatCount = useMemo(() => logs.filter((l) => l.is_anomaly).length, [logs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (activeTraceId && log.trace_id !== activeTraceId) return false;
      if (filter === 'threats' && !log.is_anomaly) return false;
      return true;
    });
  }, [logs, filter, activeTraceId]);

  const now = Date.now();

  return (
    <section className="flex flex-col rounded-3xl border border-line bg-card shadow-xs">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rotate-45 bg-indigo-500" aria-hidden="true" />
              <h2 className="text-base font-bold tracking-tight text-ink sm:text-lg">
                {t.activity.title}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-ink-2 sm:text-sm">{t.activity.subtitle}</p>
          </div>

          {/* Simple vs Technical View Toggle */}
          <div className="inline-flex items-center rounded-xl border border-line bg-paper p-1">
            {(['simple', 'tech'] as const).map((mode) => {
              const active = view === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setView(mode)}
                  aria-pressed={active}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    active ? 'bg-ink text-paper' : 'text-ink-3 hover:text-ink'
                  }`}
                >
                  {mode === 'simple' ? t.activity.simpleView : t.activity.techView}
                </button>
              );
            })}
          </div>
        </div>

        {/* Simple 2-pill filter */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === 'all'
                ? 'bg-ink text-paper'
                : 'border border-line bg-paper/70 text-ink-2 hover:text-ink'
            }`}
          >
            {t.activity.filters.all(logs.length)}
          </button>
          <button
            type="button"
            onClick={() => setFilter('threats')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === 'threats'
                ? 'bg-rose-600 text-white'
                : 'border border-line bg-paper/70 text-ink-2 hover:text-ink'
            }`}
          >
            {t.activity.filters.threats(threatCount)}
          </button>
        </div>

        {/* Connected Logs Journey Banner */}
        {activeTraceId && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-500/35 bg-indigo-500/10 px-4 py-2.5 text-xs font-medium text-indigo-800 dark:text-indigo-200">
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-indigo-500" />
              <span>{t.activity.journeyBanner(filteredLogs.length)}</span>
            </div>
            <button
              type="button"
              onClick={() => onSelectTrace(null)}
              className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-card-2 dark:text-indigo-300"
            >
              <X className="h-3.5 w-3.5" />
              {t.activity.clearJourney}
            </button>
          </div>
        )}
      </div>

      {/* Selected Event Detail Drawer */}
      {selectedLog && (
        <div className="border-b border-line bg-paper/75 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rotate-45 ${CATEGORY_TONE[selectedLog.threat_category].dot}`}
                />
                <h3 className="text-sm font-bold text-ink">
                  {humanSentence(t, selectedLog)}
                </h3>
              </div>
              <p className="mt-1 text-xs text-ink-2">
                {selectedLog.anomaly_reason ?? t.activity.tech.noReason}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectLog(null)}
              className="rounded-lg border border-line bg-card p-1.5 text-ink-3 transition hover:text-ink"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <DetailBox
              label={t.activity.tech.score}
              value={`${Math.round(selectedLog.anomaly_score * 100)} / 100`}
            />
            <DetailBox
              label={t.activity.tech.zscore}
              value={selectedLog.z_score !== null ? `${selectedLog.z_score.toFixed(2)}σ` : '—'}
            />
            <DetailBox
              label={t.activity.tech.similarity}
              value={
                selectedLog.max_similarity !== null
                  ? `${Math.round(selectedLog.max_similarity * 100)}%`
                  : '—'
              }
            />
            <DetailBox label={t.activity.tech.service} value={selectedLog.source} />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-ink-3">
              {selectedLog.method} {selectedLog.path} · {selectedLog.ip_address} · HTTP{' '}
              {selectedLog.status_code}
            </span>
            {selectedLog.trace_id && (
              <button
                type="button"
                onClick={() =>
                  onSelectTrace(
                    activeTraceId === selectedLog.trace_id ? null : selectedLog.trace_id!
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/12 px-3 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-500/20 dark:text-indigo-300"
              >
                <GitBranch className="h-3.5 w-3.5" />
                {t.activity.journeyButton}
              </button>
            )}
          </div>

          {selectedLog.payload && (
            <pre className="mt-3 max-h-36 overflow-auto rounded-xl border border-line bg-card p-3 font-mono text-[11px] leading-relaxed text-ink-2">
              <code>{JSON.stringify(selectedLog.payload, null, 2)}</code>
            </pre>
          )}
        </div>
      )}

      {/* Feed body */}
      <div className="max-h-[540px] overflow-auto">
        {filteredLogs.length === 0 ? (
          <div className="px-5 py-14 text-center text-sm text-ink-3">{t.activity.empty}</div>
        ) : view === 'simple' ? (
          <ul className="divide-y divide-line/70">
            {filteredLogs.slice(0, 60).map((log) => {
              const outcome = getOutcome(log);
              const tone = CATEGORY_TONE[log.threat_category];
              const isSelected = selectedLog?.id === log.id;

              return (
                <li key={log.id}>
                  <button
                    type="button"
                    onClick={() => onSelectLog(isSelected ? null : log)}
                    className={`animate-row-enter flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition sm:px-6 ${
                      isSelected
                        ? 'bg-emerald-500/[0.08]'
                        : log.is_anomaly
                          ? 'bg-rose-500/[0.04] hover:bg-rose-500/[0.08]'
                          : 'hover:bg-paper/70'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rotate-45 ${tone.dot}`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {humanSentence(t, log)}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-3">
                          {t.activity.from(log.ip_address)} · {relativeTime(t.locale, log.created_at, now)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${OUTCOME_PILL[outcome]}`}
                      >
                        {t.activity.outcomes[outcome]}
                      </span>
                      <ChevronRight
                        className={`h-4 w-4 text-ink-3 transition-transform ${
                          isSelected ? 'rotate-90 text-ink' : ''
                        }`}
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <table className="w-full border-collapse text-left font-mono text-xs">
            <thead className="sticky top-0 z-10 border-b border-line bg-paper/95 text-[11px] uppercase tracking-wider text-ink-3 backdrop-blur-xs">
              <tr>
                <th className="px-4 py-2.5 font-semibold">{t.activity.tech.time}</th>
                <th className="px-3 py-2.5 font-semibold">{t.activity.tech.status}</th>
                <th className="px-3 py-2.5 font-semibold">{t.activity.tech.path}</th>
                <th className="hidden px-3 py-2.5 font-semibold md:table-cell">
                  {t.activity.tech.ip}
                </th>
                <th className="px-3 py-2.5 font-semibold">{t.activity.tech.detection}</th>
                <th className="hidden px-3 py-2.5 font-semibold lg:table-cell">
                  {t.activity.tech.trace}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {filteredLogs.slice(0, 100).map((log) => {
                const isSelected = selectedLog?.id === log.id;
                const tone = CATEGORY_TONE[log.threat_category];
                return (
                  <tr
                    key={log.id}
                    onClick={() => onSelectLog(isSelected ? null : log)}
                    className={`animate-row-enter cursor-pointer transition ${
                      isSelected
                        ? 'bg-emerald-500/10'
                        : log.is_anomaly
                          ? 'bg-rose-500/[0.04] hover:bg-rose-500/[0.08]'
                          : 'hover:bg-paper/70'
                    }`}
                  >
                    <td className="whitespace-nowrap px-4 py-2.5 text-[11px] text-ink-3">
                      {formatClock(log.created_at)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          log.status_code >= 500
                            ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                            : log.status_code >= 400
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                              : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {log.status_code}
                      </span>
                    </td>
                    <td className="max-w-[240px] truncate px-3 py-2.5 text-[11px] text-ink">
                      <span className="mr-1.5 text-ink-3">{log.method}</span>
                      {log.path}
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-2.5 text-[11px] text-ink-2 md:table-cell">
                      {log.ip_address}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[11px]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={`h-2 w-2 rotate-45 ${tone.dot}`} />
                        <span className={log.is_anomaly ? 'font-semibold text-ink' : 'text-ink-3'}>
                          {t.categories[log.threat_category]}
                        </span>
                      </span>
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-2.5 text-[10px] lg:table-cell">
                      {log.trace_id ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTrace(activeTraceId === log.trace_id ? null : log.trace_id!);
                          }}
                          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 transition ${
                            activeTraceId === log.trace_id
                              ? 'bg-indigo-600 text-white'
                              : 'bg-indigo-500/12 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300'
                          }`}
                        >
                          <GitBranch className="h-2.5 w-2.5" />
                          <span>{log.trace_id}</span>
                        </button>
                      ) : (
                        <span className="text-ink-3">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

function DetailBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-card px-3 py-2">
      <div className="text-[11px] text-ink-3">{label}</div>
      <div className="mt-0.5 font-mono text-xs font-semibold text-ink">{value}</div>
    </div>
  );
}
