import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  MissionControlDashboard,
  type ControlEvent,
  type ControlRun,
  type ControlSchedule,
  type DiagnosticId,
  type NewTaskDraft
} from "./MissionControlCouncilDashboard";
import {
  buildCouncilAgents,
  buildCouncilApprovals,
  buildCouncilBudgets,
  getCouncilTemplate,
  type CouncilAgentId
} from "./missionControlCouncil";
import {
  fetchJson,
  formatDate,
  type ContinuitySnapshot,
  type RuntimeStatus,
  type SessionPayload,
  usePageMeta
} from "./liveShared";

type AccountPayload = SessionPayload & {
  account: null | {
    email: string;
    isAdmin: boolean;
    role: string;
  };
};

const DIAGNOSTICS: Record<DiagnosticId, { endpoint: string; description: string }> = {
  runtime: { endpoint: "/api/runtime-status", description: "Checks public chat, storage, builder, and legacy console health." },
  session: { endpoint: "/wp-json/prismtek/v1/session", description: "Shows the current public player session and capabilities." },
  continuity: { endpoint: "/wp-json/prismtek/v1/continuity", description: "Reads the latest repo, website, and runtime continuity snapshots." },
  mail: { endpoint: "/api/agentmail-status", description: "Shows whether BMO and owner inbox routing is configured." }
};

function appendEvent(run: ControlRun, event: ControlEvent): ControlRun {
  return { ...run, updatedAt: event.at, log: [event, ...run.log].slice(0, 20) };
}

function buildSchedules(runtimeStatus: RuntimeStatus | null): ControlSchedule[] {
  return [
    { id: "runtime-sweep", name: "Runtime sweep", cadence: "Manual + browser auto refresh", enabled: true, nextRunLabel: "On refresh" },
    { id: "continuity-review", name: "Continuity review", cadence: "Operator review", enabled: true, nextRunLabel: "When snapshots change" },
    {
      id: "mail-readiness",
      name: "Mail readiness",
      cadence: runtimeStatus?.mail?.configured ? "Operator trigger" : "Paused until configured",
      enabled: Boolean(runtimeStatus?.mail?.configured),
      nextRunLabel: runtimeStatus?.mail?.configured ? "Run when preparing outbound comms" : "Waiting for relay setup"
    }
  ];
}

function buildSeedRuns(runtimeStatus: RuntimeStatus | null, continuitySnapshots: ContinuitySnapshot[], session: SessionPayload | null): ControlRun[] {
  const now = new Date().toISOString();
  return [
    {
      id: "run-runtime-sweep",
      title: "Runtime readiness sweep",
      owner: "Princess Bubblegum",
      profile: "builder",
      status: runtimeStatus?.healthy ? "running" : "blocked",
      stage: runtimeStatus?.healthy ? "Monitoring public surfaces" : "Waiting for degraded surface repair",
      access: runtimeStatus?.healthy ? "full-analysis" : "partial-access",
      evidence: runtimeStatus?.healthy ? "Runtime status endpoint is healthy." : "Runtime status reports a degraded primary surface.",
      createdAt: now,
      updatedAt: now,
      log: [{ id: "evt-runtime-seed", at: now, actor: "Princess Bubblegum", tone: runtimeStatus?.healthy ? "secondary" : "warn", title: runtimeStatus?.healthy ? "Runtime healthy" : "Runtime degraded", detail: "Runtime proof loaded into Mission Control." }]
    },
    {
      id: "run-continuity-sync",
      title: "Continuity sync review",
      owner: "Simon",
      profile: "ops",
      status: continuitySnapshots.some((entry) => entry.status === "error") ? "blocked" : "queued",
      stage: `${continuitySnapshots.length} surfaces visible`,
      access: continuitySnapshots.length ? "full-analysis" : "metadata-only",
      evidence: continuitySnapshots.length ? continuitySnapshots.map((entry) => `${entry.label}:${entry.status}`).join(" • ") : "No continuity snapshots returned yet.",
      createdAt: now,
      updatedAt: now,
      log: [{ id: "evt-continuity-seed", at: now, actor: "Simon", tone: continuitySnapshots.some((entry) => entry.status === "error") ? "warn" : "secondary", title: "Continuity surfaces loaded", detail: "Continuity snapshots are available for review." }]
    },
    {
      id: "run-session-gate",
      title: "Operator session gate",
      owner: "Peppermint Butler",
      profile: "ops",
      status: session?.loggedIn ? "done" : "queued",
      stage: session?.loggedIn ? "Operator present" : "Waiting for operator",
      access: session?.loggedIn ? "full-analysis" : "metadata-only",
      evidence: session?.loggedIn ? `Signed in as ${session.playerName}.` : "No signed-in operator session detected.",
      createdAt: now,
      updatedAt: now,
      log: [{ id: "evt-session-seed", at: now, actor: "Peppermint Butler", tone: session?.loggedIn ? "secondary" : "muted", title: session?.loggedIn ? "Operator session active" : "Guest session active", detail: "Mission Control checked the admin session boundary." }]
    },
    {
      id: "run-verifier-pass",
      title: "Verifier completion sweep",
      owner: "NEPTR",
      profile: "ops",
      status: "queued",
      stage: "Waiting for runs that need final evidence",
      access: "metadata-only",
      evidence: "Verifier will mark completion only when run evidence exists.",
      createdAt: now,
      updatedAt: now,
      log: [{ id: "evt-verifier-seed", at: now, actor: "NEPTR", tone: "muted", title: "Verifier standing by", detail: "NEPTR is ready to verify outputs before completion claims land." }]
    }
  ];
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
  const [diagnosticOutput, setDiagnosticOutput] = useState("Run a diagnostic to inspect a live site surface.");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshAt, setLastRefreshAt] = useState<string | null>(null);

  const isAdmin = account?.account?.isAdmin === true;

  const refreshControlPlane = useCallback(async () => {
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
      const [runtimePayload, sessionPayload, continuityPayload] = await Promise.all([
        fetchJson<RuntimeStatus>("/api/runtime-status"),
        fetchJson<SessionPayload>("/wp-json/prismtek/v1/session"),
        fetchJson<{ snapshots: ContinuitySnapshot[] }>("/wp-json/prismtek/v1/continuity")
      ]);
      const refreshedAt = new Date().toISOString();
      setRuntimeStatus(runtimePayload);
      setSession(sessionPayload);
      setContinuitySnapshots(continuityPayload.snapshots || []);
      setLastRefreshAt(refreshedAt);
    } catch (error) {
      setDiagnosticOutput(String(error instanceof Error ? error.message : error));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void refreshControlPlane(); }, [refreshControlPlane]);
  useEffect(() => {
    if (!isAdmin || !autoRefresh) return;
    const timer = window.setInterval(() => { void refreshControlPlane(); }, 15000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, isAdmin, refreshControlPlane]);
  useEffect(() => {
    if (!isAdmin) return;
    setSchedules((current) => (current.length > 0 ? current : buildSchedules(runtimeStatus)));
    setRuns((current) => (current.length > 0 ? current : buildSeedRuns(runtimeStatus, continuitySnapshots, session)));
  }, [continuitySnapshots, isAdmin, runtimeStatus, session]);
  useEffect(() => {
    if (!selectedRunId && runs.length) setSelectedRunId(runs[0].id);
  }, [runs, selectedRunId]);

  const selectedRun = useMemo(() => runs.find((run) => run.id === selectedRunId) ?? runs[0] ?? null, [runs, selectedRunId]);
  const agents = useMemo(() => buildCouncilAgents(runtimeStatus, session, continuitySnapshots, runs), [continuitySnapshots, runs, runtimeStatus, session]);
  const approvals = useMemo(() => buildCouncilApprovals(runtimeStatus, continuitySnapshots, runs), [continuitySnapshots, runs, runtimeStatus]);
  const budgets = useMemo(() => buildCouncilBudgets(runs), [runs]);

  const updateRun = useCallback((runId: string, updater: (run: ControlRun) => ControlRun) => {
    setRuns((current) => current.map((run) => (run.id === runId ? updater(run) : run)));
  }, []);

  const handleCreateTask = useCallback(() => {
    const title = taskDraft.title.trim();
    if (!title) return;
    const now = new Date().toISOString();
    const assignee = getCouncilTemplate(taskDraft.agentId);
    const newRun: ControlRun = {
      id: `run-${now}`,
      title,
      owner: assignee.displayName,
      profile: assignee.profile,
      status: "queued",
      stage: `Queued for ${assignee.displayName}`,
      access: "metadata-only",
      evidence: taskDraft.notes.trim() || `Task created for ${assignee.displayName}.`,
      createdAt: now,
      updatedAt: now,
      log: [{ id: `evt-create-${now}`, at: now, actor: "operator", tone: "secondary", title: "Task created", detail: taskDraft.notes.trim() || `${assignee.displayName} accepted a new Mission Control task.` }]
    };
    setRuns((current) => [newRun, ...current]);
    setSelectedRunId(newRun.id);
    setSelectedAgentId(assignee.id);
    setTaskDraft({ title: "", agentId: taskDraft.agentId, notes: "" });
  }, [taskDraft]);

  const handleRunAction = useCallback((action: "start" | "retry" | "complete" | "block" | "cancel") => {
    if (!selectedRun) return;
    const now = new Date().toISOString();
    updateRun(selectedRun.id, (run) => {
      if (action === "start") return appendEvent({ ...run, status: "running", stage: `Running with ${run.owner}`, access: "partial-access" }, { id: `evt-start-${now}`, at: now, actor: "Prismo", tone: "secondary", title: "Run started", detail: `${run.owner} was routed into active execution.` });
      if (action === "retry") return appendEvent({ ...run, status: "queued", stage: `Queued for retry by ${run.owner}`, access: "partial-access" }, { id: `evt-retry-${now}`, at: now, actor: "Jake", tone: "secondary", title: "Retry queued", detail: `The council requested another pass for ${run.owner}.` });
      if (action === "complete") return appendEvent({ ...run, status: "done", stage: "Marked complete", access: "full-analysis", evidence: run.evidence || "Operator completion recorded in Mission Control." }, { id: `evt-complete-${now}`, at: now, actor: "NEPTR", tone: "secondary", title: "Run marked complete", detail: "Verifier-ready completion was recorded after reviewing the latest evidence." });
      if (action === "block") return appendEvent({ ...run, status: "blocked", stage: "Blocked pending council intervention" }, { id: `evt-block-${now}`, at: now, actor: "Peppermint Butler", tone: "warn", title: "Run blocked", detail: "The run was blocked until the dependency, approval, or security issue is resolved." });
      return appendEvent({ ...run, status: "canceled", stage: "Canceled by operator", access: "metadata-only" }, { id: `evt-cancel-${now}`, at: now, actor: "operator", tone: "muted", title: "Run canceled", detail: "Operator canceled the selected run." });
    });
  }, [selectedRun, updateRun]);

  const handleScheduleAction = useCallback((scheduleId: string, action: "toggle" | "run-now") => {
    const now = new Date().toISOString();
    setSchedules((current) => current.map((schedule) => {
      if (schedule.id !== scheduleId) return schedule;
      if (action === "toggle") return { ...schedule, enabled: !schedule.enabled };
      return { ...schedule, nextRunLabel: `Last run ${formatDate(now)}` };
    }));
    setDiagnosticOutput(`Scheduler action: ${action} on ${scheduleId} at ${now}`);
  }, []);

  const handleRunDiagnostic = useCallback(async (id: DiagnosticId) => {
    const target = DIAGNOSTICS[id];
    const startedAt = new Date().toISOString();
    try {
      const payload = await fetchJson<unknown>(target.endpoint);
      setDiagnosticOutput(JSON.stringify(payload, null, 2));
      if (selectedRun) updateRun(selectedRun.id, (run) => appendEvent(run, { id: `evt-diagnostic-${id}-${startedAt}`, at: startedAt, actor: id, tone: "secondary", title: `Diagnostic ${id} returned`, detail: target.description }));
    } catch (error) {
      const message = String(error instanceof Error ? error.message : error);
      setDiagnosticOutput(message);
      if (selectedRun) updateRun(selectedRun.id, (run) => appendEvent(run, { id: `evt-diagnostic-${id}-${startedAt}`, at: startedAt, actor: id, tone: "warn", title: `Diagnostic ${id} failed`, detail: message }));
    }
  }, [selectedRun, updateRun]);

  if (account && !isAdmin) {
    return (
      <section className="hero">
        <span className="eyebrow">Admin-only workstation</span>
        <h1>Mission Control is restricted.</h1>
        <p className="hero-copy">Use Prism Agent, Builder Studio, Pixel Studio, and the public arcade surfaces instead.</p>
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
        <div className="hero-grid">
          <div>
            <span className="eyebrow">Council operator surface</span>
            <h1>Mission Control</h1>
            <p className="hero-copy">Council members now show up as named agents with jobs, assignments, heartbeat state, approvals, and budget posture.</p>
            <div className="hero-actions">
              <button className="button primary" type="button" onClick={() => void refreshControlPlane()}>{refreshing ? "Refreshing..." : "Refresh control plane"}</button>
              <button className="button secondary" type="button" onClick={() => setAutoRefresh((current) => !current)}>Auto refresh: {autoRefresh ? "on" : "off"}</button>
              <Link className="button ghost" to="/builder-studio/">Open Builder Studio</Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>Live snapshot</h2>
            <p className="body-copy">Runtime: {runtimeStatus?.healthy ? "healthy" : "degraded or checking"}.</p>
            <p className="body-copy">Session: {session?.playerName || "loading"}.</p>
            <p className="body-copy">Council agents: {agents.length}. Active runs: {runs.length}.</p>
            <p className="body-copy">Last refresh: {lastRefreshAt ? formatDate(lastRefreshAt) : "not yet"}.</p>
          </div>
        </div>
      </section>

      <MissionControlDashboard
        runtimeStatus={runtimeStatus}
        session={session}
        continuitySnapshots={continuitySnapshots}
        runs={runs}
        schedules={schedules}
        agents={agents}
        approvals={approvals}
        budgets={budgets}
        selectedRunId={selectedRunId}
        onSelectRun={(runId) => setSelectedRunId(runId)}
        selectedAgentId={selectedAgentId}
        onSelectAgent={(agentId) => setSelectedAgentId(agentId)}
        taskDraft={taskDraft}
        onTaskDraftChange={(patch) => setTaskDraft((current) => ({ ...current, ...patch }))}
        onCreateTask={handleCreateTask}
        onRunAction={handleRunAction}
        onScheduleAction={handleScheduleAction}
        onRunDiagnostic={handleRunDiagnostic}
        onRefresh={() => void refreshControlPlane()}
        refreshing={refreshing}
        autoRefresh={autoRefresh}
        lastRefreshAt={lastRefreshAt}
      />

      <section className="panel">
        <div className="game-platform-card-top">
          <div>
            <h2 className="section-title">Continuity feed</h2>
            <p className="section-body">Repo, website, and runtime snapshots remain visible below the council control surface.</p>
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
