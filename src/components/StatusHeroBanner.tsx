import { ShieldAlert, ShieldCheck, ShieldOff } from 'lucide-react';
import type { Translations } from '../lib/i18n';
import type { LogEntry, ThreatCategory } from '../types/siem';

interface StatusHeroBannerProps {
  t: Translations;
  logs: LogEntry[];
  rulesTampered: boolean;
  onOpenRules?: () => void;
}

type BannerLevel = 'protected' | 'warning' | 'danger';

function getHumanThreatDetail(t: Translations, category: ThreatCategory): string {
  switch (category) {
    case 'brute_force':
      return t.statusBanner.reasonBruteForce;
    case 'sqli':
      return t.statusBanner.reasonSqli;
    case 'error_spike':
      return t.statusBanner.reasonErrorSpike;
    case 'novel_anomaly':
      return t.statusBanner.reasonNovel;
    default:
      return t.statusBanner.reasonSuspicious;
  }
}

export function StatusHeroBanner({
  t,
  logs,
  rulesTampered,
  onOpenRules,
}: StatusHeroBannerProps) {
  // Determine status from the most recent window (latest 6 events or anomalies within last 90s)
  const recentWindow = logs.slice(0, 6);
  const latestEvent = logs[0] ?? null;
  const recentAnomalies = recentWindow.filter((l) => l.is_anomaly);
  const latestAnomaly = recentAnomalies[0] ?? null;

  // If the newest burst of 5+ events is all normal, show Protected even if older alerts exist
  const latestBurstIsClean =
    recentWindow.length > 0 &&
    latestEvent !== null &&
    !latestEvent.is_anomaly &&
    recentWindow.slice(0, 4).every((l) => !l.is_anomaly);

  let level: BannerLevel = 'protected';
  let title = t.statusBanner.protectedTitle;
  let description = t.statusBanner.protectedSubtitle;
  let badgeLabel = t.statusBanner.protectedBadge;

  if (rulesTampered) {
    level = 'danger';
    title = t.statusBanner.tamperedTitle;
    description = t.statusBanner.tamperedSubtitle;
    badgeLabel = t.statusBanner.tamperedBadge;
  } else if (!latestBurstIsClean && latestAnomaly) {
    const isCritical =
      latestAnomaly.severity === 'critical' ||
      latestAnomaly.threat_category === 'sqli' ||
      latestAnomaly.threat_category === 'brute_force';
    level = isCritical ? 'danger' : 'warning';
    title = t.statusBanner.alertTitle;
    description = getHumanThreatDetail(t, latestAnomaly.threat_category);
    badgeLabel = isCritical ? t.statusBanner.dangerBadge : t.statusBanner.warningBadge;
  }

  const totalBlocked = logs.filter((l) => l.is_anomaly).length;

  const styles: Record<
    BannerLevel,
    {
      container: string;
      iconWrap: string;
      dot: string;
      badge: string;
      title: string;
      desc: string;
      statBox: string;
    }
  > = {
    protected: {
      container:
        'border-emerald-500/25 bg-gradient-to-r from-emerald-50/90 via-white to-white dark:border-emerald-500/20 dark:from-emerald-950/35 dark:via-zinc-950/95 dark:to-zinc-950/95',
      iconWrap:
        'bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-400',
      dot: 'bg-emerald-500',
      badge:
        'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
      title: 'text-zinc-950 dark:text-zinc-50',
      desc: 'text-zinc-600 dark:text-zinc-400',
      statBox:
        'border-emerald-500/20 bg-white/80 dark:border-emerald-500/15 dark:bg-zinc-900/60',
    },
    warning: {
      container:
        'border-amber-500/35 bg-gradient-to-r from-amber-50/90 via-white to-white dark:border-amber-500/30 dark:from-amber-950/35 dark:via-zinc-950/95 dark:to-zinc-950/95',
      iconWrap:
        'bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400',
      dot: 'bg-amber-500 animate-pulse',
      badge:
        'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
      title: 'text-zinc-950 dark:text-zinc-50',
      desc: 'text-zinc-700 dark:text-zinc-300',
      statBox:
        'border-amber-500/25 bg-white/80 dark:border-amber-500/20 dark:bg-zinc-900/60',
    },
    danger: {
      container:
        'border-rose-500/35 bg-gradient-to-r from-rose-50/95 via-white to-white dark:border-rose-500/30 dark:from-rose-950/40 dark:via-zinc-950/95 dark:to-zinc-950/95',
      iconWrap:
        'bg-rose-500/15 text-rose-600 ring-1 ring-rose-500/30 dark:bg-rose-500/20 dark:text-rose-400',
      dot: 'bg-rose-500 animate-pulse',
      badge:
        'bg-rose-500/15 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
      title: 'text-zinc-950 dark:text-zinc-50',
      desc: 'text-zinc-700 dark:text-zinc-300',
      statBox:
        'border-rose-500/25 bg-white/80 dark:border-rose-500/20 dark:bg-zinc-900/60',
    },
  };

  const s = styles[level];

  return (
    <section
      aria-live="polite"
      className={`relative overflow-hidden rounded-2xl border p-5 shadow-xs transition-all duration-300 sm:p-6 ${s.container}`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          {/* Traffic-light shield icon */}
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${s.iconWrap}`}
          >
            {rulesTampered ? (
              <ShieldOff className="h-6 w-6" />
            ) : level === 'protected' ? (
              <ShieldCheck className="h-6 w-6" />
            ) : (
              <ShieldAlert className="h-6 w-6" />
            )}
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${s.badge}`}
              >
                <span className={`h-2 w-2 rounded-full ${s.dot}`} />
                {badgeLabel}
              </span>
            </div>

            <h2 className={`text-lg font-semibold tracking-tight sm:text-xl ${s.title}`}>
              {title}
            </h2>
            <p className={`text-sm leading-relaxed ${s.desc}`}>{description}</p>
          </div>
        </div>

        {/* Right summary pill or quick rollback action */}
        <div className="flex shrink-0 items-center gap-3">
          {rulesTampered && onOpenRules ? (
            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-500"
            >
              {t.statusBanner.restoreRulesAction}
            </button>
          ) : (
            <div className={`rounded-xl border px-4 py-2.5 text-right ${s.statBox}`}>
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {t.statusBanner.blockedSummaryLabel}
              </div>
              <div className="mt-0.5 text-lg font-bold tabular-nums text-zinc-950 dark:text-zinc-50">
                {totalBlocked}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
