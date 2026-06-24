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
  useDocumentTitle
} from "./liveShared";

type WorkstationManifest = typeof workstationManifest;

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
  useDocumentTitle("Mission Control | Prismtek");
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [leaders, setLeaders] = useState<ScoreEntry[]>([]);
  const [lobbyMessages, setLobbyMessages] = useState<ChatroomMessage[]>([]);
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
  const continuitySnapshots = runtimeStatus?.continuity?.snapshots ?? [];

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [runtime, sessionPayload, leaderboardPayload, chatroomPayload] = await Promise.all([
          fetchJson<RuntimeStatus>("/api/runtime-status"),
          fetchJson<SessionPayload>("/wp-json/prismtek/v1/session"),
          fetchJson<{ entries: ScoreEntry[] }>("/wp-json/prismtek/v1/leaderboards?game=flappy-pixel&window=weekly"),
          fetchJson<{ messages: ChatroomMessage[] }>("/wp-json/prismtek/v1/chatroom?room=lobby&limit=5")
        ]);

        if (!cancelled) {
          setRuntimeStatus(runtime);
          setSession(sessionPayload);
          setLeaders(leaderboardPayload.entries || []);
          setLobbyMessages(chatroomPayload.messages || []);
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
              pretending the browser can act like a PowerShell desktop shell.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/prism-agent/">
                Chat with BMO
              </Link>
              <Link className="button secondary" to="/pixel-studio/">
                Open Pixel Studio
              </Link>
              <Link className="button ghost" to="/arcade-games/">
                Open Arcade Games
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>Live operator snapshot</h2>
            <p className="body-copy">
              Public chat: {runtimeStatus?.publicChat?.healthy ? "live" : "not configured"}.
              Storage: {runtimeStatus?.storage?.driver || "checking"}.
              Legacy console:{" "}
              {runtimeStatus?.legacyConsole?.healthy
                ? `reachable (${runtimeStatus.legacyConsole.status})`
                : "offline or protected"}.
            </p>
            <p className="body-copy">
              Session: {session?.playerName || "loading"}.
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
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
