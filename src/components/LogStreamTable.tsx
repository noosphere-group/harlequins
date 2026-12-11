import { useMemo, useState } from 'react';
import { ChevronRight, GitBranch, Search, Sparkles, X } from 'lucide-react';
import type { Translations } from '../lib/i18n';
import type { LogEntry, ThreatCategory } from '../types/siem';

export type LogFilterKey = 'all' | 'anomalies' | 'sqli' | 'brute_force' | '5xx';

interface LogStreamTableProps {
  t: Translations;
  logs: LogEntry[];
  selectedLog: LogEntry | null;
  onSelectLog: (log: LogEntry | null) => void;
  activeTraceId: string | null;
  onSelectTrace: (traceId: string | null) => void;
}

function statusPillClass(status: number): string {
  if (status >= 500) {
    return 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300';
  }
  if (status >= 400) {
    return 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300';
  }
  return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
}

function categoryDiamondClass(category: ThreatCategory): string {
  switch (category) {
    case 'sqli':
      return 'bg-rose-500';
    case 'brute_force':
      return 'bg-amber-500';
    case 'error_spike':
      return 'bg-indigo-500';
    case 'novel_anomaly':
      return 'bg-emerald-500';
    case 'suspicious':
      return 'bg-amber-400';
    default:
      return 'bg-zinc-400 dark:bg-zinc-600';
  }
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--:--';
  return d.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function LogStreamTable({
  t,
  logs,
  selectedLog,
  onSelectLog,
  activeTraceId,
  onSelectTrace,
}: LogStreamTableProps) {
  const [filter, setFilter] = useState<LogFilterKey>('all');
  const [search, setSearch] = useState('');

  const counts = useMemo(
    () => ({
      all: logs.length,
      anomalies: logs.filter((l) => l.is_anomaly).length,
      sqli: logs.filter((l) => l.threat_category === 'sqli').length,
      brute_force: logs.filter((l) => l.threat_category === 'brute_force').length,
      '5xx': logs.filter((l) => l.status_code >= 500).length,
    }),
    [logs]
  );

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (activeTraceId && log.trace_id !== activeTraceId) return false;
      if (filter === 'anomalies' && !log.is_anomaly) return false;
      if (filter === 'sqli' && log.threat_category !== 'sqli') return false;
      if (filter === 'brute_force' && log.threat_category !== 'brute_force') return false;
      if (filter === '5xx' && log.status_code < 500) return false;

      if (!q) return true;
      const haystack = [
        log.ip_address,
        log.method,
        log.path,
        log.source,
        log.message,
        log.anomaly_reason ?? '',
        log.cluster_label ?? '',
        log.trace_id ?? '',
        String(log.status_code),
        log.threat_category,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [logs, filter, search, activeTraceId]);

  const filterPills: Array<{ key: LogFilterKey; label: string; count: number }> = [
    { key: 'all', label: t.logTable.filters.all, count: counts.all },
    { key: 'anomalies', label: t.logTable.filters.anomalies, count: counts.anomalies },
    { key: 'sqli', label: t.logTable.filters.sqli, count: counts.sqli },
    { key: 'brute_force', label: t.logTable.filters.brute_force, count: counts.brute_force },
    { key: '5xx', label: t.logTable.filters.errors5xx, count: counts['5xx'] },
  ];

  return (
    <section className="flex flex-col rounded-2xl border border-zinc-200/75 bg-white/95 shadow-xs transition-colors dark:border-zinc-800/70 dark:bg-zinc-950/90">
      {/* Header + Filter Pills + Search */}
      <div className="flex flex-col gap-3 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800/80">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rotate-45 bg-indigo-500" aria-hidden="true" />
              <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-100">
                {t.logTable.title}
              </h2>
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              {t.logTable.subtitle(filteredLogs.length, logs.length)}
            </p>
          </div>

          {/* Search input */}
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.logTable.searchPlaceholder}
              className="w-full rounded-md border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-7 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-950"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                aria-label={t.logTable.clearFilters}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {filterPills.map((pill) => {
            const active = filter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setFilter(pill.key)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                  active
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`rounded px-1 text-[10px] ${
                    active
                      ? 'bg-white/20 text-white dark:bg-zinc-950/15 dark:text-zinc-950'
                      : 'bg-zinc-200/70 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Connected Logs trace_id Correlation Filter Banner */}
        {activeTraceId && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 font-mono text-[11px] text-indigo-800 dark:text-indigo-200">
            <div className="flex items-center gap-2">
              <GitBranch className="h-3.5 w-3.5 text-indigo-500" />
              <span>{t.logTable.traceFilterBanner(activeTraceId, filteredLogs.length)}</span>
            </div>
            <button
              type="button"
              onClick={() => onSelectTrace(null)}
              className="inline-flex items-center gap-1 rounded border border-indigo-500/35 bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-white dark:bg-zinc-900/80 dark:text-indigo-300 dark:hover:bg-zinc-900"
            >
              <X className="h-3 w-3" />
              {t.logTable.clearTraceFilter}
            </button>
          </div>
        )}
      </div>

      {/* Expandable / Selected Event Inspector Drawer */}
      {selectedLog && (
        <div className="border-b border-zinc-200 bg-zinc-50/95 p-4 dark:border-zinc-800 dark:bg-zinc-900/70">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rotate-45 ${categoryDiamondClass(selectedLog.threat_category)}`}
                />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950 dark:text-zinc-100">
                  {t.logTable.inspector.title}
                </h3>
                <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  {selectedLog.id}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                {t.logTable.inspector.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectLog(null)}
              className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-[11px] text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <X className="h-3 w-3" />
              {t.logTable.inspector.close}
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
            {/* Left: SQL Detection & Vector Memory */}
            <div className="space-y-2.5 rounded-md border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {t.logTable.inspector.sqlReason}
                </div>
                <p
                  className={`mt-1 font-mono text-xs ${
                    selectedLog.is_anomaly
                      ? 'font-medium text-rose-600 dark:text-rose-400'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {selectedLog.anomaly_reason ?? t.logTable.inspector.noAnomalyReason}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 border-t border-zinc-100 pt-2.5 font-mono text-[11px] dark:border-zinc-800">
                <div>
                  <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">
                    {t.logTable.inspector.anomalyScore}
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {(selectedLog.anomaly_score * 100).toFixed(0)} / 100
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">
                    {t.logTable.inspector.zScore}
                  </span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    {selectedLog.z_score !== null ? `${selectedLog.z_score.toFixed(2)}σ` : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">
                    {t.logTable.inspector.source}
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedLog.source}
                  </span>
                </div>
              </div>

              {selectedLog.trace_id && (
                <div className="flex items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 font-mono text-[11px] dark:border-zinc-800">
                  <div>
                    <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">
                      {t.logTable.inspector.traceId}
                    </span>
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                      {selectedLog.trace_id}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectTrace(
                        activeTraceId === selectedLog.trace_id ? null : selectedLog.trace_id!
                      )
                    }
                    className="inline-flex items-center gap-1 rounded border border-indigo-500/40 bg-indigo-500/10 px-2 py-1 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                  >
                    <GitBranch className="h-3 w-3" />
                    <span>{t.logTable.inspector.filterByTrace}</span>
                  </button>
                </div>
              )}

              <div className="border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {t.logTable.inspector.pgvectorMemory}
                  </span>
                  {selectedLog.is_novel_threat && (
                    <span className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-600 dark:text-rose-400">
                      <Sparkles className="h-2.5 w-2.5" />
                      {t.alerts.novelBadge}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-2 font-mono text-[11px]">
                  <div>
                    <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">
                      {t.logTable.inspector.clusterLabel}
                    </span>
                    <span className="text-indigo-600 dark:text-indigo-400">
                      {selectedLog.cluster_label ?? '—'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">
                      {t.logTable.inspector.maxSimilarity}
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {selectedLog.max_similarity !== null
                        ? `${(selectedLog.max_similarity * 100).toFixed(1)}%`
                        : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">
                      {t.logTable.inspector.similarIncidents}
                    </span>
                    <span className="text-zinc-900 dark:text-zinc-100">
                      {selectedLog.similar_incident_count}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Payload JSON */}
            <div className="flex flex-col rounded-md border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-[#050507]">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {t.logTable.inspector.payloadTitle}
                </span>
                <span className="font-mono text-[10px] text-zinc-400">
                  {selectedLog.method} {selectedLog.path}
                </span>
              </div>
              <pre className="max-h-40 flex-1 overflow-auto font-mono text-[11px] leading-relaxed text-zinc-800 dark:text-emerald-300/90">
                <code>
                  {selectedLog.payload
                    ? JSON.stringify(selectedLog.payload, null, 2)
                    : t.logTable.inspector.noPayload}
                </code>
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Monospace Log Table */}
      <div className="max-h-[540px] overflow-auto">
        {filteredLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
              {t.logTable.emptyFiltered}
            </p>
            {(filter !== 'all' || search || activeTraceId) && (
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSearch('');
                  onSelectTrace(null);
                }}
                className="mt-2 rounded border border-zinc-300 px-2.5 py-1 font-mono text-xs text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {t.logTable.clearFilters}
              </button>
            )}
          </div>
        ) : (
          <table className="w-full border-collapse text-left font-mono text-xs">
            <thead className="sticky top-0 z-10 border-b border-zinc-200 bg-zinc-50/95 text-[10px] uppercase tracking-wider text-zinc-500 backdrop-blur-xs dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-400">
              <tr>
                <th className="px-3 py-2 font-semibold">{t.logTable.columns.time}</th>
                <th className="px-2.5 py-2 font-semibold">{t.logTable.columns.status}</th>
                <th className="px-3 py-2 font-semibold">{t.logTable.columns.endpoint}</th>
                <th className="hidden px-3 py-2 font-semibold md:table-cell">
                  {t.logTable.columns.ip}
                </th>
                <th className="hidden px-2.5 py-2 text-right font-semibold sm:table-cell">
                  {t.logTable.columns.latency}
                </th>
                <th className="px-3 py-2 font-semibold">{t.logTable.columns.detection}</th>
                <th className="hidden px-3 py-2 font-semibold lg:table-cell">
                  {t.logTable.columns.trace}
                </th>
                <th className="hidden px-3 py-2 font-semibold xl:table-cell">
                  {t.logTable.columns.message}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {filteredLogs.slice(0, 100).map((log) => {
                const isSelected = selectedLog?.id === log.id;
                return (
                  <tr
                    key={log.id}
                    onClick={() => onSelectLog(isSelected ? null : log)}
                    className={`animate-row-enter cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-500/10 dark:bg-emerald-500/10'
                        : log.is_anomaly
                          ? 'bg-rose-500/[0.03] hover:bg-rose-500/[0.08] dark:bg-rose-500/[0.04] dark:hover:bg-rose-500/[0.09]'
                          : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/70'
                    }`}
                  >
                    <td className="whitespace-nowrap px-3 py-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1.5">
                        <ChevronRight
                          className={`h-3 w-3 transition-transform ${
                            isSelected ? 'rotate-90 text-emerald-500' : 'text-zinc-400'
                          }`}
                        />
                        {formatTime(log.created_at)}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-2.5 py-2">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${statusPillClass(
                          log.status_code
                        )}`}
                      >
                        {log.status_code}
                      </span>
                    </td>

                    <td className="max-w-[230px] truncate px-3 py-2 text-[11px] text-zinc-900 dark:text-zinc-100">
                      <span className="mr-1.5 font-semibold text-zinc-500 dark:text-zinc-400">
                        {log.method}
                      </span>
                      <span title={log.path}>{log.path}</span>
                    </td>

                    <td className="hidden whitespace-nowrap px-3 py-2 text-[11px] text-zinc-600 dark:text-zinc-400 md:table-cell">
                      {log.ip_address}
                    </td>

                    <td className="hidden whitespace-nowrap px-2.5 py-2 text-right text-[11px] text-zinc-500 dark:text-zinc-400 sm:table-cell">
                      <span
                        className={
                          log.latency_ms >= 1000 ? 'font-semibold text-amber-600 dark:text-amber-400' : ''
                        }
                      >
                        {log.latency_ms}ms
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-3 py-2 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 rotate-45 ${categoryDiamondClass(
                            log.threat_category
                          )}`}
                        />
                        <span
                          className={
                            log.is_anomaly
                              ? 'font-semibold text-zinc-900 dark:text-zinc-100'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }
                        >
                          {t.categories[log.threat_category]}
                        </span>
                        {log.z_score !== null && log.is_anomaly && (
                          <span className="rounded bg-zinc-100 px-1 py-0.5 text-[10px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            {log.z_score.toFixed(1)}σ
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="hidden whitespace-nowrap px-3 py-2 text-[10px] lg:table-cell">
                      {log.trace_id ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTrace(
                              activeTraceId === log.trace_id ? null : log.trace_id!
                            );
                          }}
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono transition ${
                            activeTraceId === log.trace_id
                              ? 'border-indigo-500 bg-indigo-500 text-white'
                              : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300'
                          }`}
                        >
                          <GitBranch className="h-2.5 w-2.5" />
                          <span>{log.trace_id}</span>
                        </button>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </td>

                    <td className="hidden max-w-[260px] truncate px-3 py-2 text-[11px] text-zinc-600 dark:text-zinc-400 xl:table-cell">
                      {log.message}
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
