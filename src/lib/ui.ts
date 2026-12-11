import type { Translations } from './i18n';
import type { LogEntry, ThreatCategory } from '../types/siem';

export type Outcome = 'allowed' | 'rejected' | 'blocked' | 'watched';

export const CATEGORY_TONE: Record<ThreatCategory, { dot: string; soft: string; text: string }> = {
  normal: {
    dot: 'bg-emerald-500',
    soft: 'bg-emerald-500/12',
    text: 'text-emerald-700 dark:text-emerald-300',
  },
  sqli: {
    dot: 'bg-rose-500',
    soft: 'bg-rose-500/12',
    text: 'text-rose-700 dark:text-rose-300',
  },
  brute_force: {
    dot: 'bg-amber-500',
    soft: 'bg-amber-500/15',
    text: 'text-amber-800 dark:text-amber-300',
  },
  error_spike: {
    dot: 'bg-indigo-500',
    soft: 'bg-indigo-500/12',
    text: 'text-indigo-700 dark:text-indigo-300',
  },
  novel_anomaly: {
    dot: 'bg-violet-500',
    soft: 'bg-violet-500/12',
    text: 'text-violet-700 dark:text-violet-300',
  },
  suspicious: {
    dot: 'bg-amber-500',
    soft: 'bg-amber-500/15',
    text: 'text-amber-800 dark:text-amber-300',
  },
};

export const OUTCOME_PILL: Record<Outcome, string> = {
  allowed: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  rejected: 'bg-card-2 text-ink-2',
  blocked: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
  watched: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
};

export function getOutcome(log: LogEntry): Outcome {
  if (log.is_anomaly) {
    return log.threat_category === 'error_spike' ? 'watched' : 'blocked';
  }
  if (log.status_code >= 400) return 'rejected';
  return 'allowed';
}

export function simplifyPath(path: string): string {
  const base = (path || '/').split('?')[0];
  let decoded = base;
  try {
    decoded = decodeURIComponent(base);
  } catch {
    decoded = base;
  }
  return decoded.length > 38 ? `${decoded.slice(0, 37)}…` : decoded;
}

/** Plain-language title for an alert card. */
export function alertTitle(t: Translations, log: LogEntry): string {
  switch (log.threat_category) {
    case 'sqli':
      return t.alerts.titles.sqli;
    case 'brute_force':
      return t.alerts.titles.bruteForce;
    case 'error_spike':
      return t.alerts.titles.errorSpike;
    default:
      return log.is_novel_threat ? t.alerts.titles.novel : t.alerts.titles.known;
  }
}

/** Plain-language one-liner for the activity feed. */
export function humanSentence(t: Translations, log: LogEntry): string {
  if (log.is_anomaly) return alertTitle(t, log);
  const path = simplifyPath(log.path);
  if (log.status_code >= 500) return t.activity.serverError(path);
  if (log.status_code >= 400) return t.activity.rejectedVisit(path);
  return t.activity.normalVisit(path);
}

export function relativeTime(locale: string, iso: string, now: number): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.round((ts - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
  const abs = Math.abs(diffSec);
  if (abs < 60) return rtf.format(Math.min(0, diffSec), 'second');
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour');
  return rtf.format(Math.round(diffSec / 86400), 'day');
}

export function formatClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--:--';
  return d.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}
