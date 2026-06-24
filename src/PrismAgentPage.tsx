import { startTransition, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { fetchJson, formatDate, useDocumentTitle, type RuntimeStatus } from "./liveShared";

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
  createdAt: string;
};

const CHAT_STORAGE_KEY = "prismtek-bmo-chat-v2";
const CHAT_PREFS_KEY = "prismtek-bmo-chat-prefs-v1";
const CHAT_MAX_LENGTH = 1200;
const STARTER_PROMPTS = [
  "Help me like a normal AI assistant.",
  "Help me plan my day.",
  "Explain something clearly for me.",
  "Help me write a better message.",
  "Brainstorm a product idea with me.",
  "Which arcade game should I start with?"
];

const DEFAULT_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    createdAt: new Date().toISOString(),
    content:
      "Hi hi. I'm BMO. Talk to me like a real assistant. I can help with ideas, writing, planning, games, Prismtek questions, and everyday problem-solving, and I'll stay honest when something lives outside the public site."
  }
];

type ChatPreferences = {
  voiceEnabled: boolean;
  motionEnabled: boolean;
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

function loadStoredChatMessages(): ChatMessage[] {
  if (typeof window === "undefined") {
    return DEFAULT_CHAT_MESSAGES;
  }

  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_CHAT_MESSAGES;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return DEFAULT_CHAT_MESSAGES;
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

    return restored.length ? restored : DEFAULT_CHAT_MESSAGES;
  } catch {
    return DEFAULT_CHAT_MESSAGES;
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
  useDocumentTitle("Prism Agent | Prismtek");

  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadStoredChatMessages());
  const [draft, setDraft] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [preferences, setPreferences] = useState<ChatPreferences>(() => loadStoredPreferences());
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenMessageRef = useRef<string>("");

  const productionHost = isProductionHost();
  const statusLoading = runtimeStatus === null && statusError === null;
  const publicChatHealthy = runtimeStatus?.publicChat?.healthy ?? runtimeStatus?.healthy ?? false;
  const legacyConsoleHealthy = runtimeStatus?.legacyConsole?.healthy === true;
  const latestAssistantMessage = useMemo(
    () => [...messages].reverse().find((message) => message.role === "assistant") ?? null,
    [messages]
  );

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
    ? "Warming up the public chat lane..."
    : !publicChatHealthy
    ? "The public chat lane is offline, so I'm not going to fake it."
    : isSending
      ? "Thinking..."
      : "Ready to chat, help, and point you toward what is actually live.";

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

    void loadRuntimeStatus();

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

  async function sendMessage(nextDraft: string) {
    const content = nextDraft.trim();
    if (!content || isSending || !publicChatHealthy) {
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
      ? "Checking the public BMO runtime..."
      : publicChatHealthy
        ? `Public BMO chat is live${runtimeStatus.publicChat?.model ? ` on ${runtimeStatus.publicChat.model}` : ""}.`
        : "Public BMO chat is not available on this deployment yet.";

  const supportLine = publicChatHealthy
    ? "Mission Control stays private. This page is the public BMO chat lane."
    : "Public chat is offline on this deployment, so I am not going to fake a reply.";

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
            <h1>Prism Agent</h1>
            <p className="hero-copy">
              This is the public BMO chat for Prismtek. Treat it like a real assistant, not a help
              widget. Ask broad questions, brainstorm, plan, write, or dive into Prismtek itself.
            </p>
            <div className="hero-actions">
              <a className="button primary" href="#bmo-chat">
                Start chatting
              </a>
              <ActionButton href="/my-account/" label="My Account" variant="secondary" />
              {legacyConsoleHealthy ? (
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
                {preferences.voiceEnabled ? "Voice replies on" : voiceSupported ? "Voice replies off" : "Voice not supported"}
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
                Ask anything you would ask a strong chatbot. I can help with general thinking work
                too, and I know the public Prismtek routes when you want site-grounded answers.
              </p>
            </div>
            <div className="status-chip-row">
              <span className={`status-chip ${publicChatHealthy ? "ok" : "warn"}`}>
                {publicChatHealthy ? "Chat ready" : "Chat unavailable"}
              </span>
            </div>
          </div>

          <div className="chat-transcript chat-transcript--bmo" role="log" aria-live="polite">
            {messages.map((message) => (
              <article className={`chat-message ${message.role}`} key={message.id}>
                <div className="chat-meta-row">
                  <div className="chat-author">
                    {message.role === "assistant" ? "BMO" : "You"}
                    {message.role === "assistant" ? <span className="chat-badge">pixel pal</span> : null}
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
            {STARTER_PROMPTS.map((prompt) => (
              <button
                className="starter-prompt"
                key={prompt}
                type="button"
                onClick={() => {
                  void sendMessage(prompt);
                }}
                disabled={!publicChatHealthy || isSending}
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
                publicChatHealthy
                  ? "Message BMO about Prismtek, games, product ideas, coding, writing, or anything else you want help thinking through."
                  : "Public chat is still coming online for this deployment."
              }
              disabled={!publicChatHealthy || isSending}
              rows={5}
            />
            <div className="chat-form-meta">
              <span>{draft.length}/{CHAT_MAX_LENGTH}</span>
              <div className="hero-actions">
                <button
                  className="button ghost"
                  type="button"
                  onClick={() => {
                    if (typeof window !== "undefined" && "speechSynthesis" in window) {
                      window.speechSynthesis.cancel();
                    }
                    setMessages(DEFAULT_CHAT_MESSAGES);
                    setChatError(null);
                    lastSpokenMessageRef.current = "";
                  }}
                  disabled={isSending}
                >
                  Reset chat
                </button>
                <button
                  className="button primary"
                  type="submit"
                  disabled={!publicChatHealthy || isSending || !draft.trim()}
                >
                  {isSending ? "Sending..." : "Send to BMO"}
                </button>
              </div>
            </div>
            {chatError ? <div className="chat-error">{chatError}</div> : null}
          </form>

          <div className="agent-support-note">
            <p>{runtimeSummary}</p>
            <p>{supportLine}</p>
          </div>
      </section>
    </div>
  );
}
