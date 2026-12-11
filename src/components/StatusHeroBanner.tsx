import type { Translations } from '../lib/i18n';
import type { LogEntry, ThreatCategory } from '../types/siem';

interface StatusHeroBannerProps {
  t: Translations;
  logs: LogEntry[];
  rulesTampered: boolean;
  onOpenRules?: () => void;
}

type BannerLevel = 'protected' | 'warning' | 'danger';

function getIncidentCopy(
  t: Translations,
  category: ThreatCategory
): { headline: string; detail: string } {
  switch (category) {
    case 'sqli':
      return { headline: t.alerts.titles.sqli, detail: t.hero.reasons.sqli };
    case 'brute_force':
      return { headline: t.alerts.titles.bruteForce, detail: t.hero.reasons.bruteForce };
    case 'error_spike':
      return { headline: t.alerts.titles.errorSpike, detail: t.hero.reasons.errorSpike };
    case 'novel_anomaly':
      return { headline: t.alerts.titles.novel, detail: t.hero.reasons.novel };
    default:
      return { headline: t.hero.alertTitle, detail: t.hero.reasons.suspicious };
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
  let statusLabel = t.hero.protectedBadge;
  let title = t.hero.protectedTitle;
  let description = t.hero.protectedText;

  if (rulesTampered) {
    level = 'danger';
    statusLabel = t.hero.tamperedBadge;
    title = t.hero.tamperedTitle;
    description = t.hero.tamperedText;
  } else if (!latestBurstIsClean && latestAnomaly) {
    const isCritical =
      latestAnomaly.severity === 'critical' ||
      latestAnomaly.threat_category === 'sqli' ||
      latestAnomaly.threat_category === 'brute_force';
    level = isCritical ? 'danger' : 'warning';
    statusLabel = isCritical ? t.hero.attackBadge : t.hero.cautionBadge;
    const copy = getIncidentCopy(t, latestAnomaly.threat_category);
    title = copy.headline;
    description = copy.detail;
  }

  const totalReviewed = logs.length;
  const totalBlocked = logs.filter((l) => l.is_anomaly).length;
  const totalLearned = logs.filter((l) => l.is_anomaly && l.is_novel_threat).length;

  const dotClass =
    level === 'protected'
      ? 'bg-emerald-500'
      : level === 'warning'
        ? 'bg-amber-500'
        : 'bg-rose-500';

  const statusTextClass =
    level === 'protected'
      ? 'text-emerald-700 dark:text-emerald-400'
      : level === 'warning'
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-rose-700 dark:text-rose-400';

  return (
    <section
      aria-live="polite"
      className="relative overflow-hidden rounded-3xl border border-line bg-card px-6 py-7 sm:px-8 sm:py-8"
    >
      {/* Subtle Harlequin diamond field fading into the right edge */}
      <div aria-hidden="true" className="harlequin-hero pointer-events-none absolute inset-0" />

      <div className="relative flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
        {/* Left: Calm editorial status */}
        <div className="max-w-xl space-y-2.5">
          <div className="inline-flex items-center gap-2">
            <span className={`h-2 w-2 rotate-45 ${dotClass}`} aria-hidden="true" />
            <span className={`text-xs font-semibold tracking-wide ${statusTextClass}`}>
              {statusLabel}
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px] sm:leading-tight">
            {title}
          </h1>

          <p className="text-sm leading-relaxed text-ink-2">{description}</p>

          {rulesTampered && onOpenRules && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenRules}
                className="inline-flex items-center rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
              >
                {t.hero.restoreRules}
              </button>
            </div>
          )}
        </div>

        {/* Right: Clean borderless architectural counters */}
        <div className="relative flex items-end gap-6 border-t border-line pt-5 sm:gap-9 lg:border-t-0 lg:pt-0">
          <MetricReadout label={t.hero.statReviewed} value={totalReviewed} />
          <span className="h-9 w-px bg-line" aria-hidden="true" />
          <MetricReadout
            label={t.hero.statBlocked}
            value={totalBlocked}
            accent={totalBlocked > 0 ? 'text-rose-600 dark:text-rose-400' : undefined}
          />
          <span className="h-9 w-px bg-line" aria-hidden="true" />
          <MetricReadout label={t.hero.statLearned} value={totalLearned} />
        </div>
      </div>
    </section>
  );
}

function MetricReadout({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: string;
}) {
  return (
    <div>
      <div className="text-[11px] font-medium text-ink-3">{label}</div>
      <div
        className={`mt-0.5 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl ${
          accent ?? 'text-ink'
        }`}
      >
        {value}
      </div>
    </div>
  );
}
