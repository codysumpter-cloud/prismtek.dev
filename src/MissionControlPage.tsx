import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import workstationManifest from "./data/workstation-manifest.json";
import {
  fetchJson,
  formatDate,
  type ChatroomMessage,
  type ContinuitySnapshot,
  type RuntimeStatus,
  type SessionPayload,
  type ScoreEntry,
  usePageMeta
} from "./liveShared";

type WorkstationManifest = typeof workstationManifest;
type AccountPayload = SessionPayload & {
  account: null | {
    email: string;
    isAdmin: boolean;
    role: string;
  };
};

type DiagnosticAction = {
  id: string;
  name: string;
  endpoint: string;
  description: string;
};

type ManifestEntry = {
  id: string;
  title: string;
  description: string;
  meta: string;
  kind: "document" | "validation" | "profile" | "skill";
};

const DIAGNOSTIC_ACTIONS: DiagnosticAction[] = [
  {
    id: "runtime",
    name: "Refresh runtime",
    endpoint: "/api/runtime-status",
    description: "Checks public chat, storage, and legacy console health."
  },
  {
    id: "session",
    name: "Inspect session",
    endpoint: "/wp-json/prismtek/v1/session",
    description: "Shows the public player session and enabled capabilities."
  },
  {
    id: "continuity",
    name: "Read continuity",
    endpoint: "/wp-json/prismtek/v1/continuity",
    description: "Reads the latest repo, MacBook, and website continuity snapshots."
  },
  {
    id: "leaderboard",
    name: "Check Flappy board",
    endpoint: "/wp-json/prismtek/v1/leaderboards?game=flappy-pixel&window=weekly",
    description: "Verifies the flagship weekly leaderboard is answering."
  },
  {
    id: "chatroom",
    name: "Check lobby chat",
    endpoint: "/wp-json/prismtek/v1/chatroom?room=lobby&limit=5",
    description: "Verifies the shared public chatroom is live."
  },
  {
    id: "mail",
    name: "Check AgentMail",
    endpoint: "/api/agentmail-status",
    description: "Shows whether BMO and Prismtek inbox routing is fully configured."
  }
];

function PanelCard(props: {
  title: string;
  description: string;
  meta?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <article className="info-card workstation-card">
      <h3>{props.title}</h3>
      <p>{props.description}</p>
      {props.meta ? <code className="operator-meta">{props.meta}</code> : null}
      {props.actionLabel && props.onAction ? (
        <button className="button compact ghost" type="button" onClick={props.onAction}>
          {props.actionLabel}
        </button>
      ) : null}
    </article>
  );
}

function statusTone(status: ContinuitySnapshot["status"]) {
  switch (status) {
    case "ok":
      return "ok";
    case "error":
      return "warn";
    case "stale":
      return "muted";
    default:
      return "secondary";
  }
}

function formatJson(payload: unknown) {
  return JSON.stringify(payload, null, 2);
}

export function MissionControlPage() {
  usePageMeta({
    title: "Mission Control | Prismtek",
    description: "Mission Control is Prismtek's admin-oriented workstation surface for approved operator accounts.",
    path: "/mission-control-web/",
    robots: "noindex, nofollow"
  });
  const [account, setAccount] = useState<AccountPayload | null>(null);
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [leaders, setLeaders] = useState<ScoreEntry[]>([]);
  const [lobbyMessages, setLobbyMessages] = useState<ChatroomMessage[]>([]);
  const [continuitySnapshots, setContinuitySnapshots] = useState<ContinuitySnapshot[]>([]);
  const [selectedManifestId, setSelectedManifestId] = useState<string>("runbook");
  const [diagnosticOutput, setDiagnosticOutput] = useState<string>("Run a diagnostic to inspect a live site surface.");
  const [diagnosticBusyId, setDiagnosticBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const manifest = workstationManifest as WorkstationManifest;

  const manifestEntries = useMemo<ManifestEntry[]>(
    () => [
      ...manifest.documentShortcuts.map((item) => ({
        id: item.id,
        title: item.name,
        description: item.description,
        meta: item.path,
        kind: "document" as const
      })),
      ...manifest.validationActions.map((item) => ({
        id: item.id,
        title: item.name,
        description: item.description,
        meta: item.command,
        kind: "validation" as const
      })),
      ...manifest.runtimeProfiles.map((item) => ({
        id: item.id,
        title: item.name,
        description: item.description,
        meta: item.command,
        kind: "profile" as const
      })),
      ...manifest.skillActions.map((item) => ({
        id: item.skillId,
        title: item.skillId,
        description: item.description,
        meta: item.command || item.path || "documentation",
        kind: "skill" as const
      }))
    ],
    [manifest]
  );

  const selectedManifest = manifestEntries.find((item) => item.id === selectedManifestId) ?? manifestEntries[0] ?? null;
  const isAdmin = account?.account?.isAdmin === true;

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const accountPayload = await fetchJson<AccountPayload>("/wp-json/prismtek/v1/account/me");

        if (!cancelled) {
          setAccount(accountPayload);
        }

        if (!accountPayload.account?.isAdmin) {
          if (!cancelled) {
            setRuntimeStatus(null);
            setSession(accountPayload);
            setLeaders([]);
            setLobbyMessages([]);
            setContinuitySnapshots([]);
            setError(null);
          }
          return;
        }

        const [runtime, sessionPayload, leaderboardPayload, chatroomPayload, continuityPayload] = await Promise.all([
          fetchJson<RuntimeStatus>("/api/runtime-status"),
          fetchJson<SessionPayload>("/wp-json/prismtek/v1/session"),
          fetchJson<{ entries: ScoreEntry[] }>("/wp-json/prismtek/v1/leaderboards?game=flappy-pixel&window=weekly"),
          fetchJson<{ messages: ChatroomMessage[] }>("/wp-json/prismtek/v1/chatroom?room=lobby&limit=5"),
          fetchJson<{ snapshots: ContinuitySnapshot[] }>("/wp-json/prismtek/v1/continuity")
        ]);

        if (!cancelled) {
          setRuntimeStatus(runtime);
          setSession(sessionPayload);
          setLeaders(leaderboardPayload.entries || []);
          setLobbyMessages(chatroomPayload.messages || []);
          setContinuitySnapshots(continuityPayload.snapshots || []);
          setError(null);
        }
      } catch (nextError) {
        if (!cancelled) {
          setError(nextError instanceof Error ? nextError.message : "Mission Control could not load.");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (account && !isAdmin) {
    return (
      <div className="route-stack">
        <section className="hero">
          <span className="eyebrow">Admin-only workstation</span>
          <div className="hero-grid">
            <div>
              <h1>Mission Control is restricted.</h1>
              <p className="hero-copy">
                This route now requires an authorized Prismtek account. Public visitors should use
                Prism Agent, Pixel Studio, and the public arcade surfaces instead.
              </p>
              <div className="hero-actions">
                <Link className="button primary" to="/my-account/">
                  Open My Account
                </Link>
                <Link className="button secondary" to="/prism-agent/">
                  Open Prism Agent
                </Link>
                <Link className="button ghost" to="/contact-me/">
                  Contact Prismtek
                </Link>
              </div>
            </div>
            <div className="hero-card">
              <h2>Current account</h2>
              <p className="body-copy">
                Signed in: {account.loggedIn ? "yes" : "no"}.
                Email: {account.account?.email || "guest"}.
                Role: {account.account?.role || "guest"}.
              </p>
              <p className="body-copy">Mission Control stays hidden unless the account is explicitly admin-enabled.</p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  async function runDiagnostic(action: DiagnosticAction) {
    setDiagnosticBusyId(action.id);
    try {
      const payload = await fetchJson<unknown>(action.endpoint);
      setDiagnosticOutput(formatJson(payload));
    } catch (nextError) {
      setDiagnosticOutput(
        formatJson({
          ok: false,
          error: nextError instanceof Error ? nextError.message : "Diagnostic failed."
        })
      );
    } finally {
      setDiagnosticBusyId(null);
    }
  }

  async function copyMeta(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setDiagnosticOutput(`Copied to clipboard:\n${value}`);
    } catch {
      setDiagnosticOutput(`Clipboard access was blocked.\n\n${value}`);
    }
  }

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Web workstation, not a desktop wrapper</span>
        <div className="hero-grid">
          <div>
            <h1>Mission Control</h1>
            <p className="hero-copy">
              This route is now a real HTML workstation for Prismtek.dev. It keeps the useful
              operator concepts from the Windows app surface, but re-expresses them as site-native
              diagnostics, continuity views, public controls, and live shared state instead of
              pretending the browser can act like a PowerShell desktop shell. Access is now
              restricted to admin accounts.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/prism-agent/">
                Chat with BMO
              </Link>
              <Link className="button secondary" to="/pixel-studio/">
                Open Pixel Studio
              </Link>
              <Link className="button secondary" to="/builder-studio/">
                Open Builder Studio
              </Link>
              <Link className="button ghost" to="/contact-me/">
                Contact Prismtek
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>Live operator snapshot</h2>
            <p className="body-copy">
              Public chat: {runtimeStatus?.publicChat?.healthy ? "live" : "not configured"}.
              Storage: {runtimeStatus?.storage?.driver || "checking"}.
              Builder: {runtimeStatus?.builder?.healthy ? runtimeStatus.builder.mode : "not ready"}.
              Legacy console:{" "}
              {runtimeStatus?.legacyConsole?.healthy
                ? `reachable (${runtimeStatus.legacyConsole.status})`
                : "offline or protected"}.
            </p>
            <p className="body-copy">
              Session: {session?.playerName || "loading"}.
              Mail: {runtimeStatus?.mail?.mode || "checking"}.
              Capabilities:{" "}
              {session
                ? Object.entries(session.capabilities)
                    .filter(([, enabled]) => enabled)
                    .map(([key]) => key)
                    .join(", ")
                : "loading"}.
            </p>
            {error ? <p className="chat-error">{error}</p> : null}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="game-platform-card-top">
          <div>
            <h2 className="section-title">Continuity feed</h2>
            <p className="section-body">
              Repo, MacBook, website, and Codex status all land in the same shared snapshot format.
            </p>
          </div>
          <div className="status-chip-row">
            {continuitySnapshots.map((entry) => (
              <span className={`status-chip ${statusTone(entry.status)}`} key={entry.surface}>
                {entry.label}: {entry.status}
              </span>
            ))}
          </div>
        </div>
        <div className="continuity-grid">
          {continuitySnapshots.map((entry) => (
            <article className="game-platform-card continuity-card" key={entry.surface}>
              <div className="challenge-card-top">
                <strong>{entry.label}</strong>
                <span className={`status-chip ${statusTone(entry.status)}`}>{entry.status}</span>
              </div>
              <p>{entry.summary}</p>
              {entry.details ? <p className="section-body">{entry.details}</p> : null}
              <div className="meta-pill-row">
                {entry.branch ? <span className="status-chip muted">{entry.branch}</span> : null}
                {entry.commit ? <span className="status-chip muted">{entry.commit.slice(0, 7)}</span> : null}
                <span className="status-chip muted">{formatDate(entry.updatedAt)}</span>
              </div>
              {entry.sourceUrl ? (
                <a className="button compact ghost" href={entry.sourceUrl} target="_blank" rel="noreferrer">
                  Open source
                </a>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <section className="panel mission-control-grid">
        <div className="mission-control-column">
          <div className="game-platform-card">
            <div className="game-platform-card-top">
              <div>
                <h2 className="section-title">Workstation map</h2>
                <p className="section-body">
                  Derived from the Windows workstation manifest, but rendered as a usable web
                  control surface.
                </p>
              </div>
            </div>
            <div className="mission-control-manifest-list">
              {manifestEntries.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`mission-control-item ${item.id === selectedManifest?.id ? "active" : ""}`}
                  onClick={() => setSelectedManifestId(item.id)}
                >
                  <strong>{item.title}</strong>
                  <span>{item.kind}</span>
                </button>
              ))}
            </div>
          </div>

          {selectedManifest ? (
            <div className="game-platform-card">
              <div className="game-platform-card-top">
                <div>
                  <h3>{selectedManifest.title}</h3>
                  <p>{selectedManifest.description}</p>
                </div>
                <span className="status-chip muted">{selectedManifest.kind}</span>
              </div>
              <code className="operator-meta">{selectedManifest.meta}</code>
              <div className="hero-actions">
                <button className="button compact secondary" type="button" onClick={() => void copyMeta(selectedManifest.meta)}>
                  Copy reference
                </button>
                <button
                  className="button compact ghost"
                  type="button"
                  onClick={() => setDiagnosticOutput(selectedManifest.meta)}
                >
                  Send to console
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="mission-control-column">
          <div className="game-platform-card">
            <div className="game-platform-card-top">
              <div>
                <h2 className="section-title">Site diagnostics</h2>
                <p className="section-body">These actions are live API checks, not placeholders.</p>
              </div>
            </div>
            <div className="diagnostic-grid">
              {DIAGNOSTIC_ACTIONS.map((action) => (
                <PanelCard
                  key={action.id}
                  title={action.name}
                  description={action.description}
                  meta={action.endpoint}
                  actionLabel={diagnosticBusyId === action.id ? "Running..." : "Run"}
                  onAction={() => {
                    void runDiagnostic(action);
                  }}
                />
              ))}
            </div>
            <pre className="diagnostic-console">{diagnosticOutput}</pre>
          </div>

          <div className="game-platform-card">
            <div className="game-platform-card-top">
              <div>
                <h2 className="section-title">Public activity</h2>
                <p className="section-body">
                  The web workstation tracks live leaderboard and community signals from the same
                  shared platform layer the games use.
                </p>
              </div>
            </div>
            <div className="mission-control-activity-grid">
              <div className="leaderboard-card">
                <h3>Flappy weekly leaders</h3>
                <ol className="leaderboard-list">
                  {leaders.slice(0, 5).map((entry) => (
                    <li key={entry.id}>
                      <span>{entry.playerName}</span>
                      <strong>{entry.score}</strong>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="leaderboard-card">
                <h3>Lobby chat</h3>
                <div className="community-transcript">
                  {lobbyMessages.slice(-5).map((message) => (
                    <article className="chat-message assistant" key={message.id}>
                      <div className="chat-author">{message.author}</div>
                      <p>{message.message}</p>
                      <span className="chat-timestamp">{formatDate(message.createdAt)}</span>
                    </article>
                  ))}
                </div>
              </div>
              <div className="leaderboard-card">
                <h3>Builder and mail</h3>
                <p className="body-copy">
                  Builder Studio: {runtimeStatus?.builder?.healthy ? "ready" : "warming up"}.
                  Mail relay: {runtimeStatus?.mail?.relayReady ? "ready" : runtimeStatus?.mail?.mode || "checking"}.
                </p>
                <div className="meta-pill-row">
                  <span className="status-chip secondary">{runtimeStatus?.publicChat?.model || "model pending"}</span>
                  <span className="status-chip muted">{runtimeStatus?.mail?.addresses?.owner || "prismtek@agentmail.to"}</span>
                  <span className="status-chip muted">{runtimeStatus?.mail?.addresses?.bmo || "bmo-tron@agentmail.to"}</span>
                </div>
                <div className="hero-actions">
                  <Link className="button compact secondary" to="/builder-studio/">
                    Open Builder
                  </Link>
                  <Link className="button compact ghost" to="/contact-me/">
                    Open Contact
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
