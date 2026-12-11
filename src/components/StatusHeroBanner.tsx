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

function getReason(t: Translations, category: ThreatCategory): string {
  switch (category) {
    case 'sqli':
      return t.hero.reasons.sqli;
    case 'brute_force':
      return t.hero.reasons.bruteForce;
    case 'error_spike':
      return t.hero.reasons.errorSpike;
    case 'novel_anomaly':
      return t.hero.reasons.novel;
    default:
      return t.hero.reasons.suspicious;
  }
}

export function StatusHeroBanner({
  t,
  logs,
  rulesTampered,
  onOpenRules,
}: StatusHeroBannerProps) {
  const recentWindow = logs.slice(0, 6);
  const latestEvent = logs[0] ?? null;
  const recentAnomalies = recentWindow.filter((l) => l.is_anomaly);
  const latestAnomaly = recentAnomalies[0] ?? null;

  const latestBurstIsClean =
    recentWindow.length > 0 &&
    latestEvent !== null &&
    !latestEvent.is_anomaly &&
    recentWindow.slice(0, 4).every((l) => !l.is_anomaly);

  let level: BannerLevel = 'protected';
  let badge = t.hero.protectedBadge;
  let title = t.hero.protectedTitle;
  let description = t.hero.protectedText;
  let advice = t.hero.protectedAdvice;

  if (rulesTampered) {
    level = 'danger';
    badge = t.hero.tamperedBadge;
    title = t.hero.tamperedTitle;
    description = t.hero.tamperedText;
    advice = '';
  } else if (!latestBurstIsClean && latestAnomaly) {
    const isCritical =
      latestAnomaly.severity === 'critical' ||
      latestAnomaly.threat_category === 'sqli' ||
      latestAnomaly.threat_category === 'brute_force';
    level = isCritical ? 'danger' : 'warning';
    badge = isCritical ? t.hero.attackBadge : t.hero.cautionBadge;
    title = t.hero.alertTitle;
    description = getReason(t, latestAnomaly.threat_category);
    advice = isCritical ? t.hero.alertAdvice : t.hero.watchAdvice;
  }

  const totalReviewed = logs.length;
  const totalBlocked = logs.filter((l) => l.is_anomaly).length;
  const totalLearned = logs.filter((l) => l.is_anomaly && l.is_novel_threat).length;

  const palette: Record<
    BannerLevel,
    {
      ring: string;
      accentBar: string;
      iconBg: string;
      pill: string;
      dot: string;
    }
  > = {
    protected: {
      ring: 'border-emerald-600/25 dark:border-emerald-500/25',
      accentBar: 'bg-emerald-500',
      iconBg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
      pill: 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300',
      dot: 'bg-emerald-500',
    },
    warning: {
      ring: 'border-amber-500/35 dark:border-amber-500/30',
      accentBar: 'bg-amber-500',
      iconBg: 'bg-amber-500/18 text-amber-800 dark:text-amber-300',
      pill: 'bg-amber-500/15 text-amber-900 dark:text-amber-200',
      dot: 'bg-amber-500 animate-pulse',
    },
    danger: {
      ring: 'border-rose-500/35 dark:border-rose-500/35',
      accentBar: 'bg-rose-500',
      iconBg: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
      pill: 'bg-rose-500/14 text-rose-800 dark:text-rose-300',
      dot: 'bg-rose-500 animate-pulse',
    },
  };

  const p = palette[level];

  return (
    <section
      aria-live="polite"
      className={`relative overflow-hidden rounded-3xl border bg-card p-6 shadow-xs transition-all duration-300 sm:p-8 ${p.ring}`}
    >
      {/* Harlequin colored diamonds fading gently from the right */}
      <div
        aria-hidden="true"
        className="harlequin-hero pointer-events-none absolute inset-0"
      />
      {/* Left traffic-light accent bar */}
      <div
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1.5 ${p.accentBar}`}
      />

      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4 sm:gap-5">
          <div
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${p.iconBg}`}
          >
            {rulesTampered ? (
              <ShieldOff className="h-7 w-7" />
            ) : level === 'protected' ? (
              <ShieldCheck className="h-7 w-7" />
            ) : (
              <ShieldAlert className="h-7 w-7" />
            )}
          </div>

          <div className="max-w-2xl space-y-2">
            <span
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${p.pill}`}
            >
              <span className={`h-2 w-2 rounded-full ${p.dot}`} />
              {badge}
            </span>

            <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {title}
            </h1>

            <p className="text-sm leading-relaxed text-ink-2 sm:text-base">
              {description}
              {advice ? <span className="ml-1.5 font-medium text-ink">{advice}</span> : null}
            </p>
          </div>
        </div>

        {/* Right: Quick restore CTA when tampered, or 3 plain-language counters */}
        <div className="relative shrink-0">
          {rulesTampered && onOpenRules ? (
            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-500"
            >
              {t.hero.restoreRules}
            </button>
          ) : (
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <StatChip
                label={t.hero.statReviewed}
                value={totalReviewed}
                diamond="bg-emerald-500"
              />
              <StatChip
                label={t.hero.statBlocked}
                value={totalBlocked}
                diamond="bg-rose-500"
                highlight={totalBlocked > 0}
              />
              <StatChip
                label={t.hero.statLearned}
                value={totalLearned}
                diamond="bg-indigo-500"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function StatChip({
  label,
  value,
  diamond,
  highlight = false,
}: {
  label: string;
  value: number;
  diamond: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-line bg-paper/85 px-3.5 py-3 backdrop-blur-xs sm:min-w-[116px]">
      <div className="flex items-center gap-1.5">
        <span className={`h-2 w-2 shrink-0 rotate-45 ${diamond}`} aria-hidden="true" />
        <span className="truncate text-[11px] font-medium text-ink-3">{label}</span>
      </div>
      <div
        className={`mt-1 text-2xl font-extrabold tabular-nums ${
          highlight ? 'text-rose-600 dark:text-rose-400' : 'text-ink'
        }`}
      >
        {value}
      </div>
    </div>
  );
}
