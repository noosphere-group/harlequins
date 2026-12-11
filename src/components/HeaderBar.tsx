import { useState } from 'react';
import { Check, Code2, Copy, RotateCcw, ShieldCheck, ShieldOff, X } from 'lucide-react';
import type { LanguagePreference, ThemePreference, Translations } from '../lib/i18n';
import { buildCurlCommand, type SimulationScenario } from '../lib/simulator';
import { PreferencesPopover } from './PreferencesPopover';

export type ConnectionStatus = 'demo' | 'connecting' | 'live' | 'error';

interface HeaderBarProps {
  t: Translations;
  langPref: LanguagePreference;
  onChangeLang: (pref: LanguagePreference) => void;
  themePref: ThemePreference;
  onChangeTheme: (pref: ThemePreference) => void;
  isLive: boolean;
  ingestEndpointUrl: string;
  supabaseAnonKey: string;
  onResetDemo?: () => void;
  rulesOpen: boolean;
  rulesTampered: boolean;
  onToggleRules: () => void;
}

export function HarlequinLogo({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M16 2L22.5 8.5L16 15L9.5 8.5L16 2Z" fill="#10b981" />
      <path d="M23.5 9.5L30 16L23.5 22.5L17 16L23.5 9.5Z" fill="#6366f1" />
      <path d="M16 17L22.5 23.5L16 30L9.5 23.5L16 17Z" fill="#f43f5e" />
      <path d="M8.5 9.5L15 16L8.5 22.5L2 16L8.5 9.5Z" fill="#f59e0b" />
    </svg>
  );
}

const navButton =
  'inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3.5 text-xs font-medium text-ink-2 transition hover:border-ink-3 hover:text-ink';

export function HeaderBar({
  t,
  langPref,
  onChangeLang,
  themePref,
  onChangeTheme,
  isLive,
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

  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        {/* Left: Minimal wordmark + diamond emblem (no loud ribbon, no "En vivo", no generic tagline) */}
        <div className="flex items-center gap-2.5">
          <HarlequinLogo className="h-6 w-6 shrink-0" />
          <span className="text-base font-bold tracking-tight text-ink sm:text-lg">
            {t.brand.name}
          </span>
        </div>

        {/* Right: Minimal utility actions + tea.club-style preferences popover */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleRules}
            aria-expanded={rulesOpen}
            className={
              rulesTampered
                ? 'inline-flex h-9 items-center gap-1.5 rounded-full bg-rose-600 px-3.5 text-xs font-semibold text-white transition hover:bg-rose-500'
                : rulesOpen
                  ? 'inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-xs font-semibold text-paper transition'
                  : navButton
            }
          >
            {rulesTampered ? <ShieldOff className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
            <span>{t.controls.rules}</span>
          </button>

          <button
            type="button"
            onClick={() => setDevOpen((prev) => !prev)}
            aria-expanded={devOpen}
            className={
              devOpen
                ? 'inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-xs font-semibold text-paper transition'
                : navButton
            }
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>{t.controls.developers}</span>
          </button>

          {!isLive && onResetDemo && (
            <button type="button" onClick={onResetDemo} title={t.controls.reset} className={navButton}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.controls.reset}</span>
            </button>
          )}

          <PreferencesPopover
            t={t}
            themePref={themePref}
            onChangeTheme={onChangeTheme}
            langPref={langPref}
            onChangeLang={onChangeLang}
          />
        </div>
      </div>

      {/* API / cURL drawer */}
      {devOpen && (
        <div className="mx-auto max-w-[1160px] px-4 pb-4 sm:px-6">
          <div className="rounded-2xl border border-line bg-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-ink">{t.dev.title}</h2>
                <p className="mt-1 max-w-xl text-xs text-ink-2">{t.dev.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setDevOpen(false)}
                aria-label={t.dev.close}
                className="rounded-lg p-1.5 text-ink-3 transition hover:bg-card-2 hover:text-ink"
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
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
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
                className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-paper transition hover:opacity-90"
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
