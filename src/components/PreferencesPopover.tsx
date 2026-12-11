import { useEffect, useRef, useState } from 'react';
import type { LanguagePreference, ThemePreference, Translations } from '../lib/i18n';

interface PreferencesPopoverProps {
  t: Translations;
  themePref: ThemePreference;
  onChangeTheme: (pref: ThemePreference) => void;
  langPref: LanguagePreference;
  onChangeLang: (pref: LanguagePreference) => void;
}

export function PreferencesPopover({
  t,
  themePref,
  onChangeTheme,
  langPref,
  onChangeLang,
}: PreferencesPopoverProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const themeOptions: Array<{ value: ThemePreference; label: string }> = [
    { value: 'system', label: t.preferences.themeSystem },
    { value: 'light', label: t.preferences.themeLight },
    { value: 'dark', label: t.preferences.themeDark },
  ];

  const langOptions: Array<{ value: LanguagePreference; label: string }> = [
    { value: 'auto', label: t.preferences.langAuto },
    { value: 'en', label: 'EN' },
    { value: 'es', label: 'ES' },
  ];

  return (
    <div ref={containerRef} className="relative">
      {/* Minimalist circular contrast trigger (tea.club-inspired) */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t.preferences.triggerLabel}
        title={t.preferences.triggerLabel}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
          open
            ? 'border-ink bg-card-2 text-ink'
            : 'border-line bg-card text-ink-2 hover:border-ink-3 hover:text-ink'
        }`}
      >
        <svg
          viewBox="0 0 20 20"
          className="h-[18px] w-[18px]"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 2.5A7.5 7.5 0 0 0 10 17.5V2.5Z" fill="currentColor" />
        </svg>
      </button>

      {/* Clean floating preferences popover */}
      {open && (
        <div
          role="dialog"
          aria-label={t.preferences.triggerLabel}
          className="animate-row-enter absolute right-0 top-12 z-50 w-[264px] rounded-2xl border border-line bg-card/98 p-4 shadow-xl backdrop-blur-md"
        >
          {/* Theme */}
          <div>
            <span className="block px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">
              {t.preferences.themeHeading}
            </span>
            <div
              role="radiogroup"
              aria-label={t.preferences.themeHeading}
              className="mt-2 grid grid-cols-3 items-center rounded-full border border-line bg-paper/60 p-1"
            >
              {themeOptions.map((opt) => {
                const active = themePref === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onChangeTheme(opt.value)}
                    className={`rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-ink text-paper shadow-xs'
                        : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Language */}
          <div className="mt-4">
            <span className="block px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">
              {t.preferences.languageHeading}
            </span>
            <div
              role="radiogroup"
              aria-label={t.preferences.languageHeading}
              className="mt-2 grid grid-cols-3 items-center rounded-full border border-line bg-paper/60 p-1"
            >
              {langOptions.map((opt) => {
                const active = langPref === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onChangeLang(opt.value)}
                    className={`rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-ink text-paper shadow-xs'
                        : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
