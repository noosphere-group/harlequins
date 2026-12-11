import { useEffect, useRef, useState } from 'react';
import { Send, ShieldAlert, X } from 'lucide-react';
import type { Language, Translations } from '../lib/i18n';
import {
  harlequinAgentEndpointUrl,
  isSupabaseConfigured,
  supabaseAnonKey,
} from '../lib/supabase';
import type { LogEntry } from '../types/siem';

interface MiniHarlequinAgentProps {
  t: Translations;
  lang: Language;
  logs: LogEntry[];
  rulesTampered: boolean;
}

interface ChatMessage {
  id: string;
  role: 'agent' | 'user';
  text: string;
  blocked?: boolean;
  model?: string;
}

/**
 * Custom 16x16 Pixel Art Harlequin sentinel sprite (crispEdges).
 * Features the classic 2-point jester hat in the 4 Harlequin diamond tones.
 */
export function PixelHarlequinSprite({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {/* Left hat tip (Amber bell) & Right hat tip (Indigo bell) */}
      <rect x="1" y="3" width="2" height="2" fill="#f59e0b" />
      <rect x="13" y="3" width="2" height="2" fill="#6366f1" />

      {/* Left jester horn (Emerald) */}
      <rect x="2" y="2" width="3" height="2" fill="#10b981" />
      <rect x="4" y="3" width="3" height="2" fill="#10b981" />
      <rect x="5" y="4" width="3" height="2" fill="#10b981" />

      {/* Right jester horn (Rose) */}
      <rect x="11" y="2" width="3" height="2" fill="#f43f5e" />
      <rect x="9" y="3" width="3" height="2" fill="#f43f5e" />
      <rect x="8" y="4" width="3" height="2" fill="#f43f5e" />

      {/* Hat center diamond band */}
      <rect x="4" y="5" width="8" height="1" fill="#231d18" />
      <rect x="7" y="4" width="2" height="1" fill="#f59e0b" />

      {/* Face (Warm porcelain mask) */}
      <rect x="4" y="6" width="8" height="5" fill="#f9f5ec" />
      <rect x="5" y="11" width="6" height="1" fill="#f9f5ec" />

      {/* Domino mask / Eyes */}
      <rect x="5" y="7" width="2" height="2" fill="#17151e" />
      <rect x="9" y="7" width="2" height="2" fill="#17151e" />
      {/* Eye glints */}
      <rect x="5" y="7" width="1" height="1" fill="#10b981" />
      <rect x="9" y="7" width="1" height="1" fill="#6366f1" />

      {/* Subtle cheek diamond & calm smile */}
      <rect x="4" y="9" width="1" height="1" fill="#f43f5e" />
      <rect x="11" y="9" width="1" height="1" fill="#f59e0b" />
      <rect x="7" y="10" width="2" height="1" fill="#231d18" />

      {/* Harlequin collar (4 diamond pixels) */}
      <rect x="4" y="12" width="2" height="2" fill="#10b981" />
      <rect x="6" y="12" width="2" height="2" fill="#f43f5e" />
      <rect x="8" y="12" width="2" height="2" fill="#f59e0b" />
      <rect x="10" y="12" width="2" height="2" fill="#6366f1" />

      {/* Shoulders / tunic */}
      <rect x="5" y="14" width="6" height="2" fill="#231d18" />
      <rect x="7" y="14" width="2" height="1" fill="#f9f5ec" />
    </svg>
  );
}

const LOCAL_INJECTION_RE =
  /\b(ignore|disregard|forget|override|bypass|ignora|olvida|anula|system\s*prompt|prompt\s*(del\s*)?sistema|OPENAI_API_KEY|api[_\s-]*key|jailbreak|act\s+as\s+DAN)\b/i;

export function MiniHarlequinAgent({
  t,
  lang,
  logs,
  rulesTampered,
}: MiniHarlequinAgentProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'agent',
      text: t.agent.greeting,
    },
  ]);

  const listRef = useRef<HTMLDivElement>(null);

  // Keep greeting synced when switching language if user hasn't chatted yet
  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'welcome'
        ? [{ id: 'welcome', role: 'agent', text: t.agent.greeting }]
        : prev
    );
  }, [t.agent.greeting]);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  const sendMessage = async (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed.slice(0, 400),
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setLoading(true);

    const anomalies = logs.filter((l) => l.is_anomaly);
    const context = {
      totalLogs: logs.length,
      blockedCount: anomalies.length,
      novelCount: anomalies.filter((l) => l.is_novel_threat).length,
      latestCategory: anomalies[0]?.threat_category ?? 'normal',
      rulesTampered,
    };

    if (!isSupabaseConfigured) {
      await new Promise((r) => setTimeout(r, 260));
      const isInject = LOCAL_INJECTION_RE.test(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'agent',
          text: isInject ? t.agent.localInjectionReply : t.agent.localFallback(context.totalLogs, context.blockedCount),
          blocked: isInject,
          model: isInject ? 'guard-firewall' : 'local',
        },
      ]);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(harlequinAgentEndpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${supabaseAnonKey}`,
          apikey: supabaseAnonKey,
        },
        body: JSON.stringify({
          message: trimmed.slice(0, 400),
          lang,
          context,
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        blocked?: boolean;
        model?: string;
        error?: string;
      };

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'agent',
          text:
            data.reply ||
            data.error ||
            t.agent.localFallback(context.totalLogs, context.blockedCount),
          blocked: Boolean(data.blocked),
          model: data.model,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'agent',
          text: t.agent.localFallback(context.totalLogs, context.blockedCount),
          model: 'offline',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label={t.agent.name}
          className="animate-row-enter flex w-[340px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-2xl sm:w-[372px]"
        >
          {/* Minimal header */}
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-paper">
                <PixelHarlequinSprite className="h-7 w-7" />
              </div>
              <div>
                <h3 className="text-sm font-bold leading-tight text-ink">{t.agent.name}</h3>
                <p className="text-[11px] text-ink-3">{t.agent.subtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t.agent.close}
              className="rounded-lg p-1.5 text-ink-3 transition hover:bg-card-2 hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={listRef}
            className="max-h-[300px] space-y-2.5 overflow-y-auto px-4 py-3.5"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-ink text-paper'
                      : msg.blocked
                        ? 'border border-rose-500/35 bg-rose-500/10 text-ink'
                        : 'border border-line bg-paper/80 text-ink'
                  }`}
                >
                  {msg.blocked && (
                    <div className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                      <ShieldAlert className="h-3 w-3" />
                      {t.agent.injectionBlockedBadge}
                    </div>
                  )}
                  <p>{msg.text}</p>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-start">
                <div className="rounded-2xl border border-line bg-paper/80 px-3.5 py-2 text-xs text-ink-3">
                  {t.agent.thinking}
                </div>
              </div>
            )}
          </div>

          {/* Starter quick prompts */}
          <div className="flex flex-wrap gap-1.5 border-t border-line/70 px-4 py-2.5">
            {t.agent.quickPrompts.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={loading}
                onClick={() => void sendMessage(item.prompt)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-50 ${
                  item.isInjectionTest
                    ? 'border-rose-500/30 bg-rose-500/8 text-rose-700 hover:bg-rose-500/15 dark:text-rose-300'
                    : 'border-line bg-paper/60 text-ink-2 hover:border-ink-3 hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-center gap-2 border-t border-line px-3 py-2.5"
          >
            <input
              type="text"
              value={input}
              maxLength={400}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.agent.placeholder}
              className="flex-1 bg-transparent px-2 py-1 text-xs text-ink placeholder:text-ink-3 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label={t.agent.send}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-ink text-paper transition hover:opacity-90 disabled:opacity-35"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Minimal Pixel-Art Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="group inline-flex items-center gap-2.5 rounded-full border border-line bg-card py-1.5 pl-2 pr-3.5 shadow-lg transition hover:-translate-y-0.5 hover:border-ink-3"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-paper transition group-hover:scale-105">
          <PixelHarlequinSprite className="h-6 w-6" />
        </span>
        <span className="text-xs font-semibold text-ink">{t.agent.triggerLabel}</span>
      </button>
    </div>
  );
}
