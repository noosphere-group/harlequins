import { useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  DatabaseZap,
  Flame,
  History,
  RotateCcw,
  ShieldAlert,
  Terminal,
  Waves,
  X,
} from 'lucide-react';
import type { Language, ThemeMode, Translations } from '../lib/i18n';
import { buildCurlCommand, type SimulationScenario } from '../lib/simulator';

export type ConnectionStatus = 'demo' | 'connecting' | 'live' | 'error';

interface HeaderBarProps {
  t: Translations;
  lang: Language;
  onChangeLang: (lang: Language) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isLive: boolean;
  connectionStatus: ConnectionStatus;
  ingestEndpointUrl: string;
  supabaseAnonKey: string;
  activeScenario: SimulationScenario | null;
  onSimulate: (scenario: SimulationScenario) => void;
  onResetDemo?: () => void;
  rulesOpen: boolean;
  rulesTampered: boolean;
  onToggleRules: () => void;
}

export function HarlequinLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Top Diamond — Emerald */}
      <path d="M16 2L22.5 8.5L16 15L9.5 8.5L16 2Z" fill="#10b981" />
      {/* Right Diamond — Indigo */}
      <path d="M23.5 9.5L30 16L23.5 22.5L17 16L23.5 9.5Z" fill="#6366f1" />
      {/* Bottom Diamond — Rose */}
      <path d="M16 17L22.5 23.5L16 30L9.5 23.5L16 17Z" fill="#f43f5e" />
      {/* Left Diamond — Amber */}
      <path d="M8.5 9.5L15 16L8.5 22.5L2 16L8.5 9.5Z" fill="#f59e0b" />
    </svg>
  );
}

export function HeaderBar({
  t,
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  isLive,
  connectionStatus,
  ingestEndpointUrl,
  supabaseAnonKey,
  activeScenario,
  onSimulate,
  onResetDemo,
  rulesOpen,
  rulesTampered,
  onToggleRules,
}: HeaderBarProps) {
  const [curlOpen, setCurlOpen] = useState(false);
  const [curlScenario, setCurlScenario] = useState<SimulationScenario>('sqli');
  const [copied, setCopied] = useState(false);

  const curlCommand = buildCurlCommand(ingestEndpointUrl, supabaseAnonKey, curlScenario);

  const handleCopyCurl = async () => {
    try {
      await navigator.clipboard.writeText(curlCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const statusBadge = (() => {
    if (!isLive) {
      return {
        label: t.brand.demoMode,
        hint: t.brand.demoInteractiveHint,
        dotClass: 'bg-amber-500',
        pillClass:
          'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
      };
    }
    if (connectionStatus === 'live') {
      return {
        label: t.brand.liveMode,
        hint: t.brand.realtimeConnected,
        dotClass: 'bg-emerald-500',
        pillClass:
          'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      };
    }
    return {
      label: t.brand.connecting,
      hint: t.brand.realtimeConnected,
      dotClass: 'bg-indigo-500 animate-pulse',
      pillClass:
        'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
    };
  })();

  const isBusy = activeScenario !== null;

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/90 bg-white/90 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090b]/90 transition-colors">
      {/* Subtle 4-color Harlequin hairline along the top edge */}
      <div className="grid h-[2px] w-full grid-cols-4">
        <div className="bg-emerald-500" />
        <div className="bg-amber-500" />
        <div className="bg-rose-500" />
        <div className="bg-indigo-500" />
      </div>

      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Brand Emblem + Wordmark + Status + Theme/Lang Switchers */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/90">
                <HarlequinLogo className="h-7 w-7" />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-lg">
                    {t.brand.name}
                  </h1>
                  <span className="inline-flex items-center rounded border border-zinc-300 bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                    {t.brand.productPill}
                  </span>
                  <span
                    title={statusBadge.hint}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider ${statusBadge.pillClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${statusBadge.dotClass}`} />
                    {statusBadge.label}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {t.brand.tagline}
                </p>
              </div>
            </div>

            {/* Mobile/Compact Right Utility Controls (also shown cleanly inline on desktop via lg:hidden / visible container) */}
            <div className="flex items-center gap-2 lg:hidden">
              <ThemeSquareSwitch theme={theme} onToggle={onToggleTheme} t={t} />
              <LanguageToggle lang={lang} onChange={onChangeLang} t={t} />
            </div>
          </div>

          {/* Right: Simulation Controls + cURL + Desktop Theme/Lang Switchers */}
          <div className="flex flex-wrap items-center gap-2">
            {/* 1. Normal Traffic */}
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onSimulate('normal')}
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
            >
              <Waves className="h-3.5 w-3.5 text-emerald-500" />
              <span>
                {activeScenario === 'normal' ? t.controls.sending : t.controls.sendNormal}
              </span>
            </button>

            {/* 2. Brute Force */}
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onSimulate('brute_force')}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-800 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
              <span>
                {activeScenario === 'brute_force'
                  ? t.controls.sending
                  : t.controls.simulateBruteForce}
              </span>
            </button>

            {/* 3. SQL Injection */}
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onSimulate('sqli')}
              className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
            >
              <DatabaseZap className="h-3.5 w-3.5 text-rose-500" />
              <span>
                {activeScenario === 'sqli'
                  ? t.controls.sending
                  : t.controls.simulateSqlInjection}
              </span>
            </button>

            {/* 4. 500 Spike */}
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onSimulate('error_spike')}
              className="inline-flex items-center gap-1.5 rounded-md border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-500/35 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20"
            >
              <Flame className="h-3.5 w-3.5 text-indigo-500" />
              <span>
                {activeScenario === 'error_spike'
                  ? t.controls.sending
                  : t.controls.simulateErrorSpike}
              </span>
            </button>

            {/* Rules Versioning Drawer Toggle (LW16 Day 1) */}
            <button
              type="button"
              onClick={onToggleRules}
              aria-expanded={rulesOpen}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-mono text-xs font-medium transition ${
                rulesTampered
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-700 hover:bg-rose-500/25 dark:text-rose-300'
                  : rulesOpen
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                    : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  rulesTampered ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'
                }`}
              />
              <History className="h-3.5 w-3.5" />
              <span>{t.controls.rulesButton}</span>
            </button>

            {/* cURL Drawer Toggle */}
            <button
              type="button"
              onClick={() => setCurlOpen((prev) => !prev)}
              aria-expanded={curlOpen}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-mono text-xs font-medium transition ${
                curlOpen
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                  : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
              }`}
            >
              <Terminal className="h-3.5 w-3.5" />
              <span>{t.controls.curlButton}</span>
            </button>

            {!isLive && onResetDemo && (
              <button
                type="button"
                onClick={onResetDemo}
                title={t.controls.resetDemo}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-xs text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">{t.controls.resetDemo}</span>
              </button>
            )}

            {/* Desktop Blanco/Negro Square Switcher + ES/EN Language Toggle */}
            <div className="hidden items-center gap-2 border-l border-zinc-200 pl-2.5 dark:border-zinc-800 lg:flex">
              <ThemeSquareSwitch theme={theme} onToggle={onToggleTheme} t={t} />
              <LanguageToggle lang={lang} onChange={onChangeLang} t={t} />
            </div>
          </div>
        </div>

        {/* Collapsible Copyable cURL Command Drawer */}
        {curlOpen && (
          <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50/95 p-3.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950/95">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-emerald-500" />
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
                    {t.curlDrawer.title}
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                  {t.curlDrawer.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['normal', t.curlDrawer.presetNormal],
                    ['sqli', t.curlDrawer.presetSqli],
                    ['brute_force', t.curlDrawer.presetBruteForce],
                    ['error_spike', t.curlDrawer.presetSpike],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCurlScenario(key)}
                    className={`rounded px-2 py-1 text-[11px] font-medium transition ${
                      curlScenario === key
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={handleCopyCurl}
                  className="ml-1 inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? t.curlDrawer.copied : t.curlDrawer.copy}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCurlOpen(false)}
                  aria-label={t.curlDrawer.close}
                  className="rounded p-1 text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-2.5 overflow-x-auto rounded-md border border-zinc-200 bg-white p-3 dark:border-zinc-800/90 dark:bg-[#050507]">
              <pre className="font-mono text-[11px] leading-relaxed text-zinc-800 dark:text-emerald-300/95">
                <code>{curlCommand}</code>
              </pre>
            </div>

            <p className="mt-2 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              {isLive ? t.curlDrawer.liveNote : t.curlDrawer.demoNote}
            </p>
          </div>
        )}
      </div>
    </header>
  );
}

/**
 * Minimalist tactile "cuadro de cambio" Blanco/Negro square switcher.
 * Displays an explicit split/inset monochrome square swatch reflecting active Light (Blanco) or Dark (Negro) mode.
 */
function ThemeSquareSwitch({
  theme,
  onToggle,
  t,
}: {
  theme: ThemeMode;
  onToggle: () => void;
  t: Translations;
}) {
  const isDark = theme === 'dark';
  const label = isDark ? t.controls.themeToggleLight : t.controls.themeToggleDark;

  return (
    <button
      type="button"
      onClick={onToggle}
      title={label}
      aria-label={label}
      className="group inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-2 text-xs font-medium text-zinc-800 transition hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
    >
      {/* Tactile Blanco / Negro Square Swatch */}
      <span
        aria-hidden="true"
        className="relative grid h-4 w-4 grid-cols-2 overflow-hidden rounded-[3px] border border-zinc-400/80 dark:border-zinc-500"
      >
        <span
          className={`h-full w-full transition-colors ${
            isDark ? 'bg-zinc-950' : 'bg-white'
          }`}
        />
        <span
          className={`h-full w-full transition-colors ${
            isDark ? 'bg-white' : 'bg-zinc-950'
          }`}
        />
      </span>
      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
        {isDark ? t.controls.themeLabelDark : t.controls.themeLabelLight}
      </span>
    </button>
  );
}

function LanguageToggle({
  lang,
  onChange,
  t,
}: {
  lang: Language;
  onChange: (lang: Language) => void;
  t: Translations;
}) {
  return (
    <div
      role="group"
      aria-label={t.controls.languageLabel}
      className="inline-flex h-8 items-center rounded-md border border-zinc-300 bg-zinc-100 p-0.5 dark:border-zinc-700 dark:bg-zinc-900"
    >
      {(['es', 'en'] as const).map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => onChange(code)}
            aria-pressed={active}
            className={`rounded-[4px] px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider transition ${
              active
                ? 'bg-zinc-950 text-white shadow-xs dark:bg-white dark:text-zinc-950'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            {code.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
