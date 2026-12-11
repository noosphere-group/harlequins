import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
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
  const [showTech, setShowTech] = useState(false);

  if (!open) return null;

  const activeVersion =
    versions.find((v) => v.version_id === activeVersionId) ?? versions[0];
  const isTampered = activeVersion?.status === 'TAMPERED';
  const rules = activeVersion?.rules;

  const protections = [
    { label: t.rules.protections.sqli, enabled: rules?.sqli_enabled ?? true },
    { label: t.rules.protections.bruteForce, enabled: rules?.brute_force_enabled ?? true },
    { label: t.rules.protections.spikes, enabled: rules?.zscore_enabled ?? true },
  ];

  return (
    <section className="rounded-3xl border border-line bg-card p-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rotate-45 bg-indigo-500" aria-hidden="true" />
            <h2 className="text-lg font-bold tracking-tight text-ink">{t.rules.title}</h2>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-ink-2">{t.rules.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={onSimulateTampering}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-300"
          >
            <ShieldAlert className="h-4 w-4 text-rose-500" />
            <span>{busyAction === 'tamper' ? t.rules.sabotaging : t.rules.sabotage}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.rules.close}
            className="rounded-xl border border-line p-2 text-ink-3 transition hover:bg-card-2 hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Plain-language Status Banner */}
      <div
        className={`mt-4 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium ${
          isTampered
            ? 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200'
            : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
        }`}
      >
        {isTampered ? (
          <AlertTriangle className="h-5 w-5 shrink-0 text-rose-500" />
        ) : (
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
        )}
        <span>{isTampered ? t.rules.tamperedBanner : t.rules.healthyBanner}</span>
      </div>

      {errorMsg && (
        <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          {errorMsg}
        </div>
      )}

      {/* 3 Visual Protection Status Cards */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {protections.map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper/70 px-4 py-3"
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck
                className={`h-4 w-4 shrink-0 ${
                  item.enabled ? 'text-emerald-500' : 'text-rose-500'
                }`}
              />
              <span className="text-sm font-medium text-ink">{item.label}</span>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                item.enabled
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/14 text-rose-700 dark:text-rose-300'
              }`}
            >
              {item.enabled ? t.rules.on : t.rules.off}
            </span>
          </div>
        ))}
      </div>

      {/* Backups List (1-click Restore) */}
      <div className="mt-5">
        <h3 className="text-sm font-bold text-ink">{t.rules.historyTitle}</h3>
        <div className="mt-2.5 space-y-2">
          {versions.map((ver, index) => {
            const isActive = ver.version_id === activeVersionId;
            const verTampered = ver.status === 'TAMPERED';
            const isRollingBack = busyAction === ver.version_id;

            return (
              <div
                key={ver.version_id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition ${
                  isActive
                    ? 'border-indigo-500/40 bg-indigo-500/[0.07]'
                    : 'border-line bg-paper/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`h-2.5 w-2.5 rotate-45 ${
                      verTampered ? 'bg-rose-500' : 'bg-emerald-500'
                    }`}
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">
                        {verTampered ? t.rules.sabotagedVersion : t.rules.safeVersion} #{versions.length - index}
                      </span>
                      {isActive && (
                        <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                          {t.rules.inUse}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-3">{formatVersionTime(ver.created_at)}</p>
                  </div>
                </div>

                <div>
                  {!isActive && !verTampered ? (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => onRollback(ver.version_id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{isRollingBack ? t.rules.restoring : t.rules.restore}</span>
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Collapsible Technical JSON + Storage Version Info for Judges */}
      <div className="mt-4 border-t border-line pt-3">
        <button
          type="button"
          onClick={() => setShowTech((prev) => !prev)}
          aria-expanded={showTech}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-3 transition hover:text-ink"
        >
          {showTech ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>{showTech ? t.rules.hideTechDetails : t.rules.techDetails}</span>
        </button>

        {showTech && (
          <div className="mt-3 space-y-2 rounded-2xl border border-line bg-paper/75 p-4">
            <p className="font-mono text-[11px] text-ink-3">{t.rules.storageNote}</p>
            <p className="font-mono text-[11px] text-ink-2">
              ID: {activeVersion?.version_id ?? '—'}
            </p>
            <pre className="overflow-auto rounded-xl bg-card p-3 font-mono text-[11px] leading-relaxed text-ink-2">
              <code>{activeVersion ? JSON.stringify(activeVersion.rules, null, 2) : '{}'}</code>
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
