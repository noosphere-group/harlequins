import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { AlertsPanel } from './components/AlertsPanel';
import { HeaderBar } from './components/HeaderBar';
import { LogStreamTable } from './components/LogStreamTable';
import { MetricsOverview } from './components/MetricsOverview';
import { MiniHarlequinAgent } from './components/MiniHarlequinAgent';
import { StatusHeroBanner } from './components/StatusHeroBanner';
import { TryShieldPanel } from './components/TryShieldPanel';
import {
  RulesVersioningPanel,
  type RuleVersionRecord,
  type RuleVersionStatus,
} from './components/RulesVersioningPanel';
import {
  translations,
  type Language,
  type LanguagePreference,
  type ThemePreference,
} from './lib/i18n';
import {
  computeWindowMetrics,
  createInitialDemoLogs,
  DEFAULT_HEALTHY_RULES,
  generateScenarioInputs,
  processSimulatedLogs,
  type RulesConfig,
  type SimulationScenario,
} from './lib/simulator';
import {
  ingestEndpointUrl,
  isSupabaseConfigured,
  rulesVersioningEndpointUrl,
  supabase,
  supabaseAnonKey,
} from './lib/supabase';
import type { IngestResponse, LogEntry, LogWindowMetric } from './types/siem';

const THEME_STORAGE_KEY = 'harlequins-theme';
const LANG_STORAGE_KEY = 'harlequins-lang';

function readInitialThemePref(): ThemePreference {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'system' || saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'system';
}

function readInitialLangPref(): LanguagePreference {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'auto' || saved === 'es' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

function resolveSystemTheme(): 'light' | 'dark' {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'dark';
}

function resolveBrowserLang(): Language {
  if (typeof navigator !== 'undefined' && navigator.language) {
    return navigator.language.toLowerCase().startsWith('en') ? 'en' : 'es';
  }
  return 'es';
}

function createInitialRuleVersions(): RuleVersionRecord[] {
  const now = Date.now();
  return [
    {
      version_id: 'ver_01j9h_healthy_v2',
      created_at: new Date(now - 3600_000).toISOString(),
      status: 'HEALTHY',
      summary: 'SQLi regex + 2m Brute Force + Z-Score ≥ 2.0σ enabled',
      rules: { ...DEFAULT_HEALTHY_RULES },
    },
    {
      version_id: 'ver_01j9h_healthy_v1',
      created_at: new Date(now - 86_400_000).toISOString(),
      status: 'HEALTHY',
      summary: 'Initial pgSIEM baseline ruleset (Z-Score ≥ 2.2σ)',
      rules: {
        sqli_enabled: true,
        brute_force_enabled: true,
        zscore_enabled: true,
        zscore_threshold: 2.2,
      },
    },
  ];
}

function normalizeRemoteRuleVersions(
  payload: unknown,
  fallbackVersions: RuleVersionRecord[]
): { versions: RuleVersionRecord[]; activeId: string | null } {
  if (!payload || typeof payload !== 'object') {
    return { versions: fallbackVersions, activeId: null };
  }
  const obj = payload as Record<string, unknown>;
  const rawList = Array.isArray(obj.versions)
    ? obj.versions
    : Array.isArray(obj.history)
      ? obj.history
      : null;

  if (!rawList || rawList.length === 0) {
    return { versions: fallbackVersions, activeId: null };
  }

  const mapped: RuleVersionRecord[] = rawList.map((item, idx) => {
    const rec = (item ?? {}) as Record<string, unknown>;
    const rawRules = (rec.rules ?? rec.config ?? {}) as Record<string, unknown>;
    const sqliEnabled =
      typeof rawRules.sqli_detection === 'boolean'
        ? rawRules.sqli_detection
        : typeof rawRules.sqli_enabled === 'boolean'
          ? rawRules.sqli_enabled
          : true;
    const zscoreEnabled =
      typeof rawRules.zscore_enabled === 'boolean'
        ? rawRules.zscore_enabled
        : !(rec.is_tampered === true);
    const bruteForceEnabled =
      typeof rawRules.brute_force_threshold === 'number'
        ? rawRules.brute_force_threshold > 0
        : typeof rawRules.brute_force_enabled === 'boolean'
          ? rawRules.brute_force_enabled
          : true;
    const zThreshold =
      typeof rawRules.z_score_threshold === 'number'
        ? rawRules.z_score_threshold
        : typeof rawRules.zscore_threshold === 'number'
          ? rawRules.zscore_threshold
          : 2.0;

    const statusFromApi = String(rec.status ?? '').toUpperCase();
    const status: RuleVersionStatus =
      rec.is_tampered === true ||
      statusFromApi === 'TAMPERED' ||
      !sqliEnabled ||
      !bruteForceEnabled ||
      !zscoreEnabled
        ? 'TAMPERED'
        : 'HEALTHY';

    return {
      version_id: String(rec.id ?? rec.version_id ?? `ver_remote_${idx + 1}`),
      created_at: String(rec.created_at ?? rec.updated_at ?? new Date().toISOString()),
      status,
      summary: String(
        rec.summary ??
          rec.version_label ??
          (status === 'TAMPERED'
            ? 'SQLi & Brute Force alerts disabled'
            : 'SQLi + Brute Force + Z-Score active')
      ),
      rules: {
        sqli_enabled: sqliEnabled,
        brute_force_enabled: bruteForceEnabled,
        zscore_enabled: zscoreEnabled,
        zscore_threshold: zThreshold,
      },
    };
  });

  const activeVersionObj =
    obj.active_version && typeof obj.active_version === 'object'
      ? (obj.active_version as Record<string, unknown>)
      : null;

  const activeId =
    typeof activeVersionObj?.id === 'string'
      ? activeVersionObj.id
      : typeof obj.active_version_id === 'string'
        ? obj.active_version_id
        : typeof obj.activeVersionId === 'string'
          ? obj.activeVersionId
          : mapped[0]?.version_id ?? null;

  return { versions: mapped, activeId };
}

function mergeLogs(existing: LogEntry[], incoming: LogEntry[]): LogEntry[] {
  const byId = new Map<string, LogEntry>();
  for (const item of existing) {
    byId.set(item.id, item);
  }
  for (const item of incoming) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values())
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 200);
}

export default function App() {
  const [themePref, setThemePref] = useState<ThemePreference>(readInitialThemePref);
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(resolveSystemTheme);
  const [langPref, setLangPref] = useState<LanguagePreference>(readInitialLangPref);
  const [logs, setLogs] = useState<LogEntry[]>(() =>
    isSupabaseConfigured ? [] : createInitialDemoLogs()
  );
  const [remoteMetrics, setRemoteMetrics] = useState<LogWindowMetric[] | null>(null);
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [activeTraceId, setActiveTraceId] = useState<string | null>(null);
  const [traceSteps, setTraceSteps] = useState<LogEntry[]>([]);
  const [traceLoading, setTraceLoading] = useState(false);
  const [activeScenario, setActiveScenario] = useState<SimulationScenario | null>(null);
  const [lastBatch, setLastBatch] = useState<{ count: number; anomalies: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // LW16 Day 1: Storage Versioning (rules.json) state
  const [rulesOpen, setRulesOpen] = useState(false);
  const [ruleVersions, setRuleVersions] = useState<RuleVersionRecord[]>(createInitialRuleVersions);
  const [activeRuleVersionId, setActiveRuleVersionId] = useState<string>(
    () => createInitialRuleVersions()[0].version_id
  );
  const [rulesBusyAction, setRulesBusyAction] = useState<'tamper' | string | null>(null);
  const [rulesErrorMsg, setRulesErrorMsg] = useState<string | null>(null);

  const activeRuleVersion = useMemo(
    () =>
      ruleVersions.find((v) => v.version_id === activeRuleVersionId) ?? ruleVersions[0],
    [ruleVersions, activeRuleVersionId]
  );
  const activeRules: RulesConfig = activeRuleVersion?.rules ?? DEFAULT_HEALTHY_RULES;
  const rulesTampered = activeRuleVersion?.status === 'TAMPERED';

  const effectiveTheme = themePref === 'system' ? systemTheme : themePref;
  const lang: Language = langPref === 'auto' ? resolveBrowserLang() : langPref;
  const t = translations[lang];

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Sync Tailwind v4 `.dark` class on <html> + persist
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', effectiveTheme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themePref);
    } catch {
      // ignore
    }
  }, [effectiveTheme, themePref]);

  // Sync HTML lang attribute + persist
  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, langPref);
    } catch {
      // ignore
    }
  }, [lang, langPref]);

  const fetchRemoteWindowMetrics = useCallback(async () => {
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from('log_metrics_window')
        .select('*')
        .order('bucket', { ascending: false })
        .limit(90);
      if (!error && Array.isArray(data) && data.length > 0) {
        const normalized: LogWindowMetric[] = data
          .slice()
          .reverse()
          .map((row) => ({
            bucket: String(row.bucket),
            total_logs: Number(row.total_logs ?? 0),
            error_logs: Number(row.error_logs ?? 0),
            error_rate: Number(row.error_rate ?? 0),
            rolling_avg_error_rate: Number(row.rolling_avg_error_rate ?? 0),
            rolling_stddev_error_rate: Number(row.rolling_stddev_error_rate ?? 0),
            z_score: Number(row.z_score ?? 0),
            is_spike: Boolean(row.is_spike),
          }));
        setRemoteMetrics(normalized);
      }
    } catch {
      // Fallback smoothly to local SQL window calculation
    }
  }, []);

  // Fetch full correlated attack journey via LW16 Connected Logs SQL RPC
  useEffect(() => {
    if (!activeTraceId) {
      setTraceSteps([]);
      setTraceLoading(false);
      return;
    }

    // Immediate local preview from in-memory logs
    const localMatches = logs.filter((l) => l.trace_id === activeTraceId);
    setTraceSteps(localMatches);

    if (!isSupabaseConfigured || !supabase) return;

    let cancelled = false;
    setTraceLoading(true);
    void (async () => {
      try {
        const { data, error } = await supabase.rpc('get_correlated_trace', {
          p_trace_id: activeTraceId,
        });
        if (!cancelled && !error && Array.isArray(data) && data.length > 0) {
          setTraceSteps(data as LogEntry[]);
        }
      } catch {
        // Keep local matches
      } finally {
        if (!cancelled) setTraceLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTraceId, logs]);

  // Load initial logs and subscribe to Supabase Realtime when configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return;
    }

    let cancelled = false;
    const client = supabase;

    const loadInitial = async () => {
      const { data, error } = await client
        .from('logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(120);

      if (cancelled) return;
      if (error) {
        setErrorMsg(error.message);
      } else if (Array.isArray(data)) {
        setLogs(data as LogEntry[]);
      }
      await fetchRemoteWindowMetrics();
    };

    void loadInitial();

    const channel = client
      .channel('pgsiem-logs-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'logs' },
        (payload) => {
          const newEntry = payload.new as LogEntry;
          setLogs((prev) => mergeLogs(prev, [newEntry]));
          void fetchRemoteWindowMetrics();
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'logs' },
        (payload) => {
          const updatedEntry = payload.new as LogEntry;
          setLogs((prev) => mergeLogs(prev, [updatedEntry]));
          void fetchRemoteWindowMetrics();
        }
      )
      .subscribe();

    const pollId = window.setInterval(() => {
      if (!cancelled) {
        void fetchRemoteWindowMetrics();
      }
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(pollId);
      void client.removeChannel(channel);
    };
  }, [fetchRemoteWindowMetrics]);

  const metrics = useMemo(() => {
    if (
      isSupabaseConfigured &&
      remoteMetrics &&
      remoteMetrics.length > 0 &&
      remoteMetrics.some((m) => m.total_logs > 0)
    ) {
      // Trim leading empty buckets so active spikes stay clearly visible across the chart
      const firstActive = remoteMetrics.findIndex((m) => m.total_logs > 0);
      const startIdx = Math.max(0, Math.min(firstActive - 2, remoteMetrics.length - 24));
      return remoteMetrics.slice(startIdx);
    }
    return computeWindowMetrics(logs);
  }, [logs, remoteMetrics]);

  const selectedLog = useMemo(
    () => logs.find((l) => l.id === selectedLogId) ?? null,
    [logs, selectedLogId]
  );

  const handleSimulate = useCallback(
    async (scenario: SimulationScenario) => {
      setActiveScenario(scenario);
      setErrorMsg(null);
      const inputs = generateScenarioInputs(scenario);

      if (!isSupabaseConfigured) {
        await new Promise((resolve) => setTimeout(resolve, 140));
        setLogs((prev) => {
          const result = processSimulatedLogs(inputs, prev, activeRules);
          setLastBatch({
            count: result.ingested,
            anomalies: result.anomalies_detected,
          });
          return mergeLogs(prev, result.logs);
        });
        setActiveScenario(null);
        return;
      }

      try {
        const res = await fetch(ingestEndpointUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${supabaseAnonKey}`,
            apikey: supabaseAnonKey,
          },
          body: JSON.stringify({ logs: inputs }),
        });

        if (!res.ok) {
          const bodyText = await res.text();
          throw new Error(`HTTP ${res.status}: ${bodyText || res.statusText}`);
        }

        const data = (await res.json()) as Partial<IngestResponse>;
        if (Array.isArray(data.logs) && data.logs.length > 0) {
          setLogs((prev) => mergeLogs(prev, data.logs as LogEntry[]));
        }
        setLastBatch({
          count: data.ingested ?? inputs.length,
          anomalies: data.anomalies_detected ?? 0,
        });
        void fetchRemoteWindowMetrics();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMsg(`${t.footer.ingestError}: ${msg}`);
      } finally {
        setActiveScenario(null);
      }
    },
    [activeRules, fetchRemoteWindowMetrics, t.footer.ingestError]
  );

  // Sync Storage Versioning history when panel opens in Live mode
  useEffect(() => {
    if (!isSupabaseConfigured || !rulesOpen) return;
    let cancelled = false;
    const loadRulesVersions = async () => {
      try {
        const res = await fetch(rulesVersioningEndpointUrl, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${supabaseAnonKey}`,
            apikey: supabaseAnonKey,
          },
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as unknown;
        if (cancelled) return;
        let nextActiveId: string | null = null;
        setRuleVersions((prev) => {
          const normalized = normalizeRemoteRuleVersions(json, prev);
          nextActiveId = normalized.activeId;
          return normalized.versions;
        });
        if (nextActiveId) {
          setActiveRuleVersionId(nextActiveId);
        }
      } catch {
        // Keep current snapshot on network failure
      }
    };
    void loadRulesVersions();
    return () => {
      cancelled = true;
    };
  }, [rulesOpen]);

  const handleSimulateTampering = useCallback(async () => {
    setRulesBusyAction('tamper');
    setRulesErrorMsg(null);

    const tamperedRules: RulesConfig = {
      sqli_enabled: false,
      brute_force_enabled: true,
      zscore_enabled: false,
      zscore_threshold: 99.0,
    };

    if (!isSupabaseConfigured) {
      await new Promise((resolve) => setTimeout(resolve, 140));
      const newVerId = `ver_tamp_${Math.floor(Math.random() * 0xfffff)
        .toString(16)
        .padStart(5, '0')}`;
      const tamperedRecord: RuleVersionRecord = {
        version_id: newVerId,
        created_at: new Date().toISOString(),
        status: 'TAMPERED',
        summary: 'sqli_enabled=false, zscore_enabled=false (alerts disabled)',
        rules: tamperedRules,
      };
      setRuleVersions((prev) => [tamperedRecord, ...prev]);
      setActiveRuleVersionId(newVerId);
      setRulesBusyAction(null);
      return;
    }

    try {
      const res = await fetch(rulesVersioningEndpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${supabaseAnonKey}`,
          apikey: supabaseAnonKey,
        },
        body: JSON.stringify({ action: 'tamper' }),
      });
      if (!res.ok) {
        const bodyText = await res.text();
        throw new Error(`HTTP ${res.status}: ${bodyText || res.statusText}`);
      }
      const json = (await res.json()) as unknown;
      const normalized = normalizeRemoteRuleVersions(json, ruleVersions);
      setRuleVersions(normalized.versions);
      if (normalized.activeId) {
        setActiveRuleVersionId(normalized.activeId);
      }
    } catch (err) {
      setRulesErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setRulesBusyAction(null);
    }
  }, [ruleVersions]);

  const handleRollbackRules = useCallback(
    async (versionId: string) => {
      setRulesBusyAction(versionId);
      setRulesErrorMsg(null);

      if (!isSupabaseConfigured) {
        await new Promise((resolve) => setTimeout(resolve, 140));
        setActiveRuleVersionId(versionId);
        setRulesBusyAction(null);
        return;
      }

      try {
        const res = await fetch(rulesVersioningEndpointUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${supabaseAnonKey}`,
            apikey: supabaseAnonKey,
          },
          body: JSON.stringify({ action: 'rollback', version_id: versionId }),
        });
        if (!res.ok) {
          const bodyText = await res.text();
          throw new Error(`HTTP ${res.status}: ${bodyText || res.statusText}`);
        }
        const json = (await res.json()) as unknown;
        const normalized = normalizeRemoteRuleVersions(json, ruleVersions);
        setRuleVersions(normalized.versions);
        setActiveRuleVersionId(normalized.activeId ?? versionId);
      } catch (err) {
        setRulesErrorMsg(err instanceof Error ? err.message : String(err));
      } finally {
        setRulesBusyAction(null);
      }
    },
    [ruleVersions]
  );

  const handleResetDemo = useCallback(() => {
    if (isSupabaseConfigured) return;
    setLogs(createInitialDemoLogs());
    setSelectedLogId(null);
    setActiveTraceId(null);
    setLastBatch(null);
    setErrorMsg(null);
    const initialRules = createInitialRuleVersions();
    setRuleVersions(initialRules);
    setActiveRuleVersionId(initialRules[0].version_id);
    setRulesErrorMsg(null);
  }, []);

  return (
    <div className="harlequin-bg min-h-screen text-ink transition-colors">
      <HeaderBar
        t={t}
        langPref={langPref}
        onChangeLang={setLangPref}
        themePref={themePref}
        onChangeTheme={setThemePref}
        isLive={isSupabaseConfigured}
        ingestEndpointUrl={ingestEndpointUrl}
        supabaseAnonKey={supabaseAnonKey}
        onResetDemo={handleResetDemo}
        rulesOpen={rulesOpen}
        rulesTampered={rulesTampered}
        onToggleRules={() => setRulesOpen((prev) => !prev)}
      />

      <main className="mx-auto max-w-[1160px] space-y-7 px-4 py-7 sm:px-6 sm:py-9">
        {/* LW16 Day 1: Storage Versioning rules.json Rollback Panel */}
        <RulesVersioningPanel
          t={t}
          open={rulesOpen}
          onClose={() => setRulesOpen(false)}
          activeVersionId={activeRuleVersionId}
          versions={ruleVersions}
          busyAction={rulesBusyAction}
          errorMsg={rulesErrorMsg}
          onSimulateTampering={() => void handleSimulateTampering()}
          onRollback={(versionId) => void handleRollbackRules(versionId)}
        />

        {/* Traffic-Light Hero Status Banner */}
        <StatusHeroBanner
          t={t}
          logs={logs}
          rulesTampered={rulesTampered}
          onOpenRules={() => setRulesOpen(true)}
        />

        {/* Guided 4-Card "Test the shield live" Bar */}
        <TryShieldPanel
          t={t}
          activeScenario={activeScenario}
          lastBatch={lastBatch}
          onSimulate={(scenario) => void handleSimulate(scenario)}
        />

        {/* Dismissible Error Alert */}
        {errorMsg && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold hover:bg-rose-500/20"
            >
              <X className="h-3.5 w-3.5" />
              {t.footer.dismiss}
            </button>
          </div>
        )}

        {/* Simplified Real-Time Risk Chart */}
        <MetricsOverview t={t} logs={logs} metrics={metrics} />

        {/* Operational Grid: Stopped Attacks (5 cols) | Live Activity (7 cols) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <AlertsPanel
              t={t}
              logs={logs}
              selectedLogId={selectedLogId}
              onSelectLog={(log) => setSelectedLogId(log.id)}
              activeTraceId={activeTraceId}
              onSelectTrace={(traceId) =>
                setActiveTraceId((prev) => (prev === traceId ? null : traceId))
              }
            />
          </div>
          <div className="lg:col-span-7">
            <LogStreamTable
              t={t}
              logs={logs}
              selectedLog={selectedLog}
              onSelectLog={(log) => setSelectedLogId(log ? log.id : null)}
              activeTraceId={activeTraceId}
              onSelectTrace={setActiveTraceId}
              traceSteps={traceSteps}
              traceLoading={traceLoading}
            />
          </div>
        </div>

        {/* Simple 3-step "How it works" explanation */}
        <section className="rounded-3xl border border-line bg-card/85 p-6">
          <h2 className="text-base font-bold text-ink">{t.howItWorks.title}</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {t.howItWorks.steps.map((step, i) => {
              const diamonds = ['bg-emerald-500', 'bg-amber-500', 'bg-rose-500'];
              return (
                <div
                  key={step.title}
                  className="rounded-2xl border border-line bg-paper/70 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-ink">
                      <span className={`h-2.5 w-2.5 rotate-45 ${diamonds[i]}`} />
                      {i + 1}. {step.title}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-ink-2">{step.text}</p>
                  <p className="mt-3 font-mono text-[10px] font-semibold text-ink-3">
                    {step.tag}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Clean Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 px-1 pb-6 text-xs text-ink-3">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1" aria-hidden="true">
              <span className="h-1.5 w-1.5 rotate-45 bg-emerald-500" />
              <span className="h-1.5 w-1.5 rotate-45 bg-amber-500" />
              <span className="h-1.5 w-1.5 rotate-45 bg-rose-500" />
              <span className="h-1.5 w-1.5 rotate-45 bg-indigo-500" />
            </span>
            <span>{t.footer.poweredBy}</span>
          </div>
        </footer>
      </main>

      {/* Pixel-Art Mini Harlequin OpenAI Companion with Prompt-Injection Shield */}
      <MiniHarlequinAgent
        t={t}
        lang={lang}
        logs={logs}
        rulesTampered={rulesTampered}
      />
    </div>
  );
}
