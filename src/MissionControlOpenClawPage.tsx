import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  MissionControlDashboard,
  type ControlRun,
  type ControlSchedule,
  type DiagnosticId,
  type NewTaskDraft
} from "./MissionControlOpenClawDashboard";
import {
  buildCouncilAgents,
  buildCouncilApprovals,
  buildCouncilBudgets,
  type CouncilAgentId
} from "./missionControlCouncil";
import { createUnavailableEnvelope, type ProvenanceEnvelope } from "./missionControlObservabilityV2";
import {
  fetchJson,
  formatDate,
  type ContinuitySnapshot,
  type RuntimeStatus,
  type SessionPayload,
  usePageMeta
} from "./liveShared";

type AccountPayload = SessionPayload & { account: null | { email: string; isAdmin: boolean; role: string } };
type MissionControlStateData = { runtimeStatus: RuntimeStatus | null; session: SessionPayload | null; continuitySnapshots: ContinuitySnapshot[]; runs: ControlRun[]; schedules: ControlSchedule[]; generatedAt: string; persistence: string; focusRunId?: string | null };
type MissionControlStateResponse = { ok: boolean; data: MissionControlStateData };
type MissionControlActionRequest =
  | { type: "createTask"; title: string; agentId: CouncilAgentId; notes: string }
  | { type: "runAction"; runId: string; action: "start" | "retry" | "complete" | "block" | "cancel" }
  | { type: "scheduleAction"; scheduleId: string; action: "toggle" | "run-now" }
  | { type: "diagnosticEvent"; runId: string; diagnosticId: DiagnosticId; success: boolean; detail: string };

type OpenClawData = { gateway: { healthy: boolean; configured: boolean; label: string; url?: string | null; dashboardUrl?: string | null; mode: string; version?: string | null; latencyMs?: number | null; workerCount: number; activeSessions: number; queueDepth: number; lastUpdated?: string | null; note?: string | null }; sessions: { active: number; queued: number; blocked: number; completed: number }; workers: Array<{ id: string; label: string; status: string }>; queues: Array<{ id: string; label: string; pending: number; running: number; blocked: number }>; notes: string[] };
type OpenClawSummary = { healthy: boolean; configured: boolean; mode: string; workerCount: number; activeSessions: number; queueDepth: number; dashboardUrl?: string | null; note?: string | null };

const DIAGNOSTICS: Record<DiagnosticId, { endpoint: string; description: string }> = {
  runtime: { endpoint: "/api/runtime-status", description: "Checks public chat, storage, builder, and legacy console health." },
  session: { endpoint: "/wp-json/prismtek/v1/session", description: "Shows the current public player session and capabilities." },
  continuity: { endpoint: "/wp-json/prismtek/v1/continuity", description: "Reads the latest repo, website, and runtime continuity snapshots." },
  mail: { endpoint: "/api/agentmail-status", description: "Shows whether BMO and owner inbox routing is configured." },
  openclaw: { endpoint: "/api/openclaw-status", description: "Reads the OpenClaw gateway bridge that links the MacBook agent into Mission Control." }
};

async function fetchOpenClawEnvelope() {
  try {
    return await fetchJson<ProvenanceEnvelope<OpenClawData>>("/api/openclaw-status");
  } catch (error) {
    return createUnavailableEnvelope<OpenClawData>("Mission Control OpenClaw bridge", "/api/openclaw-status", String(error instanceof Error ? error.message : error));
  }
}

function summarizeOpenClaw(envelope: ProvenanceEnvelope<OpenClawData> | null): OpenClawSummary {
  const gateway = envelope?.data?.gateway;
  if (!gateway) return { healthy: false, configured: false, mode: "unavailable", workerCount: 0, activeSessions: 0, queueDepth: 0, dashboardUrl: null, note: envelope?.provenance.note || "OpenClaw bridge unavailable." };
  return { healthy: gateway.healthy, configured: gateway.configured, mode: gateway.mode, workerCount: gateway.workerCount, activeSessions: gateway.activeSessions, queueDepth: gateway.queueDepth, dashboardUrl: gateway.dashboardUrl, note: gateway.note || envelope?.provenance.note || null };
}

function PixelOpenClawMark() {
  return (
    <svg
      aria-hidden="true"
      className="mission-control-openclaw-mark"
      viewBox="0 0 96 96"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect fill="#201826" height="96" width="96" />
      <rect fill="#fef6e8" height="8" width="80" x="8" y="8" />
      <rect fill="#7cf2ff" height="8" width="16" x="16" y="20" />
      <rect fill="#7cf2ff" height="8" width="16" x="64" y="20" />
      <rect fill="#f782c2" height="8" width="8" x="40" y="24" />
      <rect fill="#f782c2" height="8" width="8" x="48" y="24" />
      <rect fill="#fef6e8" height="8" width="8" x="24" y="36" />
      <rect fill="#fef6e8" height="8" width="8" x="64" y="36" />
      <rect fill="#7cf2ff" height="8" width="8" x="32" y="44" />
      <rect fill="#7cf2ff" height="8" width="32" x="32" y="44" />
      <rect fill="#fef6e8" height="8" width="40" x="28" y="56" />
      <rect fill="#fbbf6a" height="8" width="8" x="20" y="64" />
      <rect fill="#fbbf6a" height="8" width="8" x="68" y="64" />
      <rect fill="#fef6e8" height="8" width="8" x="12" y="72" />
      <rect fill="#fef6e8" height="8" width="8" x="76" y="72" />
      <rect fill="#7cf2ff" height="8" width="16" x="40" y="72" />
    </svg>
  );
}

export function MissionControlPage() {
  usePageMeta({ title: "Mission Control | Prismtek", description: "Prismtek admin workstation.", path: "/mission-control-web/", robots: "noindex, nofollow" });

  const [account, setAccount] = useState<AccountPayload | null>(null);
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [continuitySnapshots, setContinuitySnapshots] = useState<ContinuitySnapshot[]>([]);
  const [runs, setRuns] = useState<ControlRun[]>([]);
  const [schedules, setSchedules] = useState<ControlSchedule[]>([]);
  const [selectedRunId, setSelectedRunId] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState<CouncilAgentId>("prismo");
  const [taskDraft, setTaskDraft] = useState<NewTaskDraft>({ title: "", agentId: "finn", notes: "" });
  const [diagnosticOutput, setDiagnosticOutput] = useState(
    "Diagnostic console is idle.\n- Run Runtime sweep for core health.\n- Run OpenClaw probe for bridge status.\n- Outputs always show live/fallback/mock truth from each API."
  );
  const [lastDiagnostic, setLastDiagnostic] = useState<{ id: DiagnosticId; status: "ok" | "error"; at: string } | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshAt, setLastRefreshAt] = useState<string | null>(null);
  const [statePersistenceLabel, setStatePersistenceLabel] = useState("server-backed");
  const [openclawSummary, setOpenclawSummary] = useState<OpenClawSummary>(() => summarizeOpenClaw(null));
  const isAdmin = account?.account?.isAdmin === true;

  const syncMissionControlState = useCallback(async (action?: MissionControlActionRequest) => {
    const [payload, openclawEnvelope] = await Promise.all([
      fetchJson<MissionControlStateResponse>("/api/mission-control-state", action ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(action) } : undefined),
      fetchOpenClawEnvelope()
    ]);
    const nextState = payload.data;
    setRuntimeStatus(nextState.runtimeStatus);
    setSession(nextState.session);
    setContinuitySnapshots(Array.isArray(nextState.continuitySnapshots) ? nextState.continuitySnapshots : []);
    setRuns(Array.isArray(nextState.runs) ? nextState.runs : []);
    setSchedules(Array.isArray(nextState.schedules) ? nextState.schedules : []);
    setLastRefreshAt(nextState.generatedAt || new Date().toISOString());
    setStatePersistenceLabel(nextState.persistence || "server-backed");
    setOpenclawSummary(summarizeOpenClaw(openclawEnvelope));
    if (nextState.focusRunId) setSelectedRunId(nextState.focusRunId);
  }, []);

  const refreshControlPlane = useCallback(async () => {
    setRefreshing(true);
    try {
      const accountPayload = await fetchJson<AccountPayload>("/wp-json/prismtek/v1/account/me");
      setAccount(accountPayload);
      if (!accountPayload.account?.isAdmin) {
        setSession(accountPayload);
        setRuntimeStatus(null);
        setContinuitySnapshots([]);
        setRuns([]);
        setSchedules([]);
        setLastRefreshAt(new Date().toISOString());
        setOpenclawSummary(summarizeOpenClaw(null));
        return;
      }
      await syncMissionControlState();
    } catch (error) {
      setDiagnosticOutput(String(error instanceof Error ? error.message : error));
    } finally {
      setRefreshing(false);
    }
  }, [syncMissionControlState]);

  useEffect(() => { void refreshControlPlane(); }, [refreshControlPlane]);
  useEffect(() => {
    if (!isAdmin || !autoRefresh) return;
    const timer = window.setInterval(() => { void refreshControlPlane(); }, 15000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, isAdmin, refreshControlPlane]);
  useEffect(() => {
    if (!runs.length) {
      if (selectedRunId) setSelectedRunId("");
      return;
    }
    const stillSelected = runs.some((run) => run.id === selectedRunId);
    if (!selectedRunId || !stillSelected) setSelectedRunId(runs[0].id);
  }, [runs, selectedRunId]);

  const selectedRun = useMemo(() => runs.find((run) => run.id === selectedRunId) ?? runs[0] ?? null, [runs, selectedRunId]);
  const agents = useMemo(() => buildCouncilAgents(runtimeStatus, session, continuitySnapshots, runs), [continuitySnapshots, runs, runtimeStatus, session]);
  const approvals = useMemo(() => buildCouncilApprovals(runtimeStatus, continuitySnapshots, runs), [continuitySnapshots, runs, runtimeStatus]);
  const budgets = useMemo(() => buildCouncilBudgets(runs), [runs]);

  const handleCreateTask = useCallback(async () => {
    const title = taskDraft.title.trim();
    if (!title) return;
    try {
      await syncMissionControlState({ type: "createTask", title, agentId: taskDraft.agentId, notes: taskDraft.notes });
      setSelectedAgentId(taskDraft.agentId);
      setTaskDraft({ title: "", agentId: taskDraft.agentId, notes: "" });
    } catch (error) {
      setDiagnosticOutput(String(error instanceof Error ? error.message : error));
    }
  }, [syncMissionControlState, taskDraft]);

  const handleRunAction = useCallback(async (action: "start" | "retry" | "complete" | "block" | "cancel") => {
    if (!selectedRun) return;
    try { await syncMissionControlState({ type: "runAction", runId: selectedRun.id, action }); }
    catch (error) { setDiagnosticOutput(String(error instanceof Error ? error.message : error)); }
  }, [selectedRun, syncMissionControlState]);

  const handleScheduleAction = useCallback(async (scheduleId: string, action: "toggle" | "run-now") => {
    try { await syncMissionControlState({ type: "scheduleAction", scheduleId, action }); setDiagnosticOutput(`Scheduler action ${action} executed on ${scheduleId}.`); }
    catch (error) { setDiagnosticOutput(String(error instanceof Error ? error.message : error)); }
  }, [syncMissionControlState]);

  const handleRunDiagnostic = useCallback(async (id: DiagnosticId) => {
    const target = DIAGNOSTICS[id];
    try {
      const payload = await fetchJson<unknown>(target.endpoint);
      setDiagnosticOutput(JSON.stringify(payload, null, 2));
      setLastDiagnostic({ id, status: "ok", at: new Date().toISOString() });
      if (selectedRun) await syncMissionControlState({ type: "diagnosticEvent", runId: selectedRun.id, diagnosticId: id, success: true, detail: target.description });
    } catch (error) {
      const message = String(error instanceof Error ? error.message : error);
      setDiagnosticOutput(message);
      setLastDiagnostic({ id, status: "error", at: new Date().toISOString() });
      if (selectedRun) {
        try { await syncMissionControlState({ type: "diagnosticEvent", runId: selectedRun.id, diagnosticId: id, success: false, detail: message }); }
        catch (nestedError) { setDiagnosticOutput(String(nestedError instanceof Error ? nestedError.message : nestedError)); }
      }
    }
  }, [selectedRun, syncMissionControlState]);

  if (account && !isAdmin) {
    return <section className="hero"><span className="eyebrow">Admin-only workstation</span><h1>Mission Control is restricted.</h1><p className="hero-copy">Use Prism Agent, Builder Studio, Pixel Studio, and the public arcade surfaces instead.</p><div className="hero-actions"><Link className="button primary" to="/my-account/">My Account</Link><Link className="button secondary" to="/prism-agent/">Prism Agent</Link></div></section>;
  }

  return (
    <div className="route-stack mission-control-openclaw-route">
      <section className="hero mission-control-openclaw-hero">
        <div className="mission-control-openclaw-hero-grid">
          <div className="mission-control-openclaw-brand-panel">
            <div className="mission-control-openclaw-mark-frame">
              <PixelOpenClawMark />
            </div>
            <div className="mission-control-openclaw-brand-copy">
              <span className="eyebrow">Council operator surface</span>
              <h1>Mission Control</h1>
              <p className="hero-copy">
                Your site-native OpenClaw command deck with live bridge truth, council dispatch lanes,
                local model visibility, and operator actions in Prismtek&apos;s pixel-art language.
              </p>
              <div className="hero-actions">
                <button className="button primary" type="button" onClick={() => void refreshControlPlane()}>
                  {refreshing ? "Refreshing..." : "Refresh control plane"}
                </button>
                <button className="button secondary" type="button" onClick={() => setAutoRefresh((current) => !current)}>
                  Auto refresh: {autoRefresh ? "on" : "off"}
                </button>
                {openclawSummary.dashboardUrl ? (
                  <a className="button ghost" href={openclawSummary.dashboardUrl} target="_blank" rel="noreferrer">
                    Open OpenClaw
                  </a>
                ) : (
                  <Link className="button ghost" to="/builder-studio/">
                    Open Builder Studio
                  </Link>
                )}
              </div>
              <div className="status-chip-row">
                <span className={`status-chip ${openclawSummary.healthy ? "secondary" : openclawSummary.configured ? "warn" : "muted"}`}>
                  OpenClaw {openclawSummary.healthy ? "live" : openclawSummary.configured ? "watch" : "setup"}
                </span>
                <span className="status-chip muted">{openclawSummary.workerCount} workers</span>
                <span className="status-chip muted">{openclawSummary.activeSessions} sessions</span>
                <span className="status-chip muted">queue {openclawSummary.queueDepth}</span>
              </div>
            </div>
          </div>

          <div className="mission-control-openclaw-hero-stack">
            <article className="hero-card mission-control-openclaw-hero-card">
              <h2>Bridge truth</h2>
              <p className="body-copy">
                Runtime: {runtimeStatus?.healthy ? "healthy" : "degraded or checking"}.
              </p>
              <p className="body-copy">
                OpenClaw: {openclawSummary.configured ? openclawSummary.healthy ? `healthy · ${openclawSummary.workerCount} workers` : `degraded · queue ${openclawSummary.queueDepth}` : "bridge unconfigured"}.
              </p>
              <p className="body-copy">
                Refreshed: {lastRefreshAt ? formatDate(lastRefreshAt) : "not yet"}.
              </p>
              {openclawSummary.note ? <p className="body-copy">{openclawSummary.note}</p> : null}
            </article>

            <article className="hero-card mission-control-openclaw-hero-card">
              <h2>Operator posture</h2>
              <p className="body-copy">Runs: {runs.length} total · {runs.filter((run) => run.status === "blocked").length} blocked.</p>
              <p className="body-copy">Operator: {session?.playerName || "loading"} · state {statePersistenceLabel}.</p>
              <p className="body-copy">
                This site view keeps the live bridge, council lanes, model rack, and dispatch surfaces together instead of dropping you into the raw control UI first.
              </p>
            </article>
          </div>
        </div>
      </section>
      <MissionControlDashboard runtimeStatus={runtimeStatus} session={session} continuitySnapshots={continuitySnapshots} runs={runs} schedules={schedules} agents={agents} approvals={approvals} budgets={budgets} selectedRunId={selectedRunId} onSelectRun={(runId) => setSelectedRunId(runId)} selectedAgentId={selectedAgentId} onSelectAgent={(agentId) => setSelectedAgentId(agentId)} taskDraft={taskDraft} onTaskDraftChange={(patch) => setTaskDraft((current) => ({ ...current, ...patch }))} onCreateTask={() => { void handleCreateTask(); }} onRunAction={(action) => { void handleRunAction(action); }} onScheduleAction={(scheduleId, action) => { void handleScheduleAction(scheduleId, action); }} onRunDiagnostic={(id) => { void handleRunDiagnostic(id); }} onRefresh={() => void refreshControlPlane()} refreshing={refreshing} autoRefresh={autoRefresh} lastRefreshAt={lastRefreshAt} />
      <section className="panel"><div className="game-platform-card-top"><div><h2 className="section-title">Continuity feed</h2><p className="section-body">Repo, website, and runtime snapshots remain visible below the council control surface.</p></div></div><div className="continuity-grid">{continuitySnapshots.map((entry) => <article className="game-platform-card continuity-card" key={entry.surface}><div className="challenge-card-top"><strong>{entry.label}</strong><span className={`status-chip ${entry.status === "ok" ? "secondary" : entry.status === "error" ? "warn" : "muted"}`}>{entry.status}</span></div><p>{entry.summary}</p><div className="meta-pill-row">{entry.branch ? <span className="status-chip muted">{entry.branch}</span> : null}{entry.commit ? <span className="status-chip muted">{entry.commit.slice(0, 7)}</span> : null}<span className="status-chip muted">{formatDate(entry.updatedAt)}</span></div></article>)}</div></section>
      <section className="panel">
        <div className="game-platform-card-top">
          <div>
            <h2 className="section-title">Diagnostic console</h2>
            <p className="section-body">Latest raw diagnostic payload from live site APIs with explicit probe status.</p>
          </div>
          <div className="hero-actions">
            <span className={`status-chip ${lastDiagnostic?.status === "error" ? "warn" : lastDiagnostic ? "secondary" : "muted"}`}>
              {lastDiagnostic ? `${lastDiagnostic.id} · ${lastDiagnostic.status}` : "no probe yet"}
            </span>
            <span className="status-chip muted">{lastDiagnostic ? formatDate(lastDiagnostic.at) : "awaiting first probe"}</span>
            <button className="button compact ghost" type="button" onClick={() => { void navigator.clipboard?.writeText(diagnosticOutput); }}>Copy output</button>
          </div>
        </div>
        <pre className="diagnostic-console">{diagnosticOutput}</pre>
      </section>
    </div>
  );
}
