"use client";

import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { Icon } from "@/components/Icon";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  thinking?: string;
  error?: string;
}

interface AssistantStatus {
  available: boolean;
  model: string;
  reason: "ollama_unreachable" | "model_missing" | null;
}

const SUGGESTIONS: MessageKey[] = ["assistantQ1", "assistantQ2", "assistantQ3", "assistantQ4"];

/** Floating help assistant (local Ollama model, answers streamed from /api/assistant/chat) */
export function Assistant() {
  const { t, lang } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const checkStatus = () => {
    fetch("/api/assistant/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((s: AssistantStatus) => setStatus(s))
      .catch(() => setStatus({ available: false, model: "", reason: "ollama_unreachable" }));
  };

  const toggle = () => {
    if (!open) {
      checkStatus();
      setTimeout(() => inputRef.current?.focus(), 50);
    }
    setOpen((o) => !o);
  };

  // Elapsed-time counter while the model is working
  useEffect(() => {
    if (!busy) return;
    const start = Date.now();
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(id);
  }, [busy]);

  // Keep the newest message in view
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  const updateLast = (fn: (m: ChatMessage) => ChatMessage) =>
    setMessages((list) => [...list.slice(0, -1), fn(list[list.length - 1])]);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const history: ChatMessage[] = [...messages.filter((m) => !m.error), { role: "user", content: q }];
    setMessages([...messages, { role: "user", content: q }, { role: "assistant", content: "", thinking: "" }]);
    setInput("");
    setElapsed(0);
    setBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: history.map(({ role, content }) => ({ role, content })),
          page: pathname,
          lang,
        }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const evt = JSON.parse(line) as { type: string; text: string };
          if (evt.type === "thinking") updateLast((m) => ({ ...m, thinking: (m.thinking ?? "") + evt.text }));
          else if (evt.type === "answer") updateLast((m) => ({ ...m, content: m.content + evt.text }));
          else if (evt.type === "error") updateLast((m) => ({ ...m, error: evt.text }));
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        updateLast((m) => ({ ...m, error: (err as Error).message }));
        checkStatus();
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    ask(input);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      ask(input);
    }
  };

  const reset = () => {
    abortRef.current?.abort();
    setMessages([]);
    inputRef.current?.focus();
  };

  const offline = status && !status.available;

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-label={t("assistantTitle")}
          className="fixed inset-x-3 bottom-20 z-50 flex max-h-[min(640px,calc(100vh-7rem))] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl sm:inset-x-auto sm:right-6 sm:w-[400px]"
        >
          {/* Header */}
          <header className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-accent text-accent-ink">
              <Icon name="sparkle" size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold leading-tight">{t("assistantTitle")}</h2>
            </div>
            {messages.length > 0 && (
              <button onClick={reset} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink" title={t("assistantClear")} aria-label={t("assistantClear")}>
                <Icon name="refresh" size={16} />
              </button>
            )}
            <button onClick={toggle} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink" aria-label={t("assistantClose")}>
              <Icon name="close" size={16} />
            </button>
          </header>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
            {offline && (
              <div role="alert" className="rounded-xl bg-critical/10 px-3 py-2.5 text-sm text-critical-ink">
                <p className="font-semibold">{t("assistantOffline")}</p>
                {status?.reason === "model_missing" ? (
                  <p className="mt-1">
                    {t("assistantModelMissing")} <code className="rounded bg-surface px-1 py-0.5 text-xs">ollama pull {status.model}</code>
                  </p>
                ) : (
                  <p className="mt-1">{t("assistantOfflineHint")}</p>
                )}
              </div>
            )}

            <Bubble role="assistant">{t("assistantIntro")}</Bubble>

            {messages.length === 0 && (
              <div className="flex flex-col items-start gap-2">
                {SUGGESTIONS.map((k) => (
                  <button
                    key={k}
                    onClick={() => ask(t(k))}
                    disabled={busy}
                    className="rounded-full border border-line px-3 py-1.5 text-left text-sm text-accent hover:bg-accent-soft"
                  >
                    {t(k)}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m, i) => {
              const last = i === messages.length - 1;
              if (m.role === "user") return <Bubble key={i} role="user">{m.content}</Bubble>;
              return (
                <div key={i} className="space-y-2">
                  {m.thinking && (
                    <details className="rounded-lg bg-surface-2 px-3 py-2 text-xs text-muted">
                      <summary className="cursor-pointer select-none">
                        {busy && last && !m.content ? `${t("assistantThinking")} ${elapsed}s` : t("assistantShowReasoning")}
                      </summary>
                      <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap">{m.thinking}</p>
                    </details>
                  )}
                  {m.content && <Bubble role="assistant">{renderMarkdown(m.content)}</Bubble>}
                  {busy && last && !m.content && !m.thinking && (
                    <p role="status" className="flex items-center gap-2 text-sm text-muted">
                      <span className="size-4 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden="true" />
                      {t("assistantThinking")} <span className="tabular">{elapsed}s</span>
                    </p>
                  )}
                  {m.error && (
                    <p role="alert" className="rounded-xl bg-critical/10 px-3 py-2 text-sm text-critical-ink">
                      {m.error}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Input */}
          <form onSubmit={onSubmit} className="border-t border-line p-3">
            <div className="flex items-end gap-2">
              <label htmlFor="assistant-input" className="sr-only">
                {t("assistantPlaceholder")}
              </label>
              <textarea
                id="assistant-input"
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={t("assistantPlaceholder")}
                className="input max-h-32 min-h-10 resize-none py-2 text-sm"
              />
              {busy ? (
                <button type="button" onClick={() => abortRef.current?.abort()} className="btn btn-ghost size-10 shrink-0 p-0" aria-label={t("assistantStop")} title={t("assistantStop")}>
                  <Icon name="stop" size={16} />
                </button>
              ) : (
                <button type="submit" disabled={!input.trim()} className="btn btn-primary size-10 shrink-0 p-0" aria-label={t("assistantSend")} title={t("assistantSend")}>
                  <Icon name="send" size={16} />
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      <button
        onClick={toggle}
        aria-expanded={open}
        aria-label={open ? t("assistantClose") : t("assistantOpen")}
        className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-accent px-4 py-3 font-semibold text-accent-ink shadow-lg transition hover:opacity-90 sm:right-6"
      >
        <Icon name={open ? "close" : "sparkle"} size={18} />
        <span className="hidden sm:inline">{t("assistant")}</span>
      </button>
    </>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: ReactNode }) {
  return role === "user" ? (
    <div className="ml-10 rounded-2xl rounded-br-md bg-accent px-3.5 py-2.5 text-sm text-accent-ink">{children}</div>
  ) : (
    <div className="mr-6 space-y-2 rounded-2xl rounded-bl-md bg-surface-2 px-3.5 py-2.5 text-sm leading-relaxed">{children}</div>
  );
}

/** Inline markdown: **bold** and `code` */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`"))
      return (
        <code key={i} className="rounded bg-surface px-1 py-0.5 text-xs">
          {part.slice(1, -1)}
        </code>
      );
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/** Minimal, safe markdown renderer (paragraphs, headings, numbered and bullet lists) — no raw HTML */
function renderMarkdown(md: string): ReactNode {
  const blocks: ReactNode[] = [];
  const state: { list: { ordered: boolean; items: string[] } | null } = { list: null };
  const flush = () => {
    const list = state.list;
    if (!list) return;
    const items = list.items.map((it, i) => <li key={i}>{inline(it)}</li>);
    blocks.push(
      list.ordered ? (
        <ol key={blocks.length} className="list-decimal space-y-1 pl-5">{items}</ol>
      ) : (
        <ul key={blocks.length} className="list-disc space-y-1 pl-5">{items}</ul>
      ),
    );
    state.list = null;
  };

  for (const raw of md.split("\n")) {
    const line = raw.trim();
    const ordered = line.match(/^\d+[.)]\s+(.*)/);
    const bullet = line.match(/^[-*•]\s+(.*)/);
    const item = ordered ?? bullet;
    if (item) {
      const isOrdered = Boolean(ordered);
      if (state.list && state.list.ordered !== isOrdered) flush();
      if (!state.list) state.list = { ordered: isOrdered, items: [] };
      state.list.items.push(item[1]);
      continue;
    }
    flush();
    if (!line) continue;
    const heading = line.match(/^#{1,6}\s+(.*)/);
    blocks.push(
      heading ? (
        <p key={blocks.length} className="font-semibold">{inline(heading[1])}</p>
      ) : (
        <p key={blocks.length}>{inline(line)}</p>
      ),
    );
  }
  flush();
  return blocks;
}
