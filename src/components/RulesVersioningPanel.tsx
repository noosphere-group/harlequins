import { AlertTriangle, CheckCircle2, History, RotateCcw, ShieldAlert, X } from 'lucide-react';
import type { Translations } from '../lib/i18n';
import type { RulesConfig } from '../lib/simulator';

export type RuleVersionStatus = 'HEALTHY' | 'TAMPERED';

export interface RuleVersionRecord {
  version_id: string;
  created_at: string;
  status: RuleVersionStatus;
  summary: string;
  rules: RulesConfig;
}

interface RulesVersioningPanelProps {
  t: Translations;
  open: boolean;
  onClose: () => void;
  activeVersionId: string;
  versions: RuleVersionRecord[];
  busyAction: 'tamper' | string | null;
  errorMsg: string | null;
  onSimulateTampering: () => void;
  onRollback: (versionId: string) => void;
}

function formatVersionTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString([], {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function RulesVersioningPanel({
  t,
  open,
  onClose,
  activeVersionId,
  versions,
  busyAction,
  errorMsg,
  onSimulateTampering,
  onRollback,
}: RulesVersioningPanelProps) {
  if (!open) return null;

  const activeVersion =
    versions.find((v) => v.version_id === activeVersionId) ?? versions[0];
  const isTampered = activeVersion?.status === 'TAMPERED';

  return (
    <section className="rounded-lg border border-zinc-200 bg-white/95 p-4 shadow-sm transition-colors dark:border-zinc-800/90 dark:bg-zinc-950/95">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-zinc-100 pb-3 dark:border-zinc-800/80 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <History className="h-4 w-4 text-indigo-500" />
            <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-100">
              {t.rulesPanel.title}
            </h2>
            <span className="rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              siem-config/rules.json
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider ${
                isTampered
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isTampered ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'
                }`}
              />
              {isTampered ? t.rulesPanel.tamperedBadge : t.rulesPanel.healthyBadge}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {t.rulesPanel.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={onSimulateTampering}
            className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-500/35 dark:text-rose-300 dark:hover:bg-rose-500/20"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />
            <span>
              {busyAction === 'tamper'
                ? t.rulesPanel.simulating
                : t.rulesPanel.simulateTampering}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.rulesPanel.close}
            className="rounded-md border border-zinc-200 p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Integrity Banner (TAMPERED warning vs HEALTHY verified) */}
      <div
        className={`mt-3 flex items-start gap-2.5 rounded-md border px-3 py-2.5 font-mono text-xs ${
          isTampered
            ? 'border-rose-500/45 bg-rose-500/10 text-rose-800 dark:text-rose-200'
            : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
        }`}
      >
        {isTampered ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
        )}
        <span>{isTampered ? t.rulesPanel.tamperedBanner : t.rulesPanel.healthyBanner}</span>
      </div>

      {errorMsg && (
        <div className="mt-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 font-mono text-[11px] text-amber-800 dark:text-amber-300">
          {errorMsg}
        </div>
      )}

      {/* Version History Table + Active Snapshot */}
      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t.rulesPanel.historyTitle}
          </h3>
          <div className="max-h-56 overflow-auto rounded-md border border-zinc-200 dark:border-zinc-800">
            <table className="w-full border-collapse text-left font-mono text-[11px]">
              <thead className="sticky top-0 border-b border-zinc-200 bg-zinc-50 text-[10px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <tr>
                  <th className="px-3 py-2">{t.rulesPanel.versionIdCol}</th>
                  <th className="px-3 py-2">{t.rulesPanel.timestampCol}</th>
                  <th className="px-3 py-2">{t.rulesPanel.statusCol}</th>
                  <th className="hidden px-3 py-2 sm:table-cell">{t.rulesPanel.noteCol}</th>
                  <th className="px-3 py-2 text-right">{t.rulesPanel.actionCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {versions.map((ver) => {
                  const isActive = ver.version_id === activeVersionId;
                  const verTampered = ver.status === 'TAMPERED';
                  const isRollingBack = busyAction === ver.version_id;

                  return (
                    <tr
                      key={ver.version_id}
                      className={
                        isActive
                          ? 'bg-indigo-500/[0.06] dark:bg-indigo-500/[0.09]'
                          : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                      }
                    >
                      <td className="whitespace-nowrap px-3 py-2 font-semibold text-zinc-900 dark:text-zinc-100">
                        <div className="flex items-center gap-1.5">
                          <span>{ver.version_id}</span>
                          {isActive && (
                            <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 dark:text-indigo-300">
                              {t.rulesPanel.activeVersionTag}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-zinc-500 dark:text-zinc-400">
                        {formatVersionTime(ver.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                            verTampered
                              ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                              : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {ver.status}
                        </span>
                      </td>
                      <td className="hidden max-w-[200px] truncate px-3 py-2 text-zinc-600 dark:text-zinc-400 sm:table-cell">
                        {ver.summary}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">
                        {!isActive && !verTampered ? (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => onRollback(ver.version_id)}
                            className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-700 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:text-emerald-300"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>
                              {isRollingBack
                                ? t.rulesPanel.rollingBack
                                : t.rulesPanel.rollbackButton}
                            </span>
                          </button>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Active JSON Snapshot */}
        <div className="flex flex-col lg:col-span-4">
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t.rulesPanel.configPreviewTitle}
          </h3>
          <pre className="flex-1 overflow-auto rounded-md border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-[#050507] dark:text-emerald-300/90">
            <code>
              {activeVersion ? JSON.stringify(activeVersion.rules, null, 2) : '{}'}
            </code>
          </pre>
        </div>
      </div>
    </section>
  );
}
