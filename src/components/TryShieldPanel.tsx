import { CheckCircle2, Database, Flame, KeyRound, Users } from 'lucide-react';
import type { Translations } from '../lib/i18n';
import type { SimulationScenario } from '../lib/simulator';

interface TryShieldPanelProps {
  t: Translations;
  activeScenario: SimulationScenario | null;
  lastBatch: { count: number; anomalies: number } | null;
  onSimulate: (scenario: SimulationScenario) => void;
}

const SCENARIOS: Array<{
  key: SimulationScenario;
  icon: typeof Users;
  diamond: string;
  hoverBorder: string;
  iconBg: string;
  tagClass: string;
}> = [
  {
    key: 'normal',
    icon: Users,
    diamond: 'bg-emerald-500',
    hoverBorder: 'hover:border-emerald-500/50',
    iconBg: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
    tagClass: 'text-emerald-700 dark:text-emerald-300',
  },
  {
    key: 'brute_force',
    icon: KeyRound,
    diamond: 'bg-amber-500',
    hoverBorder: 'hover:border-amber-500/50',
    iconBg: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
    tagClass: 'text-amber-800 dark:text-amber-300',
  },
  {
    key: 'sqli',
    icon: Database,
    diamond: 'bg-rose-500',
    hoverBorder: 'hover:border-rose-500/50',
    iconBg: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
    tagClass: 'text-rose-700 dark:text-rose-300',
  },
  {
    key: 'error_spike',
    icon: Flame,
    diamond: 'bg-indigo-500',
    hoverBorder: 'hover:border-indigo-500/50',
    iconBg: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
    tagClass: 'text-indigo-700 dark:text-indigo-300',
  },
];

export function TryShieldPanel({
  t,
  activeScenario,
  lastBatch,
  onSimulate,
}: TryShieldPanelProps) {
  const isBusy = activeScenario !== null;

  return (
    <section className="space-y-3.5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1" aria-hidden="true">
              <span className="h-2 w-2 rotate-45 bg-emerald-500" />
              <span className="h-2 w-2 rotate-45 bg-amber-500" />
              <span className="h-2 w-2 rotate-45 bg-rose-500" />
              <span className="h-2 w-2 rotate-45 bg-indigo-500" />
            </span>
            <h2 className="text-base font-bold tracking-tight text-ink sm:text-lg">
              {t.tryIt.title}
            </h2>
          </div>
          <p className="mt-0.5 text-sm text-ink-2">{t.tryIt.subtitle}</p>
        </div>

        {lastBatch && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t.tryIt.result(lastBatch.count, lastBatch.anomalies)}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SCENARIOS.map(({ key, icon: Icon, diamond, hoverBorder, iconBg, tagClass }) => {
          const copy = t.tryIt.scenarios[key];
          const isSending = activeScenario === key;

          return (
            <button
              key={key}
              type="button"
              disabled={isBusy}
              onClick={() => onSimulate(key)}
              className={`group relative flex flex-col items-start rounded-2xl border border-line bg-card p-4 text-left transition duration-150 hover:-translate-y-0.5 hover:bg-card-2/50 disabled:cursor-not-allowed disabled:opacity-55 ${hoverBorder}`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition group-hover:scale-105 ${iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rotate-45 rounded-[1px] ${diamond}`}
                />
              </div>

              <h3 className="mt-3 text-sm font-bold text-ink">
                {isSending ? t.tryIt.sending : copy.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-2">{copy.text}</p>
              <span className={`mt-3 text-[11px] font-semibold ${tagClass}`}>{copy.tag}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
