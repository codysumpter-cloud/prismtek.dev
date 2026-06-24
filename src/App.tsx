import { useEffect, useMemo, useState } from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useSearchParams
} from "react-router-dom";
import {
  featuredGames,
  gameLibrary,
  homeBuildingBullets,
  homeConsultationBullets,
  linkDirectory,
  navItems,
  routeContent,
  type Action,
  type Game,
  type Highlight,
  type Section
} from "./siteData";
import { CommunityCenterPage } from "./CommunityCenterPage";
import { ArcadeGamesPage } from "./ArcadeGamesPage";
import { BuilderStudioPage } from "./BuilderStudioPage";
import { ContactPage } from "./ContactPage";
import { MemoryWallPage } from "./MemoryWallPage";
import { MissionControlPage } from "./MissionControlPage";
import { MyAccountPage } from "./MyAccountPage";
import { PixelStudioPage } from "./PixelStudioPage";
import { PlayGamePage } from "./PlayGamePage";
import { ProjectsPage } from "./ProjectsPage";
import { SchoolSafePage } from "./SchoolSafePage";
import { ServicesPage } from "./ServicesPage";
import { getGameRoute } from "./gamePlatform";
import {
  createSiteBuilderCssVars,
  getDefaultSiteBuilderDraft,
  normalizeSiteBuilderDraft,
  SITE_BUILDER_API_PATH,
  type SiteBuilderApiPayload,
  type SiteBuilderDraft
} from "./siteBuilder";
import "./styles.css";

type RuntimeStatus = {
  healthy: boolean;
  checkedAt?: string;
  publicChat?: {
    healthy: boolean;
    model?: string;
  };
  storage?: {
    healthy: boolean;
    driver: string;
    persistent: boolean;
  };
  builder?: {
    healthy: boolean;
    persistent: boolean;
    mode: string;
    aiReady: boolean;
  };
  mail?: {
    healthy: boolean;
    configured: boolean;
    provider: string;
    mode: string;
    relayReady: boolean;
    addresses?: {
      bmo?: string;
      owner?: string;
    };
  };
  legacyConsole?: {
    healthy: boolean;
    status: number | null;
    target?: string;
    error?: string;
  };
};

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
};

const logoPath = "/wp-content/uploads/2026/03/prismtek-logo-alpha-1.webp";
const CHAT_STORAGE_KEY = "prismtek-bmo-chat-v1";
const CHAT_MAX_LENGTH = 1200;
const STARTER_PROMPTS = [
  "What should I check out first on Prismtek?",
  "Which Prismtek games can I play right now?",
  "What is BMO and what can it help with here?"
];
const DEFAULT_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    content:
      "Hi, I’m BMO. I can help you explore Prismtek, point you to games and downloads, explain projects, and keep the public site honest about what is live versus what still belongs to private operator paths."
  }
];

function createMessageId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.round(performance.now?.() ?? 0)}`;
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
        message.role === "user" ? "user" : message.role === "assistant" ? "assistant" : null;
      const content = typeof message.content === "string" ? message.content.trim() : "";

      if (!role || !content) {
        return [];
      }

      return [
        {
          id: typeof message.id === "string" ? message.id : createMessageId(role),
          role,
          content
        }
      ];
    });

    return restored.length ? restored : DEFAULT_CHAT_MESSAGES;
  } catch {
    return DEFAULT_CHAT_MESSAGES;
  }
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

function ActionLink({ action }: { action: Action }) {
  const href = resolveSiteHref(action.href);
  const className = `button ${action.variant ?? "secondary"}`;
  if (isExternalLink(href) || href.endsWith(".zip")) {
    return (
      <a className={className} href={href} target="_blank" rel="noreferrer">
        {action.label}
      </a>
    );
  }

  return (
    <Link className={className} to={href}>
      {action.label}
    </Link>
  );
}

function SectionCard({ title, body, bullets }: Section) {
  return (
    <article className="panel">
      <h3 className="section-title">{title}</h3>
      <div className="section-body">
        {body.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      {bullets ? (
        <ul className="bullet-list">
          {bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

function HighlightGrid({ items }: { items: Highlight[] }) {
  return (
    <section className="highlights-grid">
      {items.map((item) => (
        <article className="highlight-card" key={item.title}>
          <h3>{item.title}</h3>
          <p>{item.body}</p>
        </article>
      ))}
    </section>
  );
}

function GameCard({ game }: { game: Game }) {
  return (
    <article className="game-card">
      <span className="game-tag">{game.tag}</span>
      <h3>{game.name}</h3>
      <p>{game.summary}</p>
      <div className="card-actions">
        <Link className="button primary" to={getGameRoute(game.slug)}>
          Open game hub
        </Link>
        <a className="button secondary" href={`/memory-wall-react/pixel-games/${game.slug}/`}>
          Play legacy build
        </a>
        <Link className="button ghost" to={`/pixel-arcade/?game=${game.slug}`}>
          Route alias
        </Link>
      </div>
    </article>
  );
}

function HomePage({ builderDraft }: { builderDraft: SiteBuilderDraft }) {
  useDocumentTitle("Prismtek");

  return (
    <div className="route-stack">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="eyebrow">{builderDraft.hero.eyebrow}</span>
            <h1>{builderDraft.hero.title}</h1>
            <p className="hero-copy">{builderDraft.hero.description}</p>
            <div className="hero-actions">
              <ActionLink action={{ label: builderDraft.hero.primaryLabel, href: builderDraft.hero.primaryHref, variant: "primary" }} />
              <ActionLink action={{ label: builderDraft.hero.secondaryLabel, href: builderDraft.hero.secondaryHref, variant: "secondary" }} />
              <ActionLink action={{ label: builderDraft.hero.ghostLabel, href: builderDraft.hero.ghostHref, variant: "ghost" }} />
            </div>
          </div>
          <div className="hero-card">
            <h2>Quick start</h2>
            <div className="quick-links">
              <Link className="pill-link" to="/arcade-games/">
                Open Arcade Games
              </Link>
              <Link className="pill-link" to="/pixel-studio/">
                Open Pixel Studio
              </Link>
              <Link className="pill-link" to="/my-account/">
                Open My Account
              </Link>
              <Link className="pill-link" to="/builder-studio/">
                Open Builder Studio
              </Link>
              <Link className="pill-link" to="/projects/">
                View Projects
              </Link>
              <Link className="pill-link" to="/downloads/">
                Downloads
              </Link>
            </div>
            <p className="body-copy">
              The site is now intentionally split: public React routes live here, while the
              authenticated runtime still stays behind the existing mission-control and account
              owner paths.
            </p>
            <p className="body-copy">{builderDraft.contact.cta}</p>
          </div>
        </div>
      </section>

      <section className="home-grid">
        <article className="panel compact span-6">
          <h2 className="section-title">{builderDraft.sections.featuredGamesTitle}</h2>
          <p className="section-body">{builderDraft.sections.featuredGamesBody}</p>
          <div className="game-chip-list">
            {featuredGames.map((game) => (
              <Link className="game-chip" to={getGameRoute(game.slug)} key={game.slug}>
                {game.name}
              </Link>
            ))}
          </div>
        </article>

        <article className="panel compact span-6">
          <h2 className="section-title">Services and delivery</h2>
          <p className="section-body">
            Prismtek now uses the public site to explain the real delivery lanes behind the stack:
            enterprise OpenClaw systems, browser-native products, and maintainable operator
            tooling.
          </p>
          <ul className="bullet-list">
            {homeConsultationBullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        </article>

        <article className="panel compact span-6">
          <h2 className="section-title">What I'm Building</h2>
          <p className="section-body">
            The goal is still the same: make the web feel playful again while shipping tools people
            can actually use every day, and back them with systems businesses can trust.
          </p>
          <ul className="bullet-list">
            {homeBuildingBullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        </article>

        <article className="panel compact span-6">
          <h2 className="section-title">{builderDraft.sections.missionControlTitle}</h2>
          <p className="section-body">{builderDraft.sections.missionControlBody}</p>
          <div className="action-row">
            <ActionLink action={{ label: "Open My Account", href: "/my-account/", variant: "primary" }} />
            <ActionLink action={{ label: "Prism Agent status", href: "/prism-agent/", variant: "secondary" }} />
            <ActionLink action={{ label: "Builder Studio", href: "/builder-studio/", variant: "ghost" }} />
          </div>
        </article>
      </section>
    </div>
  );
}

function GenericRoutePage({ routeKey }: { routeKey: string }) {
  const content = routeContent[routeKey];
  useDocumentTitle(content ? `${content.title} | Prismtek` : "Prismtek");

  if (!content) {
    return <NotFoundPage />;
  }

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">{content.eyebrow}</span>
        <div className="hero-grid">
          <div>
            <h1>{content.title}</h1>
            <p className="hero-copy">{content.description}</p>
            <div className="hero-actions">
              {content.actions.map((action) => (
                <ActionLink action={action} key={`${content.title}-${action.label}`} />
              ))}
            </div>
          </div>
          <div className="hero-card">
            <h2>Why this route matters</h2>
            <p className="body-copy">
              This page now belongs to the React site instead of the export archive. The content is
              public, readable, and connected to the real runtime owner paths that still matter.
            </p>
          </div>
        </div>
      </section>

      <HighlightGrid items={content.highlights} />

      <section className="sections-grid">
        {content.sections.map((section) => (
          <SectionCard key={section.title} {...section} />
        ))}
      </section>
    </div>
  );
}

function DownloadsPage() {
  useDocumentTitle("Downloads | Prismtek");

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Playable builds and assets</span>
        <div className="hero-grid">
          <div>
            <h1>Downloads</h1>
            <p className="hero-copy">
              The old downloads page mixed inline game logic, uploads, and community scripts. This
              React version keeps the route focused on launching builds and downloading the Prism
              Arcade starter template.
            </p>
            <div className="hero-actions">
              <ActionLink
                action={{
                  label: "Download starter template",
                  href: "/wp-content/uploads/pixel-games/templates/prism-arcade-starter-template.zip",
                  variant: "primary"
                }}
              />
              <ActionLink action={{ label: "Open Arcade Games", href: "/arcade-games/", variant: "secondary" }} />
              <ActionLink action={{ label: "Open Memory Wall app", href: "/memory-wall-react/", variant: "ghost" }} />
            </div>
          </div>
          <div className="hero-card">
            <h2>What stayed live</h2>
            <p className="body-copy">
              The copied memory-wall-react subtree and template asset path are preserved in the
              build, so existing playable links and starter-template downloads do not disappear.
            </p>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="game-grid-top">
          <div>
            <h2 className="section-title">Game library</h2>
            <p className="section-body">
              Launch any legacy build directly. The route alias for each game is also preserved.
            </p>
          </div>
        </div>
        <div className="games-grid">
          {gameLibrary.map((game) => (
            <GameCard game={game} key={game.slug} />
          ))}
        </div>
      </section>
    </div>
  );
}

function PrismAgentPage() {
  useDocumentTitle("Prism Agent | Prismtek");
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadStoredChatMessages());
  const [draft, setDraft] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const productionHost = isProductionHost();
  const publicChatHealthy = runtimeStatus?.publicChat?.healthy ?? runtimeStatus?.healthy ?? false;
  const legacyConsoleHealthy = runtimeStatus?.legacyConsole?.healthy === true;

  useEffect(() => {
    let cancelled = false;

    async function loadRuntimeStatus() {
      try {
        setStatusError(null);
        const response = await fetch("/api/runtime-status", {
          headers: { accept: "application/json" }
        });
        const payload = (await response.json()) as RuntimeStatus;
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

    loadRuntimeStatus();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-12)));
  }, [messages]);

  async function sendMessage(nextDraft: string) {
    const content = nextDraft.trim();
    if (!content || isSending || !publicChatHealthy) {
      return;
    }

    const nextUserMessage: ChatMessage = {
      id: createMessageId("user"),
      role: "user",
      content
    };
    const requestMessages = [...messages, nextUserMessage].slice(-8).map(({ role, content: body }) => ({
      role,
      content: body
    }));

    setMessages((current) => [...current, nextUserMessage]);
    setDraft("");
    setChatError(null);
    setIsSending(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json"
        },
        body: JSON.stringify({
          messages: requestMessages
        })
      });

      const payload = (await response.json()) as { reply?: string; error?: string };
      const reply = payload.reply;
      if (!response.ok || !reply) {
        throw new Error(payload.error || "BMO could not answer right now.");
      }

      setMessages((current) => [
        ...current,
        {
          id: createMessageId("assistant"),
          role: "assistant",
          content: reply
        }
      ]);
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

  const runtimeSummary = statusError
    ? `BMO runtime status could not be read: ${statusError}`
    : runtimeStatus === null
      ? "Checking the public BMO chat runtime..."
      : publicChatHealthy
        ? `Public BMO chat is live${runtimeStatus.publicChat?.model ? ` on ${runtimeStatus.publicChat.model}` : ""}.`
        : "Public BMO chat is not configured on this deployment yet.";
  const legacySummary =
    runtimeStatus?.legacyConsole == null
      ? "Checking legacy console status..."
      : runtimeStatus.legacyConsole.healthy
        ? `Legacy operator console is reachable${runtimeStatus.legacyConsole.status ? ` (HTTP ${runtimeStatus.legacyConsole.status})` : ""}.`
        : `Legacy operator console is offline${
            runtimeStatus.legacyConsole.status ? ` (HTTP ${runtimeStatus.legacyConsole.status})` : ""
          }. The public site-owned BMO chat stays available instead of handing you into a dead origin.`;

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">BMO on the web</span>
        <div className="hero-grid">
          <div>
            <h1>Prism Agent</h1>
            <p className="hero-copy">
              BMO now has a real site-owned chat entry point on prismtek.dev. Public chat runs
              here on the site itself, while the older operator console remains a separate advanced
              path that can be offline without taking the website down with it.
            </p>
            <div className="hero-actions">
              <a className="button primary" href="#bmo-chat">
                Start chatting
              </a>
              <Link className="button secondary" to="/my-account/">
                My Account
              </Link>
              <Link className="button secondary" to="/builder-studio/">
                Builder Studio
              </Link>
              {legacyConsoleHealthy ? (
                <ActionLink action={{ label: "Open advanced console", href: "/mission-control/", variant: "ghost" }} />
              ) : (
                <ActionLink action={{ label: "Contact Prismtek", href: "/contact-me/", variant: "ghost" }} />
              )}
            </div>
          </div>
          <div className="hero-card">
            <h2>How this is wired</h2>
            <p className="body-copy">
              The public page is React, the chat API is a Pages Function, and runtime health is
              checked before the site exposes any deeper handoff. Private console access stays
              separate instead of blocking the public chat path.
            </p>
            <p className="body-copy">
              Mail: {runtimeStatus?.mail?.mode || "checking"}.
              Builder: {runtimeStatus?.builder?.healthy ? "ready" : "warming up"}.
            </p>
          </div>
        </div>
      </section>

      <div className="status-stack">
        <div className="status-banner">{runtimeSummary}</div>
        <div className="status-banner secondary">{legacySummary}</div>
        {runtimeStatus?.storage ? (
          <div className="status-banner secondary">
            Public site storage is running on {runtimeStatus.storage.driver}
            {runtimeStatus.storage.persistent ? " with persistence." : " in preview-safe memory mode."}
          </div>
        ) : null}
      </div>

      <section className="panel prism-chat-panel" id="bmo-chat">
        <div className="chat-header">
          <div>
            <h2 className="section-title">Chat with BMO</h2>
            <p className="section-body">
              Ask about Prismtek projects, games, downloads, site routes, and what is public
              versus private in the current stack.
            </p>
          </div>
          <div className="status-chip-row">
            <span className={`status-chip ${publicChatHealthy ? "ok" : "warn"}`}>
              {publicChatHealthy ? "Public chat live" : "Public chat unavailable"}
            </span>
            <span className={`status-chip ${legacyConsoleHealthy ? "ok" : "muted"}`}>
              {legacyConsoleHealthy ? "Advanced console live" : "Advanced console offline"}
            </span>
            {productionHost ? null : <span className="status-chip muted">Preview deploy</span>}
          </div>
        </div>

        <div className="chat-transcript" role="log" aria-live="polite">
          {messages.map((message) => (
            <article className={`chat-message ${message.role}`} key={message.id}>
              <div className="chat-author">{message.role === "assistant" ? "BMO" : "You"}</div>
              <p>{message.content}</p>
            </article>
          ))}
          {isSending ? (
            <article className="chat-message assistant pending">
              <div className="chat-author">BMO</div>
              <p>Thinking...</p>
            </article>
          ) : null}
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
            Message
          </label>
          <textarea
            id="bmo-chat-draft"
            className="chat-input"
            name="draft"
            value={draft}
            onChange={(event) => setDraft(event.target.value.slice(0, CHAT_MAX_LENGTH))}
            placeholder={
              publicChatHealthy
                ? "Ask BMO what to play, where to start, or what Prismtek is building."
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
                onClick={() => setMessages(DEFAULT_CHAT_MESSAGES)}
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
      </section>

      <section className="panel">
        <h2 className="section-title">Runtime-aware handoff</h2>
        <p className="section-body">
          {legacyConsoleHealthy
            ? "The advanced operator console is reachable right now. Use it for deeper authenticated workflows, while the public BMO chat remains the fast front door."
            : productionHost
              ? "The old mission-control origin is still offline, so /mission-control now falls back cleanly to this page instead of exposing a broken 522."
              : "Preview deploys keep the public BMO chat visible, but the private console only belongs on the live production host."}
        </p>
      </section>
    </div>
  );
}

function PixelArcadeAliasPage() {
  const [searchParams] = useSearchParams();
  const gameSlug = searchParams.get("game");
  const match = useMemo(
    () => gameLibrary.find((game) => game.slug === gameSlug) ?? null,
    [gameSlug]
  );

  useEffect(() => {
    if (match) {
      window.location.replace(getGameRoute(match.slug));
    }
  }, [match]);

  useDocumentTitle("Pixel Arcade | Prismtek");

  return (
    <section className="hero">
      <span className="eyebrow">Route alias preserved</span>
      <h1>Pixel Arcade</h1>
      <p className="hero-copy">
        {match
          ? `Redirecting to ${match.name}...`
          : "The old pixel-arcade route now forwards into the preserved legacy game builds when a game slug is supplied."}
      </p>
      <div className="hero-actions">
        {match ? (
          <Link className="button primary" to={getGameRoute(match.slug)}>
            Open {match.name}
          </Link>
        ) : null}
        <Link className="button secondary" to="/downloads/">
          Browse downloads
        </Link>
        <Link className="button ghost" to="/arcade-games/">
          Back to arcade games
        </Link>
      </div>
    </section>
  );
}

function LinksPage() {
  useDocumentTitle("Links | Prismtek");

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Launch points</span>
        <div className="hero-grid">
          <div>
            <h1>Links</h1>
            <p className="hero-copy">
              A short route for the most useful Prismtek destinations: BMO, accounts, services,
              projects, downloads, and the broader GitHub surface.
            </p>
            <div className="hero-actions">
              <ActionLink action={{ label: "Open Prism Agent", href: "/prism-agent/", variant: "primary" }} />
              <ActionLink action={{ label: "Runtime status", href: "/prism-agent/", variant: "secondary" }} />
              <ActionLink
                action={{ label: "GitHub profile", href: "https://github.com/codysumpter-cloud", variant: "ghost" }}
              />
            </div>
          </div>
          <div className="hero-card">
            <h2>Operator note</h2>
            <p className="body-copy">
              This page replaces a duplicate export route with a real directory that can evolve with
              the stack.
            </p>
          </div>
        </div>
      </section>
      <section className="links-grid">
        {linkDirectory.map((link) => (
          <article className="info-card" key={link.title}>
            <h3>{link.title}</h3>
            <p>{link.body}</p>
          </article>
        ))}
      </section>
    </div>
  );
}

function NotFoundPage() {
  useDocumentTitle("Not Found | Prismtek");

  return (
    <section className="hero not-found">
      <span className="eyebrow">Route not found</span>
      <h1>That page is not here.</h1>
      <p className="hero-copy">
        The React migration keeps the important public routes live, but this path does not map to a
        current Prismtek page.
      </p>
      <div className="hero-actions">
        <Link className="button primary" to="/">
          Back home
        </Link>
        <Link className="button secondary" to="/projects/">
          View projects
        </Link>
        <Link className="button ghost" to="/prism-agent/">
          Open Prism Agent
        </Link>
      </div>
    </section>
  );
}

function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}

function ScrollToTop() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [location.pathname]);

  return null;
}

function Layout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/">
            <img src={logoPath} alt="Prismtek logo" />
            <div>
              <span className="brand-name">Prismtek</span>
              <span className="brand-subtitle">Playful systems. Real operator paths.</span>
            </div>
          </Link>

          <button
            className="mobile-nav-toggle"
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-controls="site-nav"
          >
            MENU
          </button>

          <div className="nav-wrap">
            <nav className="nav" id="site-nav" data-open={mobileOpen}>
              {navItems.map((item) => (
                <NavLink className="nav-link" end={item.href === "/"} key={item.href} to={item.href}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="header-actions">
            <Link className="button ghost" to="/my-account/">
              My Account
            </Link>
            <Link className="button primary" to="/prism-agent/">
              Open BMO
            </Link>
          </div>
        </div>
      </header>

      <main className="site-main page">{children}</main>

      <div className="footer-spacer" />

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="footer-title">Prismtek</div>
          <div>
            React front end on Cloudflare Pages with BMO, accounts, and admin-only Mission
            Control. Enterprise runtime and operator-contract work extends into AutoMindLab Stack.
          </div>
          <div>Copyright © 2026 Prismtek.</div>
        </div>
      </footer>
    </div>
  );
}

function RoutedApp({ builderDraft }: { builderDraft: SiteBuilderDraft }) {
  return (
    <>
      <ScrollToTop />
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage builderDraft={builderDraft} />} />
          <Route path="/arcade-games" element={<ArcadeGamesPage />} />
          <Route path="/pixel-studio" element={<PixelStudioPage />} />
          <Route path="/community-center" element={<CommunityCenterPage />} />
          <Route path="/memory-wall" element={<MemoryWallPage />} />
          <Route path="/mission-control-web" element={<MissionControlPage />} />
          <Route path="/builder-studio" element={<BuilderStudioPage />} />
          <Route path="/prism-creatures" element={<GenericRoutePage routeKey="/prism-creatures" />} />
          <Route path="/my-account" element={<MyAccountPage />} />
          <Route path="/school-safe" element={<SchoolSafePage />} />
          <Route path="/student-safety" element={<GenericRoutePage routeKey="/student-safety" />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/downloads" element={<DownloadsPage />} />
          <Route path="/links" element={<LinksPage />} />
          <Route path="/contact-me" element={<ContactPage />} />
          <Route path="/build-log" element={<GenericRoutePage routeKey="/build-log" />} />
          <Route path="/prism-agent" element={<PrismAgentPage />} />
          <Route path="/pixel-arcade" element={<PixelArcadeAliasPage />} />
          <Route path="/play/:slug" element={<PlayGamePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Layout>
    </>
  );
}

export default function App() {
  const [builderDraft, setBuilderDraft] = useState<SiteBuilderDraft>(() => getDefaultSiteBuilderDraft());

  useEffect(() => {
    let cancelled = false;

    async function loadBuilderDraft() {
      try {
        const response = await fetch(SITE_BUILDER_API_PATH, {
          headers: {
            accept: "application/json"
          }
        });
        if (!response.ok) {
          throw new Error(`Builder draft request failed with HTTP ${response.status}`);
        }

        const payload = (await response.json()) as SiteBuilderApiPayload;
        if (!cancelled) {
          setBuilderDraft(normalizeSiteBuilderDraft(payload.draft));
        }
      } catch {
        if (!cancelled) {
          setBuilderDraft(getDefaultSiteBuilderDraft());
        }
      }
    }

    void loadBuilderDraft();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    const root = document.documentElement;
    const vars = createSiteBuilderCssVars(builderDraft);
    for (const [key, value] of Object.entries(vars)) {
      root.style.setProperty(key, value);
    }
  }, [builderDraft]);

  return (
    <BrowserRouter>
      <RoutedApp builderDraft={builderDraft} />
    </BrowserRouter>
  );
}

