import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import workstationManifest from "./data/workstation-manifest.json";
import { MissionControlDashboard } from "./MissionControlDashboard";
import { fetchJson, formatDate, type ContinuitySnapshot, type RuntimeStatus, type SessionPayload, usePageMeta } from "./liveShared";

type WorkstationManifest = typeof workstationManifest;
type AccountPayload = SessionPayload & { account: null | { email: string; isAdmin: boolean; role: string } };
type ManifestEntry = { id: string; title: string; description: string; meta: string; kind: "document" | "validation" | "profile" | "skill" };
const DIAGNOSTICS = [
  ["runtime", "/api/runtime-status", "Checks runtime health."],
  ["session", "/wp-json/prismtek/v1/session", "Checks public session state."],
  ["continuity", "/wp-json/prismtek/v1/continuity", "Reads shared continuity snapshots."],
  ["mail", "/api/agentmail-status", "Checks AgentMail routing."]
] as const;

function tone(status: string) {
  if (["ok", "running", "active"].includes(status)) return "secondary";
  if (["error", "blocked"].includes(status)) return "warn";
  return "muted";
}

export function MissionControlPage() {
  usePageMeta({ title: "Mission Control | Prismtek", description: "Prismtek admin workstation.", path: "/mission-control-web/", robots: "noindex, nofollow" });
  const [account, setAccount] = useState<AccountPayload | null>(null);
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [continuitySnapshots, setContinuitySnapshots] = useState<ContinuitySnapshot[]>([]);
  const [selectedManifestId, setSelectedManifestId] = useState<string>("runbook");
  const [diagnosticOutput, setDiagnosticOutput] = useState<string>("Run a diagnostic to inspect a live site surface.");
  const manifest = workstationManifest as WorkstationManifest;

  const manifestEntries = useMemo<ManifestEntry[]>(() => [
    ...manifest.documentShortcuts.map((item) => ({ id: item.id, title: item.name, description: item.description, meta: item.path, kind: "document" as const })),
    ...manifest.validationActions.map((item) => ({ id: item.id, title: item.name, description: item.description, meta: item.command, kind: "validation" as const })),
    ...manifest.runtimeProfiles.map((item) => ({ id: item.id, title: item.name, description: item.description, meta: item.command, kind: "profile" as const })),
    ...manifest.skillActions.map((item) => ({ id: item.skillId, title: item.skillId, description: item.description, meta: item.command || "documentation", kind: "skill" as const }))
  ], [manifest]);
  const selectedManifest = manifestEntries.find((item) => item.id === selectedManifestId) ?? manifestEntries[0] ?? null;
  const isAdmin = account?.account?.isAdmin === true;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const accountPayload = await fetchJson<AccountPayload>("/wp-json/prismtek/v1/account/me");
      if (cancelled) return;
      setAccount(accountPayload);
      if (!accountPayload.account?.isAdmin) {
        setSession(accountPayload);
        return;
      }
      const [runtime, sessionPayload, continuityPayload] = await Promise.all([
        fetchJson<RuntimeStatus>("/api/runtime-status"),
        fetchJson<SessionPayload>("/wp-json/prismtek/v1/session"),
        fetchJson<{ snapshots: ContinuitySnapshot[] }>("/wp-json/prismtek/v1/continuity")
      ]);
      if (cancelled) return;
      setRuntimeStatus(runtime);
      setSession(sessionPayload);
      setContinuitySnapshots(continuityPayload.snapshots || []);
    }
    void load().catch((error) => setDiagnosticOutput(String(error instanceof Error ? error.message : error)));
    return () => {
      cancelled = true;
    };
  }, []);

  async function runDiagnostic(endpoint: string) {
    try {
      const payload = await fetchJson<unknown>(endpoint);
      setDiagnosticOutput(JSON.stringify(payload, null, 2));
    } catch (error) {
      setDiagnosticOutput(String(error instanceof Error ? error.message : error));
    }
  }

  if (account && !isAdmin) {
    return <section className="hero"><span className="eyebrow">Admin-only workstation</span><h1>Mission Control is restricted.</h1><p className="hero-copy">Use Prism Agent, Builder Studio, Pixel Studio, and the public arcade surfaces instead.</p><div className="hero-actions"><Link className="button primary" to="/my-account/">My Account</Link><Link className="button secondary" to="/prism-agent/">Prism Agent</Link></div></section>;
  }

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Browser-first operator workstation</span>
        <div className="hero-grid">
          <div>
            <h1>Mission Control</h1>
            <p className="hero-copy">Runs, tasks, approvals, schedules, memory, and repair actions in one downstream browser control room.</p>
            <div className="hero-actions">
              <Link className="button primary" to="/prism-agent/">Chat with BMO</Link>
              <Link className="button secondary" to="/builder-studio/">Open Builder Studio</Link>
              <Link className="button secondary" to="/pixel-studio/">Open Pixel Studio</Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>Live operator snapshot</h2>
            <p className="body-copy">Runtime: {runtimeStatus?.healthy ? "healthy" : "checking"}. Builder: {runtimeStatus?.builder?.healthy ? runtimeStatus.builder.mode : "not ready"}. Mail: {runtimeStatus?.mail?.mode || "checking"}.</p>
            <p className="body-copy">Session: {session?.playerName || "loading"}. Continuity surfaces: {continuitySnapshots.length}.</p>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="game-platform-card-top"><div><h2 className="section-title">Continuity feed</h2><p className="section-body">Repo, website, and runtime snapshots land in one shared format.</p></div></div>
        <div className="continuity-grid">
          {continuitySnapshots.map((entry) => (
            <article className="game-platform-card continuity-card" key={entry.surface}>
              <div className="challenge-card-top"><strong>{entry.label}</strong><span className={`status-chip ${tone(entry.status)}`}>{entry.status}</span></div>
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

      <MissionControlDashboard runtimeStatus={runtimeStatus} continuitySnapshots={continuitySnapshots} />

      <section className="panel mission-control-grid">
        <div className="mission-control-column">
          <div className="game-platform-card">
            <h2 className="section-title">Workstation map</h2>
            <div className="mission-control-manifest-list">
              {manifestEntries.map((item) => <button key={item.id} type="button" className={`mission-control-item ${item.id === selectedManifest?.id ? "active" : ""}`} onClick={() => setSelectedManifestId(item.id)}><strong>{item.title}</strong><span>{item.kind}</span></button>)}
            </div>
            {selectedManifest ? <><code className="operator-meta">{selectedManifest.meta}</code><p className="section-body">{selectedManifest.description}</p></> : null}
          </div>
        </div>
        <div className="mission-control-column">
          <div className="game-platform-card">
            <h2 className="section-title">Diagnostics</h2>
            <div className="diagnostic-grid">
              {DIAGNOSTICS.map(([id, endpoint, description]) => (
                <article className="info-card workstation-card" key={id}><h3>{id}</h3><p>{description}</p><code className="operator-meta">{endpoint}</code><button className="button compact ghost" type="button" onClick={() => { void runDiagnostic(endpoint); }}>Run</button></article>
              ))}
            </div>
            <pre className="diagnostic-console">{diagnosticOutput}</pre>
          </div>
        </div>
      </section>
    </div>
  );
}
