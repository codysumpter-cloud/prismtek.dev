import { startTransition, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import {
  fetchJson,
  formatDate,
  usePageMeta,
  type RuntimeStatus,
  type SessionPayload
} from "./liveShared";
import {
  BMO_COMMAND_CONCEPTS,
  BMO_COMPANION_MODES,
  BMO_CREATURE_TYPES,
  BMO_PROVIDER_LADDER,
  BMO_RUNTIME_SIGNALS,
  BMO_WORLD_SYSTEMS,
  DONOR_REPO_CARDS,
  KAIROS_EVENTS
} from "./operatorAppCatalog";

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
  createdAt: string;
};

type ChatPreferences = {
  voiceEnabled: boolean;
  motionEnabled: boolean;
};

type ChatMode = "site" | "operator";

const CHAT_STORAGE_KEY = "prismtek-bmo-chat-v3";
const CHAT_PREFS_KEY = "prismtek-bmo-chat-prefs-v1";
const CHAT_MAX_LENGTH = 1200;

const STARTER_PROMPTS: Record<ChatMode, string[]> = {
  site: [
    "Help me like a normal AI assistant.",
    "Explain something clearly for me.",
    "Help me write a better message.",
    "Brainstorm a product idea with me.",
    "Which arcade game should I start with?",
    "What can Prismtek do right now?"
  ],
  operator: [
    "Help me debug a production issue.",
    "Give me a clean implementation plan.",
    "Help me write a stronger system prompt.",
    "Compare two architecture options for me.",
    "Turn this idea into a roadmap.",
    "Help me repair a broken deployment."
  ]
};

function createMessageId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.round(performance.now?.() ?? 0)}`;
}

function isExternalLink(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

function isProductionHost() {
  if (typeof window === "undefined") {
    return false;
  }

  return window.location.hostname === "prismtek.dev" || window.location.hostname === "www.prismtek.dev";
}

function resolveSiteHref(href: string) {
  if (!isProductionHost() && href === "/mission-control/") {
    return "https://prismtek.dev/mission-control/";
  }

  return href;
}

function createDefaultChatMessages(mode: ChatMode, accountName = ""): ChatMessage[] {
  const greeting = accountName ? `Hey ${accountName}, ` : "Hey there. ";
  const content =
    mode === "operator"
      ? `${greeting}full BMO is unlocked for this Prismtek account. I can help like an operator-grade thinking partner with debugging, architecture, prompts, planning, and concrete next steps. I still will not fake private execution from the public site.`
      : "Hi hi. I'm BMO. This is the public chat lane, so you can use me like a real assistant for everyday help, ideas, writing, and Prismtek questions. Sign in if you want the fuller account-aware BMO lane.";

  return [
    {
      id: `welcome-${mode}`,
      role: "assistant",
      createdAt: new Date().toISOString(),
      content
    }
  ];
}

function loadStoredChatMessages(fallbackMessages: ChatMessage[]): ChatMessage[] {
  if (typeof window === "undefined") {
    return fallbackMessages;
  }

  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) {
      return fallbackMessages;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return fallbackMessages;
    }

    const restored = parsed.flatMap((message) => {
      if (!message || typeof message !== "object") {
        return [];
      }

      const role: ChatMessage["role"] | null =
        message.role === "assistant" ? "assistant" : message.role === "user" ? "user" : null;
      const content = typeof message.content === "string" ? message.content.trim() : "";
      const createdAt =
        typeof message.createdAt === "string" && message.createdAt ? message.createdAt : new Date().toISOString();

      if (!role || !content) {
        return [];
      }

      return [
        {
          id: typeof message.id === "string" ? message.id : createMessageId(role),
          role,
          content,
          createdAt
        }
      ];
    });

    return restored.length ? restored : fallbackMessages;
  } catch {
    return fallbackMessages;
  }
}

function loadStoredPreferences(): ChatPreferences {
  const defaultMotionEnabled =
    typeof window === "undefined" ? true : !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (typeof window === "undefined") {
    return { voiceEnabled: false, motionEnabled: defaultMotionEnabled };
  }

  try {
    const raw = window.localStorage.getItem(CHAT_PREFS_KEY);
    if (!raw) {
      return { voiceEnabled: false, motionEnabled: defaultMotionEnabled };
    }

    const parsed = JSON.parse(raw);
    return {
      voiceEnabled: Boolean(parsed?.voiceEnabled),
      motionEnabled:
        typeof parsed?.motionEnabled === "boolean" ? parsed.motionEnabled : defaultMotionEnabled
    };
  } catch {
    return { voiceEnabled: false, motionEnabled: defaultMotionEnabled };
  }
}

function pickSpeechVoice(voices: SpeechSynthesisVoice[]) {
  const preferredNames = ["Samantha", "Google US English", "Microsoft Jenny", "Microsoft Aria"];

  for (const preferred of preferredNames) {
    const match = voices.find((voice) => voice.name.includes(preferred));
    if (match) {
      return match;
    }
  }

  return voices.find((voice) => voice.lang.toLowerCase().startsWith("en")) ?? null;
}

function ActionButton({
  href,
  label,
  variant
}: {
  href: string;
  label: string;
  variant: "primary" | "secondary" | "ghost";
}) {
  const resolvedHref = resolveSiteHref(href);
  const className = `button ${variant}`;

  if (isExternalLink(resolvedHref)) {
    return (
      <a className={className} href={resolvedHref} target="_blank" rel="noreferrer">
        {label}
      </a>
    );
  }

  return (
    <Link className={className} to={resolvedHref}>
      {label}
    </Link>
  );
}

function BmoAvatar({
  mode,
  motionEnabled
}: {
  mode: "ready" | "thinking" | "speaking" | "offline";
  motionEnabled: boolean;
}) {
  return (
    <div className="bmo-stage">
      <div className={`bmo-avatar ${motionEnabled ? "motion-on" : "motion-off"}`} data-mode={mode}>
        <div className="bmo-arm left" />
        <div className="bmo-arm right" />
        <div className="bmo-body">
          <div className="bmo-screen">
            <div className="bmo-face">
              <span className="bmo-eye left" />
              <span className="bmo-eye right" />
              <span className="bmo-mouth" />
              <span className="bmo-cheek left" />
              <span className="bmo-cheek right" />
            </div>
            <div className="bmo-eq">
              <span />
              <span />
              <span />
            </div>
          </div>
          <div className="bmo-controls">
            <span className="bmo-button square" />
            <span className="bmo-button round primary" />
            <span className="bmo-button round secondary" />
            <span className="bmo-dpad" />
          </div>
        </div>
        <div className="bmo-leg left" />
        <div className="bmo-leg right" />
        <div className="bmo-shadow" />
      </div>
    </div>
  );
}

export function PrismAgentPage() {
  usePageMeta({
    title: "BMO | Prismtek",
    description:
      "Chat with BMO on Prismtek for general help, product questions, and deeper account-aware support when you sign in.",
    path: "/prism-agent/"
  });

  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [chatMode, setChatMode] = useState<ChatMode>("site");
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadStoredChatMessages(createDefaultChatMessages("site"))
  );
  const [draft, setDraft] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [preferences, setPreferences] = useState<ChatPreferences>(() => loadStoredPreferences());
  const [selectedCreatureId, setSelectedCreatureId] = useState(BMO_CREATURE_TYPES[0]?.id ?? "tengu");
  const [selectedKairosEventId, setSelectedKairosEventId] = useState(KAIROS_EVENTS[0]?.id ?? "none");
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenMessageRef = useRef<string>("");
  const lastUnlockStateRef = useRef<boolean | null>(null);

  const productionHost = isProductionHost();
  const statusLoading = runtimeStatus === null && statusError === null;
  const publicChatHealthy = runtimeStatus?.publicChat?.healthy ?? runtimeStatus?.healthy ?? false;
  const legacyConsoleHealthy = runtimeStatus?.legacyConsole?.healthy === true;
  const latestAssistantMessage = useMemo(
    () => [...messages].reverse().find((message) => message.role === "assistant") ?? null,
    [messages]
  );
  const fullChatUnlocked = session?.loggedIn === true;
  const signedInName =
    session?.account?.displayName || session?.profile?.displayName || session?.playerName || "there";
  const assistantBadge = chatMode === "operator" ? "full BMO" : "public lane";
  const starterPrompts = STARTER_PROMPTS[chatMode];
  const selectedCreature =
    BMO_CREATURE_TYPES.find((item) => item.id === selectedCreatureId) ?? BMO_CREATURE_TYPES[0];
  const selectedKairosEvent =
    KAIROS_EVENTS.find((item) => item.id === selectedKairosEventId) ?? KAIROS_EVENTS[0];

  const avatarMode: "ready" | "thinking" | "speaking" | "offline" = statusLoading
    ? "thinking"
    : !publicChatHealthy
      ? "offline"
      : isSending
        ? "thinking"
        : preferences.voiceEnabled && voiceSupported
          ? "speaking"
          : "ready";

  const presenceLine = statusLoading
    ? "Warming up the live chat lane..."
    : !publicChatHealthy
      ? "The live chat lane is offline, so I am not going to fake it."
      : isSending
        ? "Thinking through the next move..."
        : chatMode === "operator"
          ? "Full BMO is online and ready to think like a serious operator."
          : "Public BMO is online and ready to chat like a real assistant.";

  useEffect(() => {
    let cancelled = false;

    async function loadRuntimeStatus() {
      try {
        setStatusError(null);
        const payload = await fetchJson<RuntimeStatus>("/api/runtime-status");
        if (!cancelled) {
          setRuntimeStatus(payload);
        }
      } catch (error) {
        if (!cancelled) {
          setRuntimeStatus(null);
          setStatusError(error instanceof Error ? error.message : "Unable to read runtime status.");
        }
      }
    }

    async function loadSession() {
      try {
        setSessionError(null);
        const payload = await fetchJson<SessionPayload>("/wp-json/prismtek/v1/account/me");
        if (!cancelled) {
          setSession(payload);
        }
      } catch (error) {
        if (!cancelled) {
          setSession(null);
          setSessionError(error instanceof Error ? error.message : "Unable to read account session.");
        }
      }
    }

    void loadRuntimeStatus();
    void loadSession();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    setVoiceSupported("speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined");
  }, []);

  useEffect(() => {
    const previous = lastUnlockStateRef.current;
    if (previous === fullChatUnlocked) {
      return;
    }

    lastUnlockStateRef.current = fullChatUnlocked;
    const nextMode: ChatMode = fullChatUnlocked ? "operator" : "site";
    setChatMode(nextMode);
    setMessages(createDefaultChatMessages(nextMode, fullChatUnlocked ? signedInName : ""));
    setDraft("");
    setChatError(null);
    lastSpokenMessageRef.current = "";
  }, [fullChatUnlocked, signedInName]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-12)));
  }, [messages]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(CHAT_PREFS_KEY, JSON.stringify(preferences));
  }, [preferences]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, isSending]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !voiceSupported ||
      !preferences.voiceEnabled ||
      !latestAssistantMessage ||
      latestAssistantMessage.id === lastSpokenMessageRef.current
    ) {
      return;
    }

    const synthesis = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(latestAssistantMessage.content);
    const voices = synthesis.getVoices();
    const selectedVoice = pickSpeechVoice(voices);

    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }

    utterance.rate = 1.04;
    utterance.pitch = 1.08;
    utterance.volume = 0.92;

    synthesis.cancel();
    synthesis.speak(utterance);
    lastSpokenMessageRef.current = latestAssistantMessage.id;

    return () => {
      synthesis.cancel();
    };
  }, [latestAssistantMessage, preferences.voiceEnabled, voiceSupported]);

  function resetChat(nextMode = chatMode) {
    setMessages(createDefaultChatMessages(nextMode, nextMode === "operator" ? signedInName : ""));
    setDraft("");
    setChatError(null);
    lastSpokenMessageRef.current = "";
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function activateMode(nextMode: ChatMode) {
    if (nextMode === "operator" && !fullChatUnlocked) {
      return;
    }

    setChatMode(nextMode);
    resetChat(nextMode);
  }

  async function sendMessage(nextDraft: string) {
    const content = nextDraft.trim();
    if (!content || isSending || !publicChatHealthy) {
      return;
    }

    if (chatMode === "operator" && !fullChatUnlocked) {
      setChatError("Sign in to unlock the full BMO operator lane.");
      return;
    }

    const nextUserMessage: ChatMessage = {
      id: createMessageId("user"),
      role: "user",
      content,
      createdAt: new Date().toISOString()
    };
    const requestMessages = [...messages, nextUserMessage].slice(-8).map(({ role, content: body }) => ({
      role,
      content: body
    }));

    startTransition(() => {
      setMessages((current) => [...current, nextUserMessage]);
    });
    setDraft("");
    setChatError(null);
    setIsSending(true);

    try {
      const payload = await fetchJson<{ reply?: string; error?: string }>("/api/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          mode: chatMode,
          messages: requestMessages
        })
      });

      const reply = payload.reply;
      if (!reply) {
        throw new Error(payload.error || "BMO could not answer right now.");
      }

      startTransition(() => {
        setMessages((current) => [
          ...current,
          {
            id: createMessageId("assistant"),
            role: "assistant",
            content: reply,
            createdAt: new Date().toISOString()
          }
        ]);
      });
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "BMO could not answer right now.");
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  function handleComposerKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(draft);
    }
  }

  const runtimeSummary = statusError
    ? `Runtime check failed: ${statusError}`
    : runtimeStatus === null
      ? "Checking the live BMO runtime..."
      : publicChatHealthy
        ? `Live BMO chat is ready${runtimeStatus.publicChat?.model ? ` on ${runtimeStatus.publicChat.model}` : ""}.`
        : "Live BMO chat is not available on this deployment yet.";

  const unlockLine = fullChatUnlocked
    ? `Signed in as ${signedInName}. Full BMO is unlocked for this account.`
    : "Public BMO is open to everyone, but the fuller account-aware operator lane unlocks after sign-in.";

  const supportLine = fullChatUnlocked
    ? "Use this lane for heavier thinking work, planning, debugging, and concrete next steps. Private execution still stays honest and scoped."
    : "Use this lane like a strong public chatbot. Sign in when you want the stronger operator-style BMO experience.";

  return (
    <div className="route-stack prism-agent-route">
      <section className="hero prism-agent-hero">
        <div className="agent-hero-grid">
          <div className="agent-hero-visual">
            <BmoAvatar mode={avatarMode} motionEnabled={preferences.motionEnabled} />
            <div className="agent-speech-bubble">
              <span className="eyebrow">BMO online</span>
              <p>{presenceLine}</p>
            </div>
          </div>

          <div className="agent-hero-copy">
            <span className="eyebrow">A real BMO front door</span>
            <h1>BMO</h1>
            <p className="hero-copy">
              BMO is Prismtek&apos;s built-in assistant for questions, planning, writing help, and
              product guidance. Guests get a strong public chat lane, and signed-in users unlock
              the fuller account-aware BMO experience for deeper support.
            </p>
            <div className="hero-actions">
              <a className="button primary" href="#bmo-chat">
                Start chatting
              </a>
              <ActionButton href="/my-account/" label={fullChatUnlocked ? "Manage account" : "Sign in for full BMO"} variant="secondary" />
              {legacyConsoleHealthy && fullChatUnlocked ? (
                <ActionButton href="/mission-control/" label="Advanced console" variant="ghost" />
              ) : (
                <ActionButton href="/contact-me/" label="Contact Prismtek" variant="ghost" />
              )}
            </div>
            <div className="agent-toggle-row">
              <button
                className={`status-chip ${preferences.voiceEnabled ? "ok" : "muted"}`}
                type="button"
                disabled={!voiceSupported}
                onClick={() =>
                  setPreferences((current) => ({
                    ...current,
                    voiceEnabled: !current.voiceEnabled
                  }))
                }
              >
                {preferences.voiceEnabled
                  ? "Voice replies on"
                  : voiceSupported
                    ? "Voice replies off"
                    : "Voice not supported"}
              </button>
              <button
                className={`status-chip ${preferences.motionEnabled ? "ok" : "muted"}`}
                type="button"
                onClick={() =>
                  setPreferences((current) => ({
                    ...current,
                    motionEnabled: !current.motionEnabled
                  }))
                }
              >
                {preferences.motionEnabled ? "Motion on" : "Reduced motion"}
              </button>
              <span className={`status-chip ${fullChatUnlocked ? "ok" : "warn"}`}>
                {fullChatUnlocked ? "Full BMO unlocked" : "Public chat preview"}
              </span>
              {productionHost ? null : <span className="status-chip muted">Preview deploy</span>}
            </div>
          </div>
        </div>
      </section>

      <section className="panel prism-chat-panel prism-chat-panel--bmo prism-chat-panel--wide" id="bmo-chat">
        <div className="chat-header">
          <div>
            <h2 className="section-title">Chat with BMO</h2>
            <p className="section-body">
              Ask anything you would ask a strong chatbot. Public chat stays open. Sign in to unlock
              the fuller operator lane.
            </p>
          </div>
          <div className="status-chip-row">
            <span className={`status-chip ${publicChatHealthy ? "ok" : "warn"}`}>
              {publicChatHealthy ? "Chat ready" : "Chat unavailable"}
            </span>
          </div>
        </div>

        <div className="agent-mode-grid" role="tablist" aria-label="BMO chat lanes">
          <button
            className={`agent-mode-button ${chatMode === "site" ? "active" : ""}`}
            type="button"
            onClick={() => activateMode("site")}
            aria-pressed={chatMode === "site"}
          >
            Public BMO
            <span>Open to everyone</span>
          </button>
          <button
            className={`agent-mode-button ${chatMode === "operator" ? "active" : ""}`}
            type="button"
            onClick={() => activateMode("operator")}
            aria-pressed={chatMode === "operator"}
            disabled={!fullChatUnlocked}
          >
            Full BMO
            <span>{fullChatUnlocked ? "Unlocked for your account" : "Sign in required"}</span>
          </button>
        </div>

        <div className="agent-access-card">
          <strong>{unlockLine}</strong>
          <p>{supportLine}</p>
          <div className="hero-actions">
            {fullChatUnlocked ? (
              <ActionButton href="/my-account/" label="Account settings" variant="secondary" />
            ) : (
              <ActionButton href="/my-account/" label="Create account or sign in" variant="primary" />
            )}
            <ActionButton href="/downloads/" label="Downloads" variant="ghost" />
          </div>
          {sessionError ? <p className="agent-runtime-note">{sessionError}</p> : null}
        </div>

        <div className="chat-transcript chat-transcript--bmo" role="log" aria-live="polite">
          {messages.map((message) => (
            <article className={`chat-message ${message.role}`} key={message.id}>
              <div className="chat-meta-row">
                <div className="chat-author">
                  {message.role === "assistant" ? "BMO" : "You"}
                  {message.role === "assistant" ? <span className="chat-badge">{assistantBadge}</span> : null}
                </div>
                <time className="chat-timestamp" dateTime={message.createdAt}>
                  {formatDate(message.createdAt)}
                </time>
              </div>
              <p>{message.content}</p>
            </article>
          ))}
          {isSending ? (
            <article className="chat-message assistant pending">
              <div className="chat-meta-row">
                <div className="chat-author">
                  BMO
                  <span className="chat-badge">thinking</span>
                </div>
              </div>
              <div className="typing-dots" aria-label="BMO is thinking">
                <span />
                <span />
                <span />
              </div>
            </article>
          ) : null}
          <div ref={transcriptEndRef} />
        </div>

        <div className="starter-prompt-row">
          {starterPrompts.map((prompt) => (
            <button
              className="starter-prompt"
              key={prompt}
              type="button"
              onClick={() => {
                void sendMessage(prompt);
              }}
              disabled={!publicChatHealthy || isSending || (chatMode === "operator" && !fullChatUnlocked)}
            >
              {prompt}
            </button>
          ))}
        </div>

        <form className="chat-form" onSubmit={handleSubmit}>
          <label className="chat-label" htmlFor="bmo-chat-draft">
            Message BMO
          </label>
          <textarea
            id="bmo-chat-draft"
            className="chat-input"
            name="draft"
            value={draft}
            onChange={(event) => setDraft(event.target.value.slice(0, CHAT_MAX_LENGTH))}
            onKeyDown={handleComposerKeyDown}
            placeholder={
              !publicChatHealthy
                ? "Public chat is still coming online for this deployment."
                : chatMode === "operator"
                  ? "Ask for serious help with debugging, architecture, plans, prompts, or product thinking."
                  : "Ask BMO anything: writing, planning, games, Prismtek questions, or everyday problem-solving."
            }
            disabled={!publicChatHealthy || isSending || (chatMode === "operator" && !fullChatUnlocked)}
            rows={5}
          />
          <div className="chat-form-meta">
            <span>{draft.length}/{CHAT_MAX_LENGTH}</span>
            <div className="hero-actions">
              <button className="button ghost" type="button" onClick={() => resetChat()} disabled={isSending}>
                Reset chat
              </button>
              <button
                className="button primary"
                type="submit"
                disabled={
                  !publicChatHealthy ||
                  isSending ||
                  !draft.trim() ||
                  (chatMode === "operator" && !fullChatUnlocked)
                }
              >
                {isSending ? "Sending..." : "Send to BMO"}
              </button>
            </div>
          </div>
          {chatError ? <div className="chat-error">{chatError}</div> : null}
        </form>

        <p className="agent-runtime-note">{runtimeSummary}</p>
      </section>

      <section className="panel prism-chat-panel prism-chat-panel--wide">
        <div className="chat-header">
          <div>
            <h2 className="section-title">BMO companion deck</h2>
            <p className="section-body">
              Imported from the private <code>BMO-app</code> donor and translated into the live Prismtek
              surface. This keeps the creature, Kairos, and companion ideas visible without pretending the
              whole donor runtime is already the production stack.
            </p>
          </div>
          <div className="status-chip-row">
            <span className="status-chip ok">BMO-app donor wired in</span>
            <span className="status-chip muted">browser-first preview</span>
          </div>
        </div>

        <div className="sections-grid">
          <article className="panel compact">
            <div className="capability-head">
              <h3 className="section-title">Companion modes</h3>
              <span className="status-chip muted">imported behavior map</span>
            </div>
            <ul className="bullet-list compact">
              {BMO_COMPANION_MODES.map((item) => (
                <li key={item.id}>
                  <strong>{item.name}</strong> — {item.summary}
                </li>
              ))}
            </ul>
          </article>

          <article className="panel compact">
            <div className="capability-head">
              <h3 className="section-title">Creature roster</h3>
              <span className="status-chip muted">select a buddy lane</span>
            </div>
            <div className="game-chip-list">
              {BMO_CREATURE_TYPES.map((item) => (
                <button
                  className={`button ${item.id === selectedCreature.id ? "primary" : "ghost"}`}
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedCreatureId(item.id)}
                >
                  {item.name}
                </button>
              ))}
            </div>
            <div className="status-banner secondary" style={{ marginTop: "1rem" }}>
              <strong>{selectedCreature.name}</strong> — {selectedCreature.temperament}; ideal for {selectedCreature.specialty}.
            </div>
          </article>

          <article className="panel compact">
            <div className="capability-head">
              <h3 className="section-title">Kairos world state</h3>
              <span className="status-chip muted">Prismo's World import</span>
            </div>
            <div className="game-chip-list">
              {KAIROS_EVENTS.map((item) => (
                <button
                  className={`button ${item.id === selectedKairosEvent.id ? "secondary" : "ghost"}`}
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedKairosEventId(item.id)}
                >
                  {item.name}
                </button>
              ))}
            </div>
            <div className="status-banner secondary" style={{ marginTop: "1rem" }}>
              <strong>{selectedKairosEvent.name}</strong> — {selectedKairosEvent.effect}
            </div>
          </article>

          <article className="panel compact">
            <div className="capability-head">
              <h3 className="section-title">Runtime resilience</h3>
              <span className="status-chip muted">network and error donor</span>
            </div>
            <p className="section-body">
              The latest donor commits added explicit network posture and stronger error handling. The
              live site keeps the same honesty rule: show degraded posture instead of pretending nothing broke.
            </p>
            <ul className="bullet-list compact">
              {BMO_RUNTIME_SIGNALS.map((item) => (
                <li key={item.id}>
                  <strong>{item.name}</strong> — {item.summary}
                </li>
              ))}
            </ul>
            <div className="status-banner secondary" style={{ marginTop: "1rem" }}>
              {statusLoading
                ? "Live runtime status is still loading."
                : publicChatHealthy
                  ? `Live BMO chat lane is healthy${runtimeStatus?.publicChat?.model ? ` on ${runtimeStatus.publicChat.model}` : ""}.`
                  : "Live BMO chat lane is degraded right now, so the donor-inspired status cues matter even more."}
            </div>
          </article>

          <article className="panel compact">
            <div className="capability-head">
              <h3 className="section-title">World systems</h3>
              <span className="status-chip muted">Prismo's World systems</span>
            </div>
            <ul className="bullet-list compact">
              {BMO_WORLD_SYSTEMS.map((item) => (
                <li key={item.id}>
                  <strong>{item.name}</strong> — {item.summary}
                </li>
              ))}
            </ul>
          </article>

          <article className="panel compact">
            <div className="capability-head">
              <h3 className="section-title">Provider ladder</h3>
              <span className="status-chip muted">donor routing idea</span>
            </div>
            <p className="section-body">
              The donor app used a browser-visible provider ladder. The live site keeps runtime ownership honest,
              but these priorities still help shape fallbacks and UI expectations.
            </p>
            <div className="game-chip-list">
              {BMO_PROVIDER_LADDER.map((item) => (
                <span className="game-chip" key={item}>
                  {item}
                </span>
              ))}
            </div>
            <ul className="bullet-list compact" style={{ marginTop: "1rem" }}>
              {BMO_COMMAND_CONCEPTS.map((item) => (
                <li key={item.id}>
                  <strong>{item.command}</strong> — {item.summary}
                </li>
              ))}
              <li><strong>Identity sync</strong> from the donor app is preserved conceptually here through the signed-in account lane and live session posture.</li>
            </ul>
          </article>
        </div>

        <article className="agent-access-card" style={{ marginTop: "1rem" }}>
          <strong>Private donor repos now mapped into the live site</strong>
          <ul className="bullet-list compact">
            {DONOR_REPO_CARDS.map((item) => (
              <li key={item.id}>
                <strong>{item.name}</strong> feeds <strong>{item.route}</strong> as a {item.role.toLowerCase()}.
              </li>
            ))}
          </ul>
          <div className="hero-actions">
            <ActionButton href="/builder-studio/" label="Open Builder Studio" variant="secondary" />
            <ActionButton href="/projects/" label="See project lanes" variant="ghost" />
          </div>
        </article>
      </section>
    </div>
  );
}
