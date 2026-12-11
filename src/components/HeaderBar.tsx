import { useState } from 'react';
import { Check, Code2, Copy, RotateCcw, ShieldCheck, ShieldOff, X } from 'lucide-react';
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
  onResetDemo?: () => void;
  rulesOpen: boolean;
  rulesTampered: boolean;
  onToggleRules: () => void;
}

export function HarlequinLogo({ className = 'w-8 h-8' }: { className?: string }) {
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

const ghostButton =
  'inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-medium text-ink-2 transition hover:bg-card-2 hover:text-ink';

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
  onResetDemo,
  rulesOpen,
  rulesTampered,
  onToggleRules,
}: HeaderBarProps) {
  const [devOpen, setDevOpen] = useState(false);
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

  const status = (() => {
    if (!isLive) {
      return { label: t.brand.demo, hint: t.brand.demoHint, dot: 'bg-amber-500' };
    }
    if (connectionStatus === 'live') {
      return { label: t.brand.live, hint: t.brand.liveHint, dot: 'bg-emerald-500' };
    }
    if (connectionStatus === 'error') {
      return { label: t.brand.offline, hint: t.brand.liveHint, dot: 'bg-rose-500' };
    }
    return { label: t.brand.connecting, hint: t.brand.liveHint, dot: 'bg-indigo-500 animate-pulse' };
  })();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/88 backdrop-blur-md">
      {/* Full-color harlequin diamond ribbon */}
      <div className="harlequin-strip h-2 w-full" aria-hidden="true" />

      <div className="mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-card">
            <HarlequinLogo className="h-7 w-7" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-lg font-extrabold tracking-tight text-ink">{t.brand.name}</span>
              <span
                title={status.hint}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-0.5 text-xs font-medium text-ink-2"
              >
                <span className="relative flex h-2 w-2">
                  {status.dot === 'bg-emerald-500' && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                  )}
                  <span className={`relative inline-flex h-2 w-2 rounded-full ${status.dot}`} />
                </span>
                {status.label}
              </span>
            </div>
            <p className="text-xs text-ink-3 sm:text-sm">{t.brand.tagline}</p>
          </div>
        </div>

        {/* Utilities */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleRules}
            aria-expanded={rulesOpen}
            className={
              rulesTampered
                ? 'inline-flex h-9 items-center gap-2 rounded-xl bg-rose-600 px-3 text-sm font-semibold text-white transition hover:bg-rose-500'
                : rulesOpen
                  ? 'inline-flex h-9 items-center gap-2 rounded-xl bg-ink px-3 text-sm font-semibold text-paper transition'
                  : ghostButton
            }
          >
            {rulesTampered ? <ShieldOff className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
            <span>{t.controls.rules}</span>
          </button>

          <button
            type="button"
            onClick={() => setDevOpen((prev) => !prev)}
            aria-expanded={devOpen}
            className={
              devOpen
                ? 'inline-flex h-9 items-center gap-2 rounded-xl bg-ink px-3 text-sm font-semibold text-paper transition'
                : ghostButton
            }
          >
            <Code2 className="h-4 w-4" />
            <span className="hidden sm:inline">{t.controls.developers}</span>
          </button>

          {!isLive && onResetDemo && (
            <button type="button" onClick={onResetDemo} title={t.controls.reset} className={ghostButton}>
              <RotateCcw className="h-4 w-4" />
              <span className="hidden md:inline">{t.controls.reset}</span>
            </button>
          )}

          <span className="mx-0.5 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

          <ThemeSquareSwitch theme={theme} onToggle={onToggleTheme} t={t} />
          <LanguageToggle lang={lang} onChange={onChangeLang} t={t} />
        </div>
      </div>

      {/* Developers drawer (copyable cURL) */}
      {devOpen && (
        <div className="mx-auto max-w-[1220px] px-4 pb-4 sm:px-6">
          <div className="rounded-2xl border border-line bg-card p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-ink">{t.dev.title}</h2>
                <p className="mt-1 max-w-xl text-sm text-ink-2">{t.dev.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setDevOpen(false)}
                aria-label={t.dev.close}
                className="self-start rounded-lg p-1.5 text-ink-3 transition hover:bg-card-2 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {(
                [
                  ['normal', t.dev.presetNormal],
                  ['brute_force', t.dev.presetBruteForce],
                  ['sqli', t.dev.presetSqli],
                  ['error_spike', t.dev.presetSpike],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCurlScenario(key)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    curlScenario === key
                      ? 'bg-ink text-paper'
                      : 'border border-line bg-paper/70 text-ink-2 hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleCopyCurl}
                className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? t.dev.copied : t.dev.copy}</span>
              </button>
            </div>

            <pre className="mt-3 overflow-x-auto rounded-xl border border-line/70 bg-paper/80 p-4 font-mono text-[11px] leading-relaxed text-ink-2">
              <code>{curlCommand}</code>
            </pre>
            <p className="mt-2 text-xs text-ink-3">{isLive ? t.dev.liveNote : t.dev.demoNote}</p>
          </div>
        </div>
      )}
    </header>
  );
}

/**
 * Minimalist "cuadro de cambio" Blanco / Negro square switcher.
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
  const label = isDark ? t.controls.themeToLight : t.controls.themeToDark;

  return (
    <button
      type="button"
      onClick={onToggle}
      title={label}
      aria-label={label}
      className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-card px-2.5 text-xs font-semibold text-ink-2 transition hover:bg-card-2 hover:text-ink"
    >
      <span
        aria-hidden="true"
        className="grid h-4 w-4 grid-cols-2 overflow-hidden rounded-[4px] border border-ink-3/60"
      >
        <span className={isDark ? 'bg-[#0e0d13]' : 'bg-[#f9f5ec]'} />
        <span className={isDark ? 'bg-[#f9f5ec]' : 'bg-[#0e0d13]'} />
      </span>
      <span>{isDark ? t.controls.themeDark : t.controls.themeLight}</span>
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
      aria-label={t.controls.language}
      className="inline-flex h-9 items-center rounded-xl border border-line bg-card p-1"
    >
      {(['es', 'en'] as const).map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => onChange(code)}
            aria-pressed={active}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold tracking-wide transition ${
              active ? 'bg-ink text-paper' : 'text-ink-3 hover:text-ink'
            }`}
          >
            {code.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
