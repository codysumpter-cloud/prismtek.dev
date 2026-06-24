import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import workstationManifest from "./data/workstation-manifest.json";
import { MissionControlDashboard, type ControlEvent, type DiagnosticId } from "./OperatorDashboard";
import {
  fetchJson,
  formatDate,
  type ContinuitySnapshot,
  type RuntimeStatus,
  type SessionPayload,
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

type ManifestEntry = {
  id: string;
  title: string;
  description: string;
  meta: string;
  kind: "document" | "validation" | "profile" | "skill";
};

const DIAGNOSTICS: Record<DiagnosticId, { endpoint: string; description: string }> = {
  runtime: {
    endpoint: "/api/runtime-status",
    description: "Checks public chat, storage, builder, and legacy console health."
  },
  session: {
    endpoint: "/wp-json/prismtek/v1/session",
    description: "Shows the current public player session and capabilities."
  },
  continuity: {
    endpoint: "/wp-json/prismtek/v1/continuity",
    description: "Reads the latest repo, website, and runtime continuity snapshots."
  },
  mail: {
    endpoint: "/api/agentmail-status",
    description: "Shows whether BMO and owner inbox routing is configured."
  }
};

function buildSnapshotEvents(
  runtimeStatus: RuntimeStatus | null,
  continuitySnapshots: ContinuitySnapshot[],
  session: SessionPayload | null,
  loadedAt: string | null
): ControlEvent[] {
  const at = loadedAt || new Date().toISOString();

  return [
    {
      id: "evt-runtime",
      at,
      actor: "runtime-router",
      tone: runtimeStatus?.healthy ? "secondary" : "warn",
      title: runtimeStatus?.healthy ? "Runtime sweep healthy" : "Runtime sweep degraded",
      detail: `Public chat: ${runtimeStatus?.publicChat?.healthy ? "ready" : "check"}. Storage: ${runtimeStatus?.storage?.persistent ? "persistent" : "ephemeral"}.`
    },
    {
      id: "evt-builder",
      at,
      actor: "builder-studio",
      tone: runtimeStatus?.builder?.healthy ? "secondary" : "muted",
      title: runtimeStatus?.builder?.healthy ? "Builder surface reachable" : "Builder surface needs proof",
      detail: `Mode: ${runtimeStatus?.builder?.mode || "unknown"}. AI ready: ${runtimeStatus?.builder?.aiReady ? "yes" : "no"}.`
    },
    {
      id: "evt-mail",
      at,
      actor: "agentmail-ops",
      tone: runtimeStatus?.mail?.relayReady ? "secondary" : "warn",
      title: runtimeStatus?.mail?.relayReady ? "AgentMail relay ready" : "AgentMail relay blocked",
      detail: `Provider: ${runtimeStatus?.mail?.provider || "unknown"}. Mode: ${runtimeStatus?.mail?.mode || "unknown"}.`
    },
    {
      id: "evt-continuity",
      at,
      actor: "continuity-monitor",
      tone: continuitySnapshots.some((item) => item.status === "error") ? "warn" : "secondary",
      title: `Continuity sync sees ${continuitySnapshots.length} surfaces`,
      detail: continuitySnapshots.map((item) => `${item.label}: ${item.status}`).join(" · ") || "No continuity snapshots yet."
    },
    {
      id: "evt-session",
      at,
      actor: "operator-gate",
      tone: session?.loggedIn ? "secondary" : "muted",
      title: session?.loggedIn ? "Operator session available" : "Guest session active",
      detail: `Player: ${session?.playerName || "loading"}.`
    }
  ];
}

export function MissionControlPage() {
  usePageMeta({
    title: "Mission Control | Prismtek",
    description: "Prismtek admin workstation.",
    path: "/mission-control-web/",
    robots: "noindex, nofollow"
  });

  const [account, setAccount] = useState<AccountPayload | null>(null);
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [continuitySnapshots, setContinuitySnapshots] = useState<ContinuitySnapshot[]>([]);
  const [selectedManifestId, setSelectedManifestId] = useState<string>("runbook");
  const [diagnosticOutput, setDiagnosticOutput] = useState<string>("Run a diagnostic to inspect a live site surface.");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshAt, setLastRefreshAt] = useState<string | null>(null);
  const [manualEvents, setManualEvents] = useState<ControlEvent[]>([]);
  const manifest = workstationManifest as WorkstationManifest;

  const manifestEntries = useMemo<ManifestEntry[]>(
    () => [
      ...manifest.documentShortcuts.map((item) => ({ id: item.id, title: item.name, description: item.description, meta: item.path, kind: "document" as const })),
      ...manifest.validationActions.map((item) => ({ id: item.id, title: item.name, description: item.description, meta: item.command, kind: "validation" as const })),
      ...manifest.runtimeProfiles.map((item) => ({ id: item.id, title: item.name, description: item.description, meta: item.command, kind: "profile" as const })),
      ...manifest.skillActions.map((item) => ({ id: item.skillId, title: item.skillId, description: item.description, meta: item.command || "documentation", kind: "skill" as const }))
    ],
    [manifest]
  );

  const selectedManifest = manifestEntries.find((item) => item.id === selectedManifestId) ?? manifestEntries[0] ?? null;
  const isAdmin = account?.account?.isAdmin === true;

  const loadControlPlane = useCallback(async () => {
    setRefreshing(true);
    try {
      const accountPayload = await fetchJson<AccountPayload>("/wp-json/prismtek/v1/account/me");
      setAccount(accountPayload);

      if (!accountPayload.account?.isAdmin) {
        setSession(accountPayload);
        setRuntimeStatus(null);
        setContinuitySnapshots([]);
        setLastRefreshAt(new Date().toISOString());
        return;
      }

      const [runtime, sessionPayload, continuityPayload] = await Promise.all([
        fetchJson<RuntimeStatus>("/api/runtime-status"),
        fetchJson<SessionPayload>("/wp-json/prismtek/v1/session"),
        fetchJson<{ snapshots: ContinuitySnapshot[] }>("/wp-json/prismtek/v1/continuity")
      ]);

      const refreshedAt = new Date().toISOString();
      setRuntimeStatus(runtime);
      setSession(sessionPayload);
      setContinuitySnapshots(continuityPayload.snapshots || []);
      setLastRefreshAt(refreshedAt);
    } catch (error) {
      setDiagnosticOutput(String(error instanceof Error ? error.message : error));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadControlPlane();
  }, [loadControlPlane]);

  useEffect(() => {
    if (!isAdmin || !autoRefresh) {
      return;
    }

    const interval = window.setInterval(() => {
      void loadControlPlane();
    }, 15000);

    return () => window.clearInterval(interval);
  }, [autoRefresh, isAdmin, loadControlPlane]);

  const derivedEvents = useMemo(
    () => buildSnapshotEvents(runtimeStatus, continuitySnapshots, session, lastRefreshAt),
    [continuitySnapshots, lastRefreshAt, runtimeStatus, session]
  );

  const eventFeed = useMemo(() => [...manualEvents, ...derivedEvents], [manualEvents, derivedEvents]);

  async function runDiagnostic(id: DiagnosticId) {
    const target = DIAGNOSTICS[id];
    const startedAt = new Date().toISOString();

    try {
      const payload = await fetchJson<unknown>(target.endpoint);
      setDiagnosticOutput(JSON.stringify(payload, null, 2));
      setManualEvents((current) => [
        {
          id: `manual-${id}-${startedAt}`,
          at: startedAt,
          actor: id,
          tone: "secondary" as const,
          title: `Diagnostic ${id} returned`,
          detail: target.description
        },
        ...current
      ].slice(0, 12));
    } catch (error) {
      const message = String(error instanceof Error ? error.message : error);
      setDiagnosticOutput(message);
      setManualEvents((current) => [
        {
          id: `manual-${id}-${startedAt}`,
          at: startedAt,
          actor: id,
          tone: "warn" as const,
          title: `Diagnostic ${id} failed`,
          detail: message
        },
        ...current
      ].slice(0, 12));
    }
  }

  if (account && !isAdmin) {
    return (
      <section className="hero">
        <span className="eyebrow">Admin-only workstation</span>
        <h1>Mission Control is restricted.</h1>
        <p className="hero-copy">
          Use Prism Agent, Builder Studio, Pixel Studio, and the public arcade surfaces instead.
        </p>
        <div className="hero-actions">
          <Link className="button primary" to="/my-account/">My Account</Link>
          <Link className="button secondary" to="/prism-agent/">Prism Agent</Link>
        </div>
      </section>
    );
  }

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Browser-first operator workstation</span>
        <div className="hero-grid">
          <div>
            <h1>Mission Control</h1>
            <p className="hero-copy">Live operators, active runs, queue state, schedules, approvals, and diagnostics in one control plane.</p>
            <div className="hero-actions">
              <button className="button primary" type="button" onClick={() => void loadControlPlane()}>
                {refreshing ? "Refreshing..." : "Refresh control plane"}
              </button>
              <button className="button secondary" type="button" onClick={() => setAutoRefresh((current) => !current)}>
                Auto refresh: {autoRefresh ? "on" : "off"}
              </button>
              <Link className="button ghost" to="/builder-studio/">Open Builder Studio</Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>Live operator snapshot</h2>
            <p className="body-copy">
              Runtime: {runtimeStatus?.healthy ? "healthy" : "degraded or checking"}. Builder: {runtimeStatus?.builder?.healthy ? runtimeStatus.builder.mode : "not ready"}. Mail: {runtimeStatus?.mail?.mode || "checking"}.
            </p>
            <p className="body-copy">
              Session: {session?.playerName || "loading"}. Continuity surfaces: {continuitySnapshots.length}. Last refresh: {lastRefreshAt ? formatDate(lastRefreshAt) : "not yet"}.
            </p>
          </div>
        </div>
      </section>

      <MissionControlDashboard
        runtimeStatus={runtimeStatus}
        continuitySnapshots={continuitySnapshots}
        session={session}
        eventFeed={eventFeed}
        manifestEntries={manifestEntries}
        selectedManifestId={selectedManifest?.id || ""}
        onSelectManifest={setSelectedManifestId}
        onRunDiagnostic={runDiagnostic}
        onRefresh={() => void loadControlPlane()}
        autoRefresh={autoRefresh}
        lastRefreshAt={lastRefreshAt}
        refreshing={refreshing}
      />

      <section className="panel">
        <div className="game-platform-card-top">
          <div>
            <h2 className="section-title">Continuity feed</h2>
            <p className="section-body">Repo, website, and runtime snapshots land in one shared format.</p>
          </div>
        </div>
        <div className="continuity-grid">
          {continuitySnapshots.map((entry) => (
            <article className="game-platform-card continuity-card" key={entry.surface}>
              <div className="challenge-card-top">
                <strong>{entry.label}</strong>
                <span className={`status-chip ${entry.status === "ok" ? "secondary" : entry.status === "error" ? "warn" : "muted"}`}>{entry.status}</span>
              </div>
              <p>{entry.summary}</p>
              <div className="meta-pill-row">
                {entry.branch ? <span className="status-chip muted">{entry.branch}</span> : null}
                {entry.commit ? <span className="status-chip muted">{entry.commit.slice(0, 7)}</span> : null}
                <span className="status-chip muted">{formatDate(entry.updatedAt)}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="game-platform-card-top">
          <div>
            <h2 className="section-title">Diagnostic console</h2>
            <p className="section-body">Latest raw diagnostic payload from the live site APIs.</p>
          </div>
        </div>
        <pre className="diagnostic-console">{diagnosticOutput}</pre>
      </section>
    </div>
  );
}
