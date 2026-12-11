import { useEffect, useRef } from 'react';
import { ArrowRight, GitBranch, X } from 'lucide-react';
import type { Translations } from '../lib/i18n';
import {
  CATEGORY_TONE,
  formatClock,
  getOutcome,
  humanSentence,
  OUTCOME_PILL,
} from '../lib/ui';
import type { LogEntry } from '../types/siem';

interface AttackJourneyPanelProps {
  t: Translations;
  traceId: string;
  steps: LogEntry[];
  loading: boolean;
  onSelectStep: (log: LogEntry) => void;
  onClose: () => void;
}

export function AttackJourneyPanel({
  t,
  traceId,
  steps,
  loading,
  onSelectStep,
  onClose,
}: AttackJourneyPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [traceId]);

  const ordered = [...steps].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  // Deduplicated ordered service chain: e.g. edge-gateway -> auth-service -> postgres-api
  const serviceChain: string[] = [];
  for (const step of ordered) {
    if (serviceChain[serviceChain.length - 1] !== step.source) {
      serviceChain.push(step.source);
    }
  }

  const firstTs = ordered[0] ? new Date(ordered[0].created_at).getTime() : 0;
  const lastTs = ordered[ordered.length - 1]
    ? new Date(ordered[ordered.length - 1].created_at).getTime()
    : 0;
  const durationMs = Math.max(0, lastTs - firstTs);
  const blockedCount = ordered.filter((s) => s.is_anomaly).length;
  const originIp = ordered[0]?.ip_address ?? '—';

  return (
    <div
      ref={panelRef}
      className="animate-row-enter border-b border-line bg-paper/85 p-5 sm:p-6"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <GitBranch className="h-4 w-4 text-indigo-500" />
            <h3 className="text-sm font-bold text-ink">{t.journey.title}</h3>
            <span className="rounded-full border border-line bg-card px-2.5 py-0.5 font-mono text-[11px] font-medium text-ink-2">
              {traceId}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-2">
            {t.journey.summary(ordered.length, blockedCount, originIp, durationMs)}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-3 py-1.5 text-xs font-medium text-ink-2 transition hover:border-ink-3 hover:text-ink"
        >
          <X className="h-3.5 w-3.5" />
          <span>{t.activity.clearJourney}</span>
        </button>
      </div>

      {/* Cross-Service Flow Strip */}
      {serviceChain.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-2xl border border-line bg-card px-3.5 py-2.5">
          <span className="mr-1 text-[11px] font-medium text-ink-3">
            {t.journey.servicesLabel}:
          </span>
          {serviceChain.map((svc, idx) => (
            <span key={`${svc}-${idx}`} className="inline-flex items-center gap-1.5">
              <span className="rounded-lg border border-line bg-paper px-2.5 py-1 font-mono text-[11px] font-semibold text-ink">
                {svc}
              </span>
              {idx < serviceChain.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-ink-3" />
              )}
            </span>
          ))}
        </div>
      )}

      {/* Chronological Vertical Timeline */}
      <div className="mt-4">
        {loading && ordered.length === 0 ? (
          <p className="py-4 text-xs text-ink-3">{t.journey.loading}</p>
        ) : ordered.length === 0 ? (
          <p className="py-4 text-xs text-ink-3">{t.journey.empty}</p>
        ) : (
          <ol className="relative space-y-2.5 pl-5 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-line">
            {ordered.map((step, idx) => {
              const tone = CATEGORY_TONE[step.threat_category];
              const outcome = getOutcome(step);
              const offsetMs = Math.max(0, new Date(step.created_at).getTime() - firstTs);

              return (
                <li key={step.id} className="relative">
                  {/* Diamond timeline node */}
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[18px] top-3.5 h-2.5 w-2.5 rotate-45 ring-4 ring-paper ${tone.dot}`}
                  />

                  <button
                    type="button"
                    onClick={() => onSelectStep(step)}
                    className="flex w-full flex-col gap-1.5 rounded-2xl border border-line bg-card px-4 py-3 text-left transition hover:border-ink-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] font-bold text-ink-3">
                          #{idx + 1}
                        </span>
                        <span className="rounded-md bg-paper px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                          {step.source}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${OUTCOME_PILL[outcome]}`}
                        >
                          {t.activity.outcomes[outcome]}
                        </span>
                      </div>

                      <span className="font-mono text-[10px] text-ink-3">
                        {formatClock(step.created_at)}
                        {idx > 0 ? ` (+${offsetMs}ms)` : ''}
                      </span>
                    </div>

                    <p className="text-xs font-semibold text-ink">
                      {humanSentence(t, step)}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-ink-3">
                      <span>
                        {step.method} {step.path}
                      </span>
                      <span>·</span>
                      <span>HTTP {step.status_code}</span>
                      <span>·</span>
                      <span>{step.latency_ms}ms</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
