import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { ChatMessage, JsParam, LibraryItem } from "../api/types";
import {
  addWatchlistPin,
  createThread,
  formatApiError,
  getPersona,
  getPersonas,
  getThreadMessages,
  listThreads,
  sendChat,
  sendChatStream,
  sessionId,
  setActiveSession,
} from "../api/client";
import {
  cardWatchlistKey,
  curatorContextIcon,
  curatorContextLabel,
  curatorPanelIdentity,
  curatorPanelSuggestions,
  extractMessageCards,
  extractMessageText,
  formatCardSubtitle,
  serializeCuratorContext,
} from "../lib/curatorPanel";
import {
  emitChatSync,
  extractMessageActions,
  resolveActionFollowUp,
} from "../lib/chatFull";
import { createId } from "../lib/id.js";
import { libraryWatchPath } from "../lib/theaterPlayer";
import { useCuratorPanel } from "./CuratorPanelProvider";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function CuratorPanel() {
  const navigate = useNavigate();
  const {
    context,
    closeCuratorPanel,
    clearContext,
    pendingPrefill,
    clearPrefill,
  } = useCuratorPanel();

  const panelRef = useRef<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [persona, setPersona] = useState<JsParam | null>(null);
  const [voices, setVoices] = useState<JsParam[]>([]);
  const [activePersonaId, setActivePersonaId] = useState<string | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => sessionId());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingThread, setLoadingThread] = useState(true);
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const identity = useMemo(
    () => curatorPanelIdentity(persona, voices, activePersonaId),
    [persona, voices, activePersonaId],
  );
  const contextLabel = useMemo(() => curatorContextLabel(context), [context]);
  const suggestions = useMemo(
    () => curatorPanelSuggestions(context, messages),
    [context, messages],
  );

  // Consume prefill when opened with a suggested prompt (e.g. from "Ask more").
  useEffect(() => {
    if (!pendingPrefill) return;
    setDraft(pendingPrefill);
    clearPrefill();
  }, [pendingPrefill, clearPrefill]);

  // Move focus into the composer on mount.
  useEffect(() => {
    const timer = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(timer);
  }, []);

  // Load curator persona + shared active chat thread.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoadingThread(true);
      try {
        const [personaRes, voicesRes, threadsRes] = await Promise.all([
          getPersona().catch(() => null),
          getPersonas().catch(() => null),
          listThreads().catch(() => []),
        ]);
        if (cancelled) return;
        if (personaRes) setPersona(personaRes);
        const voiceList = Array.isArray(voicesRes?.personas)
          ? voicesRes.personas
          : Array.isArray(voicesRes)
            ? voicesRes
            : [];
        setVoices(voiceList);

        let sid = sessionId();
        const threads = Array.isArray(threadsRes) ? threadsRes : [];
        let threadMessages: ChatMessage[] = [];
        try {
          const msgRes = await getThreadMessages(sid);
          if (Array.isArray(msgRes?.messages)) {
            threadMessages = msgRes.messages;
          }
        } catch {
          threadMessages = [];
        }
        const sidExists = threads.some((t) => t.id === sid);
        if (!sidExists && threadMessages.length === 0) {
          if (threads.length > 0 && threads[0]?.id) {
            sid = threads[0].id;
            setActiveSession(sid);
            try {
              const msgRes = await getThreadMessages(sid);
              if (Array.isArray(msgRes?.messages)) {
                threadMessages = msgRes.messages;
              }
            } catch {
              threadMessages = [];
            }
          } else {
            try {
              const created: JsParam = await createThread();
              if (created?.session_id) {
                sid = String(created.session_id);
                setActiveSession(sid);
              }
            } catch {
              // Keep client-generated sessionId
            }
          }
        }
        if (cancelled) return;
        setActiveSessionId(sid);
        const activeThread = threads.find((t) => t.id === sid);
        if (activeThread?.persona_id) {
          setActivePersonaId(String(activeThread.persona_id));
        } else if (voicesRes?.default_persona_id) {
          setActivePersonaId(String(voicesRes.default_persona_id));
        }
        setMessages(threadMessages);
      } finally {
        if (!cancelled) setLoadingThread(false);
      }
    }
    load();
    return () => {
      cancelled = true;
      abortRef.current?.abort();
    };
  }, []);

  // Scroll transcript to the newest message.
  useEffect(() => {
    const el = bodyRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, streamingText, sending]);

  // Esc to close + focus trap within the dialog.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeCuratorPanel();
        return;
      }
      if (event.key !== "Tab") return;
      const root = panelRef.current;
      if (!root) return;
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (event.shiftKey) {
        if (!active || active === first || !root.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !root.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [closeCuratorPanel]);

  const handleSend = useCallback(
    async (rawText?: string) => {
      const text = String(rawText ?? draft).trim();
      if (!text || sending) return;

      setError(null);
      setDraft("");
      setSending(true);
      setStreamingText("");

      const userMsg: ChatMessage = {
        id: `user-${createId({ compact: true })}`,
        role: "user",
        content: text,
        blocks: [{ type: "text", content: text }],
      };
      setMessages((prev) => [...prev, userMsg]);

      const wireContext = serializeCuratorContext(context);
      const controller = new AbortController();
      abortRef.current = controller;

      let receivedDone = false;
      let accumulated = "";

      try {
        await sendChatStream(text, {
          sessionId: activeSessionId,
          personaId: activePersonaId || undefined,
          context: wireContext,
          signal: controller.signal,
          onToken: (payload) => {
            const chunk = typeof payload?.content === "string" ? payload.content : "";
            if (chunk) {
              accumulated += chunk;
              setStreamingText(accumulated);
            }
          },
          onDone: (payload) => {
            receivedDone = true;
            let sid = activeSessionId;
            if (payload?.session_id && payload.session_id !== activeSessionId) {
              sid = String(payload.session_id);
              setActiveSession(sid);
              setActiveSessionId(sid);
            }
            const msgObj = payload?.message;
            const blocks = Array.isArray(msgObj?.blocks)
              ? msgObj.blocks
              : Array.isArray(payload?.blocks)
                ? payload.blocks
                : accumulated
                  ? [{ type: "text", content: accumulated }]
                  : [];
            const actions = Array.isArray(msgObj?.actions)
              ? msgObj.actions
              : Array.isArray(payload?.actions)
                ? payload.actions
                : undefined;
            const singleAction = msgObj?.action ?? payload?.action;
            const assistantMsg: ChatMessage = {
              id: String(msgObj?.id || payload?.message_id || `asst-${createId({ compact: true })}`),
              role: "assistant",
              blocks,
              actions,
              action: singleAction,
              content: accumulated || undefined,
            };
            setMessages((prev) => [...prev, assistantMsg]);
            setStreamingText("");
            emitChatSync(sid);
          },
          onError: (payload) => {
            receivedDone = true;
            setError(String(payload?.error || "Could not reach your curator."));
            setStreamingText("");
          },
        });

        if (!receivedDone && !controller.signal.aborted) {
          // Stream ended cleanly without a done event; fall back to /api/chat.
          const reply: JsParam = await sendChat(text, undefined, {
            sessionId: activeSessionId,
            personaId: activePersonaId || undefined,
            context: wireContext,
          });
          const msgObj = reply?.message;
          const blocks = Array.isArray(msgObj?.blocks)
            ? msgObj.blocks
            : Array.isArray(reply?.blocks)
              ? reply.blocks
              : reply?.reply
                ? [{ type: "text", content: String(reply.reply) }]
                : [];
          if (blocks.length) {
            setMessages((prev) => [
              ...prev,
              {
                id: String(msgObj?.id || reply?.message_id || `asst-${createId({ compact: true })}`),
                role: "assistant",
                blocks,
                actions: msgObj?.actions ?? reply?.actions,
                action: msgObj?.action ?? reply?.action,
              },
            ]);
            emitChatSync(activeSessionId);
          }
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(formatApiError(err) || "Could not reach your curator.");
          setStreamingText("");
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setSending(false);
      }
    },
    [activePersonaId, activeSessionId, context, draft, sending],
  );

  const handlePlayCard = useCallback(
    (item: LibraryItem) => {
      const key = String(item.rating_key || item.plex_rating_key || "").trim();
      if (!key) return;
      closeCuratorPanel();
      navigate(libraryWatchPath(key));
    },
    [closeCuratorPanel, navigate],
  );

  const handleAddWatchlist = useCallback(
    async (item: LibraryItem) => {
      const key = cardWatchlistKey(item);
      if (savedKeys[key] || savingKey === key) return;
      setSavingKey(key);
      try {
        await addWatchlistPin({
          media_type: item.media_type === "show" ? "show" : "movie",
          title: item.title || "Untitled",
          tmdb_id: item.tmdb_id ?? null,
          tvdb_id: item.tvdb_id ?? null,
          plex_rating_key: item.rating_key || item.plex_rating_key || null,
        });
        setSavedKeys((prev) => ({ ...prev, [key]: true }));
      } catch (err) {
        setError(formatApiError(err) || "Could not save to watchlist.");
      } finally {
        setSavingKey(null);
      }
    },
    [savedKeys, savingKey],
  );

  return (
    <div className="cp-layer">
      <div
        className="cp-backdrop"
        aria-hidden="true"
        onClick={closeCuratorPanel}
        data-testid="curator-panel-backdrop"
      />
      <section
        ref={panelRef}
        className="cp-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="curator-panel-title"
        data-testid="curator-panel"
      >
        <div className="cp-grab" aria-hidden="true" />

        <header className="cp-head">
          <span className="cp-av" aria-hidden="true">
            {identity.initial}
          </span>
          <div className="cp-who">
            <h2 id="curator-panel-title" className="cp-title">
              {identity.name}
            </h2>
            <span className="cp-tagline">{identity.tagline}</span>
          </div>
          <div className="cp-head-actions">
            <Link
              to={activeSessionId ? `/chat?thread=${encodeURIComponent(activeSessionId)}` : "/chat"}
              className="cp-icon-btn"
              aria-label="Open full chat"
              title="Open full chat"
              data-testid="curator-panel-open-full"
              onClick={() => {
                if (activeSessionId) setActiveSession(activeSessionId);
                closeCuratorPanel();
              }}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                open_in_new
              </span>
            </Link>
            <button
              type="button"
              className="cp-icon-btn"
              aria-label="Close curator panel"
              title="Close"
              data-testid="curator-panel-close"
              onClick={closeCuratorPanel}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </header>

        {context && contextLabel ? (
          <div className="cp-ctx-row">
            <div className="cp-ctx" data-testid="curator-panel-context">
              <span className="material-symbols-outlined" aria-hidden="true">
                {curatorContextIcon(context.type)}
              </span>
              <span className="cp-ctx-text">
                About <b>{contextLabel}</b>
              </span>
              <button
                type="button"
                className="cp-ctx-clear"
                aria-label="Clear page context"
                title="Clear context"
                data-testid="curator-panel-clear-context"
                onClick={clearContext}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          </div>
        ) : null}

        <div
          ref={bodyRef}
          className="cp-body"
          aria-live="polite"
          data-testid="curator-panel-messages"
        >
          {loadingThread ? (
            <p className="cp-empty">Loading conversation…</p>
          ) : messages.length === 0 && !sending ? (
            <p className="cp-empty">
              {contextLabel
                ? `Ask about ${contextLabel}, or anything else in your library.`
                : `Ask ${identity.name} for a recommendation, a mood match, or a quick lookup.`}
            </p>
          ) : null}

          {messages.map((msg, index) => {
            const text = extractMessageText(msg);
            const cards = msg.role === "assistant" ? extractMessageCards(msg) : [];
            const key = msg.id || `${msg.role}-${index}`;
            if (msg.role === "user") {
              return (
                <div key={key} className="cp-me" data-testid="curator-panel-msg-user">
                  {text}
                </div>
              );
            }
            return (
              <div key={key} className="cp-them" data-testid="curator-panel-msg-assistant">
                {text ? <p className="cp-them-text">{text}</p> : null}
                {cards.map((item) => {
                  const wlKey = cardWatchlistKey(item);
                  const saved = Boolean(savedKeys[wlKey]);
                  const playableKey = String(
                    item.rating_key || item.plex_rating_key || "",
                  ).trim();
                  const subtitle = formatCardSubtitle(item);
                  return (
                    <div
                      key={wlKey}
                      className="cp-card"
                      data-testid="curator-panel-title-card"
                    >
                      <div className="cp-card-poster">
                        {item.poster_url ? (
                          <img src={item.poster_url} alt="" loading="lazy" />
                        ) : (
                          <span className="material-symbols-outlined" aria-hidden="true">
                            movie
                          </span>
                        )}
                      </div>
                      <div className="cp-card-info">
                        <div className="cp-card-title">
                          {item.title}
                          {item.year ? ` (${item.year})` : ""}
                        </div>
                        {subtitle ? <div className="cp-card-meta">{subtitle}</div> : null}
                        <div className="cp-card-actions">
                          {playableKey ? (
                            <button
                              type="button"
                              className="cp-card-btn is-primary"
                              onClick={() => handlePlayCard(item)}
                            >
                              <span className="material-symbols-outlined" aria-hidden="true">
                                play_arrow
                              </span>
                              Play
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className={`cp-card-btn${saved ? " is-saved" : ""}`}
                            aria-pressed={saved}
                            disabled={savingKey === wlKey}
                            onClick={() => handleAddWatchlist(item)}
                          >
                            <span className="material-symbols-outlined" aria-hidden="true">
                              {saved ? "check" : "bookmark_add"}
                            </span>
                            {saved ? "On watchlist" : "Add to watchlist"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {extractMessageActions(msg).map((action, actionIdx) => {
                  const followUp = resolveActionFollowUp(action);
                  return (
                    <div
                      key={`cp-action-${action.type}-${actionIdx}`}
                      className={`cf-action-chip${followUp.status === "error" ? " is-error" : ""}`}
                    >
                      <span
                        className="material-symbols-outlined cf-action-icon"
                        aria-hidden="true"
                      >
                        {followUp.status === "error" ? "error" : "check_circle"}
                      </span>
                      <span>{followUp.label}</span>
                      {followUp.to && followUp.linkLabel ? (
                        <>
                          <span className="cf-action-sep" aria-hidden="true">
                            ·
                          </span>
                          <Link
                            to={followUp.to}
                            className="cf-action-link"
                            onClick={closeCuratorPanel}
                          >
                            {followUp.linkLabel}
                          </Link>
                        </>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            );
          })}

          {sending ? (
            streamingText ? (
              <div className="cp-them" data-testid="curator-panel-streaming">
                <p className="cp-them-text">{streamingText}</p>
              </div>
            ) : (
              <div className="cp-typing" data-testid="curator-panel-typing">
                <span className="cp-typing-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span>Thinking…</span>
              </div>
            )
          ) : null}

          {error ? (
            <div className="cp-error" role="alert" data-testid="curator-panel-error">
              {error}
            </div>
          ) : null}
        </div>

        <div className="cp-sugg" aria-label="Suggested prompts">
          {suggestions.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="cp-chip"
              disabled={sending}
              data-testid="curator-panel-suggestion"
              onClick={() => handleSend(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>

        <form
          className="cp-in"
          onSubmit={(event) => {
            event.preventDefault();
            handleSend();
          }}
        >
          <input
            ref={inputRef}
            type="text"
            className="cp-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={identity.placeholder}
            aria-label={identity.placeholder}
            data-testid="curator-panel-input"
            disabled={sending}
          />
          <button
            type="submit"
            className="cp-send"
            aria-label="Send message"
            data-testid="curator-panel-send"
            disabled={sending || !draft.trim()}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              arrow_upward
            </span>
          </button>
        </form>
      </section>
    </div>
  );
}
