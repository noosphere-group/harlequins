import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { AlertsPanel } from './components/AlertsPanel';
import { HeaderBar, type ConnectionStatus } from './components/HeaderBar';
import { LogStreamTable } from './components/LogStreamTable';
import { MetricsOverview } from './components/MetricsOverview';
import { translations, type Language, type ThemeMode } from './lib/i18n';
import {
  computeWindowMetrics,
  createInitialDemoLogs,
  generateScenarioInputs,
  processSimulatedLogs,
  type SimulationScenario,
} from './lib/simulator';
import {
  ingestEndpointUrl,
  isSupabaseConfigured,
  supabase,
  supabaseAnonKey,
} from './lib/supabase';
import type { IngestResponse, LogEntry, LogWindowMetric } from './types/siem';

const THEME_STORAGE_KEY = 'harlequins-theme';
const LANG_STORAGE_KEY = 'harlequins-lang';

function readInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function readInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'es' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'es';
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
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [lang, setLang] = useState<Language>(readInitialLanguage);
  const [logs, setLogs] = useState<LogEntry[]>(() =>
    isSupabaseConfigured ? [] : createInitialDemoLogs()
  );
  const [remoteMetrics, setRemoteMetrics] = useState<LogWindowMetric[] | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(() =>
    isSupabaseConfigured ? 'connecting' : 'demo'
  );
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [activeScenario, setActiveScenario] = useState<SimulationScenario | null>(null);
  const [lastBatch, setLastBatch] = useState<{ count: number; anomalies: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const t = translations[lang];

  // Sync Tailwind v4 `.dark` class on <html> + persist
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Sync HTML lang attribute + persist
  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const fetchRemoteWindowMetrics = useCallback(async () => {
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from('log_window_metrics')
        .select('*')
        .order('bucket', { ascending: true })
        .limit(24);
      if (!error && Array.isArray(data) && data.length > 0) {
        setRemoteMetrics(data as LogWindowMetric[]);
      }
    } catch {
      // Fallback smoothly to local SQL window calculation
    }
  }, []);

  // Load initial logs and subscribe to Supabase Realtime when configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setConnectionStatus('demo');
      return;
    }

    let cancelled = false;
    const client = supabase;

    const loadInitial = async () => {
      setConnectionStatus('connecting');
      const { data, error } = await client
        .from('logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(120);

      if (cancelled) return;
      if (error) {
        setErrorMsg(error.message);
        setConnectionStatus('error');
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
      .subscribe((status) => {
        if (cancelled) return;
        if (status === 'SUBSCRIBED') {
          setConnectionStatus('live');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnectionStatus('error');
        }
      });

    return () => {
      cancelled = true;
      void client.removeChannel(channel);
    };
  }, [fetchRemoteWindowMetrics]);

  const metrics = useMemo(() => {
    if (isSupabaseConfigured && remoteMetrics && remoteMetrics.length > 0) {
      return remoteMetrics;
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
          const result = processSimulatedLogs(inputs, prev);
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
        setErrorMsg(`${t.statusBar.ingestError}: ${msg}`);
      } finally {
        setActiveScenario(null);
      }
    },
    [fetchRemoteWindowMetrics, t.statusBar.ingestError]
  );

  const handleResetDemo = useCallback(() => {
    if (isSupabaseConfigured) return;
    setLogs(createInitialDemoLogs());
    setSelectedLogId(null);
    setLastBatch(null);
    setErrorMsg(null);
  }, []);

  return (
    <div className="harlequin-bg min-h-screen bg-zinc-50 text-zinc-950 transition-colors dark:bg-[#09090b] dark:text-zinc-100">
      <HeaderBar
        t={t}
        lang={lang}
        onChangeLang={setLang}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        isLive={isSupabaseConfigured}
        connectionStatus={connectionStatus}
        ingestEndpointUrl={ingestEndpointUrl}
        supabaseAnonKey={supabaseAnonKey}
        activeScenario={activeScenario}
        onSimulate={(scenario) => void handleSimulate(scenario)}
        onResetDemo={handleResetDemo}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {/* Compact Pipeline Status & Feedback Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-200/90 bg-white/80 px-3.5 py-2 font-mono text-[11px] text-zinc-600 dark:border-zinc-800/80 dark:bg-zinc-950/75 dark:text-zinc-400">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1" aria-hidden="true">
              <span className="h-1.5 w-1.5 rotate-45 bg-emerald-500" />
              <span className="h-1.5 w-1.5 rotate-45 bg-amber-500" />
              <span className="h-1.5 w-1.5 rotate-45 bg-rose-500" />
              <span className="h-1.5 w-1.5 rotate-45 bg-indigo-500" />
            </span>
            <span>{t.statusBar.pipelineLabel}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {lastBatch && (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t.statusBar.lastBatch(lastBatch.count, lastBatch.anomalies)}
              </span>
            )}
          </div>
        </div>

        {/* Dismissible Error Alert */}
        {errorMsg && (
          <div className="flex items-center justify-between gap-3 rounded-md border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 font-mono text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] hover:bg-rose-500/20"
            >
              <X className="h-3.5 w-3.5" />
              {t.statusBar.dismiss}
            </button>
          </div>
        )}

        {/* KPI Cards + Real-Time SQL Rolling Window Z-Score Chart */}
        <MetricsOverview t={t} logs={logs} metrics={metrics} />

        {/* Operational Grid: Log Stream + Inspector (8 cols) | Anomaly Alerts Feed (4 cols) */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <LogStreamTable
              t={t}
              logs={logs}
              selectedLog={selectedLog}
              onSelectLog={(log) => setSelectedLogId(log ? log.id : null)}
            />
          </div>
          <div className="xl:col-span-4">
            <AlertsPanel
              t={t}
              logs={logs}
              selectedLogId={selectedLogId}
              onSelectLog={(log) => setSelectedLogId(log.id)}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
