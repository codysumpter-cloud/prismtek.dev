import { type ReactNode, useEffect, useMemo, useState } from "react";
import {
  fetchJson,
  formatDate,
  type ContinuitySnapshot,
  type RuntimeStatus,
  type SessionPayload
} from "./liveShared";
import {
  type CouncilAgent,
  type CouncilAgentId,
  type CouncilApproval,
  type CouncilBudget
} from "./missionControlCouncil12";
import {
  createUnavailableEnvelope,
  formatFileSize,
  type AgentHeartbeatsData,
  type CouncilRegistryData,
  type CouncilRegistryMember,
  type OllamaModelsData,
  type ProvenanceEnvelope,
  type ProvenanceMode,
  type SkillCatalogData
} from "./missionControlObservabilityV2";
import "./missionControlV3.css";

export type DiagnosticId = "runtime" | "session" | "continuity" | "mail";

export type ControlEvent = {
  id: string;
  at: string;
  actor: string;
  tone: "secondary" | "warn" | "muted";
  title: string;
  detail: string;
};

export type ControlRun = {
  id: string;
  title: string;
  owner: string;
  profile: string;
  status: "queued" | "running" | "blocked" | "done" | "canceled";
  stage: string;
  access: "full-analysis" | "partial-access" | "metadata-only";
  evidence: string;
  createdAt: string;
  updatedAt: string;
  log: ControlEvent[];
};

export type ControlSchedule = {
  id: string;
  name: string;
  cadence: string;
  enabled: boolean;
  nextRunLabel: string;
};

export type NewTaskDraft = {
  title: string;
  agentId: CouncilAgentId;
  notes: string;
};

type DashboardTab = "overview" | "work" | "systems" | "council";

type Props = {
  runtimeStatus: RuntimeStatus | null;
  session: SessionPayload | null;
  continuitySnapshots: ContinuitySnapshot[];
  runs: ControlRun[];
  schedules: ControlSchedule[];
  agents: CouncilAgent[];
  approvals: CouncilApproval[];
  budgets: CouncilBudget[];
  selectedRunId: string;
  onSelectRun: (runId: string) => void;
  selectedAgentId: CouncilAgentId;
  onSelectAgent: (agentId: CouncilAgentId) => void;
  taskDraft: NewTaskDraft;
  onTaskDraftChange: (patch: Partial<NewTaskDraft>) => void;
  onCreateTask: () => void;
  onRunAction: (action: "start" | "retry" | "complete" | "block" | "cancel") => void;
  onScheduleAction: (scheduleId: string, action: "toggle" | "run-now") => void;
  onRunDiagnostic: (id: DiagnosticId) => void;
  onRefresh: () => void;
  refreshing: boolean;
  autoRefresh: boolean;
  lastRefreshAt: string | null;
};

function toneClass(tone: "secondary" | "warn" | "muted") {
  return tone;
}

function runTone(status: ControlRun["status"]) {
  switch (status) {
    case "running":
    case "done":
      return "secondary";
    case "blocked":
      return "warn";
    default:
      return "muted";
  }
}

function agentTone(status: CouncilAgent["status"]) {
  switch (status) {
    case "active":
    case "ready":
      return "secondary";
    case "attention":
      return "warn";
    default:
      return "muted";
  }
}

function approvalTone(state: CouncilApproval["state"]) {
  switch (state) {
    case "approved":
      return "secondary";
    case "required":
      return "warn";
    default:
      return "muted";
  }
}

function budgetTone(status: CouncilBudget["status"]) {
  switch (status) {
    case "healthy":
      return "secondary";
    case "warning":
      return "warn";
    default:
      return "muted";
  }
}

function heartbeatTone(status: string) {
  if (status === "healthy") {
    return "secondary";
  }
  if (status === "warn") {
    return "warn";
  }
  return "muted";
}

function provenanceTone(mode: ProvenanceMode) {
  switch (mode) {
    case "live":
      return "secondary";
    case "fallback":
    case "partial":
    case "unavailable":
      return "warn";
    default:
      return "muted";
  }
}

function titleCaseMode(mode: ProvenanceMode) {
  return mode.replace(/-/g, " ");
}

function formatOptionalDate(value?: string | null) {
  if (!value) {
    return "unknown";
  }
  return formatDate(value);
}

function mapRegistryStatus(
  status: CouncilRegistryMember["status"] | undefined,
  fallback: CouncilAgent["status"]
): CouncilAgent["status"] {
  if (status === "active") {
    return "active";
  }
  if (status === "ready") {
    return "ready";
  }
  if (status === "watch" || status === "attention") {
    return "attention";
  }
  if (status === "idle") {
    return "idle";
  }
  return fallback;
}

async function fetchEnvelope<T>(url: string, label: string) {
  try {
    return await fetchJson<ProvenanceEnvelope<T>>(url);
  } catch (error) {
    return createUnavailableEnvelope<T>(label, url, String(error instanceof Error ? error.message : error));
  }
}

function MetricCard({ label, value, subtext, chips }: { label: string; value: string; subtext: string; chips?: ReactNode }) {
  return (
    <article className="mission-control-metric-card">
      <div className="mission-control-metric-top">
        <span className="mission-control-metric-label">{label}</span>
        {chips}
      </div>
      <div className="mission-control-metric-value">{value}</div>
      <div className="mission-control-metric-subtext">{subtext}</div>
    </article>
  );
}

function ObservabilityCard({ title, envelope, children }: { title: string; envelope: ProvenanceEnvelope<unknown> | null; children: ReactNode }) {
  const mode = envelope?.provenance.mode ?? "unavailable";
  return (
    <article className="mission-control-provenance-card">
      <div className="mission-control-provenance-top">
        <strong>{title}</strong>
        <span className={`status-chip ${provenanceTone(mode)}`}>{titleCaseMode(mode)}</span>
      </div>
      {children}
      <div className="mission-control-provenance-meta">
        <span className="status-chip muted">{envelope?.provenance.environment ?? "browser"}</span>
        <span className="status-chip muted">{formatOptionalDate(envelope?.provenance.lastUpdated)}</span>
      </div>
      <div className="mission-control-provenance-meta">
        <code>{envelope?.provenance.sourceLabel ?? "Unavailable"}</code>
      </div>
      <div className="mission-control-provenance-note">
        {envelope?.provenance.note || envelope?.provenance.sourcePath || "No provenance details yet."}
      </div>
    </article>
  );
}

function DashboardTabButton({ id, title, helper, activeTab, onSelect }: { id: DashboardTab; title: string; helper: string; activeTab: DashboardTab; onSelect: (tab: DashboardTab) => void }) {
  return (
    <button type="button" className={`mission-control-tab ${activeTab === id ? "active" : ""}`} onClick={() => onSelect(id)}>
      <span className="mission-control-tab-title">{title}</span>
      <span className="mission-control-tab-helper">{helper}</span>
    </button>
  );
}

function KeyValueRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="mission-control-kv">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function MissionControlDashboard({
  runtimeStatus,
  session,
  continuitySnapshots,
  runs,
  schedules,
  agents,
  approvals,
  budgets,
  selectedRunId,
  onSelectRun,
  selectedAgentId,
  onSelectAgent,
  taskDraft,
  onTaskDraftChange,
  onCreateTask,
  onRunAction,
  onScheduleAction,
  onRunDiagnostic,
  onRefresh,
  refreshing,
  autoRefresh,
  lastRefreshAt
}: Props) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [heartbeatsEnvelope, setHeartbeatsEnvelope] = useState<ProvenanceEnvelope<AgentHeartbeatsData> | null>(null);
  const [councilEnvelope, setCouncilEnvelope] = useState<ProvenanceEnvelope<CouncilRegistryData> | null>(null);
  const [ollamaEnvelope, setOllamaEnvelope] = useState<ProvenanceEnvelope<OllamaModelsData> | null>(null);
  const [skillEnvelope, setSkillEnvelope] = useState<ProvenanceEnvelope<SkillCatalogData> | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadObservability() {
      const [heartbeats, council, ollama, skills] = await Promise.all([
        fetchEnvelope<AgentHeartbeatsData>("/api/agent-heartbeats", "Mission Control heartbeats"),
        fetchEnvelope<CouncilRegistryData>("/api/council-registry", "Mission Control council registry"),
        fetchEnvelope<OllamaModelsData>("/api/ollama-usage", "Mission Control Ollama models"),
        fetchEnvelope<SkillCatalogData>("/api/skill-execution-logs", "Mission Control skill execution logs")
      ]);

      if (cancelled) {
        return;
      }

      setHeartbeatsEnvelope(heartbeats);
      setCouncilEnvelope(council);
      setOllamaEnvelope(ollama);
      setSkillEnvelope(skills);
    }

    void loadObservability();

    return () => {
      cancelled = true;
    };
  }, [lastRefreshAt]);

  const registryMembers = councilEnvelope?.data?.council ?? [];
  const workerMetadata = councilEnvelope?.data?.workers ?? [];
  const spawnPolicy = councilEnvelope?.data?.spawnPolicy ?? null;

  const displayAgents = useMemo(() => {
    return agents.map((agent) => {
      const registry = registryMembers.find((member) => member.id === agent.id);
      const heartbeat = heartbeatsEnvelope?.data?.heartbeats?.find((entry) => entry.id === agent.id);

      return {
        ...agent,
        displayName: registry?.name ?? agent.displayName,
        job: registry?.job ?? registry?.role ?? agent.job,
        department: registry?.department ?? agent.department,
        authority: registry?.authority ?? agent.authority,
        profile: (registry?.profile as CouncilAgent["profile"] | undefined) ?? agent.profile,
        status: mapRegistryStatus(registry?.status, agent.status),
        currentAssignment: registry?.currentAssignment ?? agent.currentAssignment,
        lastHeartbeatAt:
          heartbeat?.lastSeen ?? registry?.lastHeartbeatAt ?? registry?.lastSeen ?? agent.lastHeartbeatAt,
        evidenceBoundary: registry?.evidenceBoundary ?? agent.evidenceBoundary,
        focus: registry?.focus?.length ? registry.focus : agent.focus,
        spawnable: registry?.spawnable ?? agent.spawnable,
        spawnSurface:
          (registry?.spawnSurface as CouncilAgent["spawnSurface"] | undefined) ?? agent.spawnSurface,
        spawnProfile: registry?.spawnProfile ?? agent.spawnProfile,
        hostImpact: registry?.hostImpact ?? agent.hostImpact,
        throughputNote: registry?.throughputNote ?? agent.throughputNote,
        spawnStrategy: registry?.spawnStrategy ?? agent.spawnStrategy
      };
    });
  }, [agents, registryMembers, heartbeatsEnvelope]);

  const selectedRun = runs.find((run) => run.id === selectedRunId) ?? runs[0] ?? null;
  const selectedAgent = displayAgents.find((agent) => agent.id === selectedAgentId) ?? displayAgents[0] ?? null;
  const draftAgent = displayAgents.find((agent) => agent.id === taskDraft.agentId) ?? selectedAgent;

  const runCounts = useMemo(() => {
    return runs.reduce(
      (counts, run) => {
        counts[run.status] += 1;
        return counts;
      },
      { queued: 0, running: 0, blocked: 0, done: 0, canceled: 0 }
    );
  }, [runs]);

  const agentCounts = useMemo(() => {
    return displayAgents.reduce(
      (counts, agent) => {
        counts[agent.status] += 1;
        return counts;
      },
      { active: 0, ready: 0, attention: 0, idle: 0 }
    );
  }, [displayAgents]);

  const approvalsRequired = approvals.filter((approval) => approval.state === "required").length;
  const budgetAlerts = budgets.filter((budget) => budget.status !== "healthy").length;
  const blockedRuns = runs.filter((run) => run.status === "blocked");
  const dataSurfaces = [heartbeatsEnvelope, councilEnvelope, ollamaEnvelope, skillEnvelope].filter(Boolean) as ProvenanceEnvelope<unknown>[];
  const liveDataCount = dataSurfaces.filter((entry) => entry.provenance.mode === "live").length;
  const spawnableCount = displayAgents.filter((agent) => agent.spawnable).length;
  const hostSeatCount = displayAgents.filter((agent) => agent.spawnSurface === "host").length;
  const workerSeatCount = displayAgents.filter((agent) => agent.spawnSurface === "worker").length;
  const registrySeatCount = councilEnvelope?.data?.count ?? 0;

  const budgetTotals = budgets.reduce(
    (totals, budget) => {
      totals.spent += budget.spent;
      totals.budget += budget.budget;
      return totals;
    },
    { spent: 0, budget: 0 }
  );

  const recentActivity = useMemo(() => {
    return runs
      .flatMap((run) => run.log.map((event) => ({ ...event, runTitle: run.title, owner: run.owner })))
      .sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime())
      .slice(0, 8);
  }, [runs]);

  const attentionItems = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      detail: string;
      tone: "secondary" | "warn" | "muted";
      severity: "critical" | "high" | "medium";
      source: string;
      primaryAction: string;
      priority: number;
    }> = [];

    blockedRuns.forEach((run) => {
      items.push({
        id: `blocked-${run.id}`,
        title: `Blocked run · ${run.title}`,
        detail: `${run.owner} is blocked. ${run.stage}`,
        tone: "warn",
        severity: "critical",
        source: "Run queue",
        primaryAction: "Open in Work tab and Retry/Unblock.",
        priority: 0
      });
    });

    approvals
      .filter((approval) => approval.state === "required")
      .forEach((approval) => {
        items.push({
          id: `approval-${approval.id}`,
          title: `Approval needed · ${approval.title}`,
          detail: approval.detail,
          tone: "warn",
          severity: "high",
          source: "Council approvals",
          primaryAction: "Review in Council tab.",
          priority: 2
        });
      });

    budgets
      .filter((budget) => budget.status !== "healthy")
      .forEach((budget) => {
        items.push({
          id: `budget-${budget.id}`,
          title: `Budget watch · ${budget.label}`,
          detail: `${budget.spent} / ${budget.budget}`,
          tone: budget.status === "blocked" ? "warn" : "muted",
          severity: budget.status === "blocked" ? "high" : "medium",
          source: "Budget guardrail",
          primaryAction: "Rebalance scope or close runs.",
          priority: budget.status === "blocked" ? 3 : 5
        });
      });

    dataSurfaces
      .filter((entry) => entry.provenance.mode !== "live")
      .forEach((entry, index) => {
        items.push({
          id: `surface-${index}`,
          title: `Data surface · ${entry.provenance.sourceLabel}`,
          detail: entry.provenance.note || entry.provenance.sourcePath || "Using fallback or mock data.",
          tone: entry.provenance.mode === "mock" ? "muted" : "warn",
          severity: entry.provenance.mode === "mock" ? "medium" : "high",
          source: "Systems provenance",
          primaryAction: "Open Systems tab and verify source health.",
          priority: entry.provenance.mode === "mock" ? 7 : 4
        });
      });

    if (registrySeatCount > 0 && registrySeatCount !== displayAgents.length) {
      items.push({
        id: "surface-seat-mismatch",
        title: "Council seat mismatch",
        detail: `UI templates expose ${displayAgents.length} seats while the registry returned ${registrySeatCount}.`,
        tone: "warn",
        severity: "high",
        source: "Council registry",
        primaryAction: "Reconcile registry template drift.",
        priority: 1
      });
    }

    return items.sort((left, right) => left.priority - right.priority).slice(0, 8);
  }, [approvals, blockedRuns, budgets, dataSurfaces, displayAgents.length, registrySeatCount]);

  const runBoard = useMemo(
    () => [
      { label: "Queued", status: "queued" as const },
      { label: "Running", status: "running" as const },
      { label: "Blocked", status: "blocked" as const },
      { label: "Done", status: "done" as const }
    ],
    []
  );

  return (
    <section className="panel mission-control-shell">
      <div className="mission-control-topbar">
        <div className="mission-control-topbar-copy">
          <h2 className="section-title">Mission Control</h2>
          <p className="section-body">
            A council control plane with live observability where available, explicit fallback truth where it is not, and spawn-aware operator posture for a slower MacBook host.
          </p>
        </div>
        <div className="mission-control-topbar-actions">
          <button className="button compact primary" type="button" onClick={onRefresh}>
            {refreshing ? "Refreshing..." : "Refresh now"}
          </button>
          <button className="button compact secondary" type="button" onClick={() => onRunDiagnostic("runtime")}>
            Runtime sweep
          </button>
          <button className="button compact secondary" type="button" onClick={() => onRunDiagnostic("continuity")}>
            Continuity sync
          </button>
        </div>
      </div>

      <div className="status-chip-row">
        <span className={`status-chip ${runtimeStatus?.healthy ? "secondary" : "warn"}`}>
          runtime {runtimeStatus?.healthy ? "healthy" : "degraded"}
        </span>
        <span className={`status-chip ${autoRefresh ? "secondary" : "muted"}`}>auto refresh {autoRefresh ? "on" : "off"}</span>
        <span className="status-chip muted">operator {session?.playerName || "guest"}</span>
        <span className="status-chip muted">{lastRefreshAt ? formatDate(lastRefreshAt) : "not refreshed yet"}</span>
      </div>

      <div className="mission-control-overview-grid">
        <MetricCard
          label="Fleet"
          value={`${displayAgents.length}`}
          subtext={`${agentCounts.active} active · ${agentCounts.attention} attention · ${heartbeatsEnvelope?.data?.count ?? 0} heartbeat records`}
          chips={<span className={`status-chip ${agentCounts.attention > 0 ? "warn" : "secondary"}`}>{agentCounts.attention > 0 ? "watch" : "steady"}</span>}
        />
        <MetricCard
          label="Work queue"
          value={`${runs.length}`}
          subtext={`${runCounts.running} running · ${runCounts.blocked} blocked · ${runCounts.queued} queued`}
          chips={<span className={`status-chip ${runCounts.blocked > 0 ? "warn" : "secondary"}`}>{runCounts.blocked > 0 ? "blocked" : "flowing"}</span>}
        />
        <MetricCard
          label="Governance"
          value={`${approvalsRequired}`}
          subtext={`${budgetAlerts} budget alerts · ${approvals.length} approval items`}
          chips={<span className={`status-chip ${approvalsRequired > 0 ? "warn" : "secondary"}`}>{approvalsRequired > 0 ? "action" : "clear"}</span>}
        />
        <MetricCard
          label="Spawn wall"
          value={`${spawnableCount}/${displayAgents.length}`}
          subtext={`${hostSeatCount} host seats · ${workerSeatCount} worker seats · ${workerMetadata.length} worker records`}
          chips={<span className="status-chip secondary">bounded</span>}
        />
        <MetricCard
          label="Data wall"
          value={`${liveDataCount}/${dataSurfaces.length || 4}`}
          subtext={`${dataSurfaces.filter((entry) => entry.provenance.mode === "mock").length} mock · ${dataSurfaces.filter((entry) => entry.provenance.mode === "fallback").length} fallback`}
          chips={<span className={`status-chip ${liveDataCount === dataSurfaces.length && dataSurfaces.length > 0 ? "secondary" : "warn"}`}>{liveDataCount === dataSurfaces.length && dataSurfaces.length > 0 ? "live" : "mixed"}</span>}
        />
        <MetricCard
          label="Budget posture"
          value={`${budgetTotals.spent}/${budgetTotals.budget}`}
          subtext={`${continuitySnapshots.length} continuity surfaces · ${selectedRun ? selectedRun.owner : "no run selected"}`}
          chips={<span className={`status-chip ${budgetAlerts > 0 ? "warn" : "secondary"}`}>{budgetAlerts > 0 ? "watch" : "healthy"}</span>}
        />
      </div>

      <div className="mission-control-tab-row">
        <DashboardTabButton id="overview" title="Overview" helper="Health, inbox, recent activity, and run summary." activeTab={activeTab} onSelect={setActiveTab} />
        <DashboardTabButton id="work" title="Work" helper="Create runs, move work, and drive the command loop." activeTab={activeTab} onSelect={setActiveTab} />
        <DashboardTabButton id="systems" title="Systems" helper="Integration provenance, registries, and data surfaces." activeTab={activeTab} onSelect={setActiveTab} />
        <DashboardTabButton id="council" title="Council" helper="12-seat posture, spawn boundaries, and approvals." activeTab={activeTab} onSelect={setActiveTab} />
      </div>

      <div className="mission-control-panel-grid">
        <article className="mission-control-spotlight-card">
          <div className="mission-control-spotlight-top">
            <strong>Needs attention</strong>
            <span className={`status-chip ${attentionItems.length > 0 ? "warn" : "secondary"}`}>{attentionItems.length > 0 ? `${attentionItems.length} items` : "all clear"}</span>
          </div>
          <div className="mission-control-attention-list">
            {attentionItems.length ? (
              attentionItems.map((item) => (
                <div className="mission-control-attention-item" key={item.id}>
                  <div className="mission-control-list-row">
                    <strong>{item.title}</strong>
                    <span className={`status-chip ${item.tone}`}>{item.severity}</span>
                  </div>
                  <p>{item.detail}</p>
                  <div className="meta-pill-row">
                    <span className="status-chip muted">{item.source}</span>
                    <span className="status-chip muted">{item.primaryAction}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="mission-control-empty">No immediate blockers or governance alerts.</div>
            )}
          </div>
        </article>

        <article className="mission-control-spotlight-card">
          <div className="mission-control-spotlight-top">
            <strong>Recent activity</strong>
            <span className="status-chip muted">{recentActivity.length} events</span>
          </div>
          <div className="mission-control-activity-list">
            {recentActivity.length ? (
              recentActivity.map((event) => (
                <div className="mission-control-activity-item" key={event.id}>
                  <div className="mission-control-list-row">
                    <strong>{event.title}</strong>
                    <span>{formatDate(event.at)}</span>
                  </div>
                  <p>{event.runTitle} · {event.owner}</p>
                  <div className="meta-pill-row">
                    <span className={`status-chip ${toneClass(event.tone)}`}>{event.actor}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="mission-control-empty">No run events have been recorded yet.</div>
            )}
          </div>
        </article>
      </div>

      {activeTab === "overview" ? (
        <>
          <article className="game-platform-card">
            <div className="mission-control-spotlight-top">
              <div>
                <h3>Run summary</h3>
                <p className="section-body">Compact status by queue lane for fast operator scanning.</p>
              </div>
              <span className="status-chip muted">Overview</span>
            </div>
            <div className="mission-control-mini-board">
              {runBoard.map((column) => {
                const columnRuns = runs.filter((run) => run.status === column.status).slice(0, 6);
                return (
                  <div className="mission-control-mini-column" key={column.status}>
                    <div className="mission-control-mini-column-top">
                      <strong>{column.label}</strong>
                      <span className={`status-chip ${runTone(column.status)}`}>{columnRuns.length}</span>
                    </div>
                    {columnRuns.length ? (
                      <ul>
                        {columnRuns.map((run) => (
                          <li key={run.id}>{run.title}</li>
                        ))}
                      </ul>
                    ) : (
                      <p>No runs here right now.</p>
                    )}
                  </div>
                );
              })}
            </div>
          </article>

        </>
      ) : null}

      {activeTab === "systems" ? (
        <>
          <article className="mission-control-provenance-card">
            <div className="mission-control-provenance-top">
              <strong>Integration status</strong>
              <span className={`status-chip ${liveDataCount === dataSurfaces.length && dataSurfaces.length > 0 ? "secondary" : "warn"}`}>
                {liveDataCount === dataSurfaces.length && dataSurfaces.length > 0 ? "live" : "mixed"}
              </span>
            </div>
            <div className="mission-control-detail-grid">
              <KeyValueRow label="UI council seats" value={displayAgents.length} />
              <KeyValueRow label="Registry seats" value={registrySeatCount || "unknown"} />
              <KeyValueRow label="Heartbeats" value={heartbeatsEnvelope?.data?.count ?? 0} />
              <KeyValueRow label="Live surfaces" value={`${liveDataCount}/${dataSurfaces.length || 4}`} />
            </div>
            <p className="section-body">
              Mock and fallback labels stay in this systems layer on purpose. Surfaces only read as live when env-backed sources are configured and responding.
            </p>
            {spawnPolicy ? (
              <div className="meta-pill-row">
                <span className="status-chip muted">{spawnPolicy.localConcurrencyGuardrail}</span>
                <span className="status-chip muted">{spawnPolicy.verifierPolicy}</span>
              </div>
            ) : null}
          </article>

          <div className="mission-control-provenance-grid">
            <ObservabilityCard title="Agent heartbeats" envelope={heartbeatsEnvelope}>
              {heartbeatsEnvelope?.data?.heartbeats?.length ? (
                <div className="mission-control-activity-list">
                  {heartbeatsEnvelope.data.heartbeats.slice(0, 6).map((heartbeat) => (
                    <div className="mission-control-list-row" key={heartbeat.id}>
                      <div>
                        <strong>{heartbeat.label}</strong>
                        <p>{formatOptionalDate(heartbeat.lastSeen)}</p>
                      </div>
                      <span className={`status-chip ${heartbeatTone(heartbeat.status)}`}>{heartbeat.status}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mission-control-empty">No heartbeat records returned.</div>
              )}
            </ObservabilityCard>

            <ObservabilityCard title="Council registry" envelope={councilEnvelope}>
              {registryMembers.length ? (
                <div className="mission-control-activity-list">
                  {registryMembers.slice(0, 6).map((member) => (
                    <div className="mission-control-list-row" key={member.id}>
                      <div>
                        <strong>{member.name}</strong>
                        <p>{member.job ?? member.role}</p>
                      </div>
                      <span className={`status-chip ${member.status === "active" ? "secondary" : member.status === "ready" ? "muted" : "warn"}`}>{member.status}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mission-control-empty">No council members returned.</div>
              )}
            </ObservabilityCard>

            <ObservabilityCard title="Ollama models" envelope={ollamaEnvelope}>
              {ollamaEnvelope?.data?.models?.length ? (
                <div className="mission-control-activity-list">
                  {ollamaEnvelope.data.models.slice(0, 4).map((model) => (
                    <div className="mission-control-list-row" key={model.name}>
                      <div>
                        <strong>{model.name}</strong>
                        <p>{formatFileSize(model.size)} · {formatOptionalDate(model.modifiedAt)}</p>
                      </div>
                      <span className={`status-chip ${provenanceTone(ollamaEnvelope.provenance.mode)}`}>{titleCaseMode(ollamaEnvelope.provenance.mode)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mission-control-empty">No model inventory returned.</div>
              )}
            </ObservabilityCard>

            <ObservabilityCard title="Skill execution logs" envelope={skillEnvelope}>
              {skillEnvelope?.data?.skills?.length ? (
                <div className="mission-control-activity-list">
                  {skillEnvelope.data.skills.slice(0, 4).map((skill) => (
                    <div className="mission-control-list-row" key={skill.id}>
                      <div>
                        <strong>{skill.title}</strong>
                        <p>{skill.summary}</p>
                        {skill.executedAt ? <p>{formatOptionalDate(skill.executedAt)}</p> : null}
                      </div>
                      <span className={`status-chip ${skill.status === "active" || skill.status === "recent" ? "secondary" : skill.status ? "warn" : provenanceTone(skillEnvelope.provenance.mode)}`}>
                        {skill.status || titleCaseMode(skillEnvelope.provenance.mode)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mission-control-empty">No skills returned.</div>
              )}
            </ObservabilityCard>
          </div>
        </>
      ) : null}

      {activeTab === "work" ? (
        <div className="mission-control-grid">
          <div className="mission-control-column">
            <article className="game-platform-card">
              <div className="game-platform-card-top">
                <div>
                  <h3>Dispatch lane</h3>
                  <p className="section-body">See the real host or worker posture before you create the next run.</p>
                </div>
                <span className={`status-chip ${draftAgent?.spawnSurface === "host" ? "warn" : draftAgent?.spawnSurface === "worker" ? "secondary" : "muted"}`}>
                  {draftAgent?.spawnSurface || "unknown"}
                </span>
              </div>

              {draftAgent ? (
                <>
                  <div className="mission-control-detail-grid">
                    <KeyValueRow label="Assignee" value={draftAgent.displayName} />
                    <KeyValueRow label="Profile" value={draftAgent.spawnProfile} />
                    <KeyValueRow label="Host impact" value={draftAgent.hostImpact} />
                    <KeyValueRow label="Last heartbeat" value={formatDate(draftAgent.lastHeartbeatAt)} />
                  </div>
                  <p className="section-body"><strong>Throughput:</strong> {draftAgent.throughputNote}</p>
                  <p className="section-body"><strong>Strategy:</strong> {draftAgent.spawnStrategy}</p>
                </>
              ) : (
                <p className="section-body">Select a council seat to see its dispatch posture.</p>
              )}
            </article>

            <article className="game-platform-card">
              <div className="game-platform-card-top">
                <div>
                  <h3>New task</h3>
                  <p className="section-body">Create a run and assign it directly to one of the council seats with its real dispatch lane.</p>
                </div>
                <button className="button compact secondary" type="button" onClick={onRefresh}>
                  {refreshing ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              <label className="section-body" htmlFor="mission-task-title">Task title</label>
              <input
                id="mission-task-title"
                className="operator-input"
                value={taskDraft.title}
                onChange={(event) => onTaskDraftChange({ title: event.target.value })}
                placeholder="Example: Verify builder parity before release"
              />

              <label className="section-body" htmlFor="mission-task-agent">Council assignee</label>
              <select
                id="mission-task-agent"
                className="operator-input"
                value={taskDraft.agentId}
                onChange={(event) => onTaskDraftChange({ agentId: event.target.value as CouncilAgentId })}
              >
                {displayAgents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.displayName} — {agent.job}
                  </option>
                ))}
              </select>

              <label className="section-body" htmlFor="mission-task-notes">Notes</label>
              <textarea
                id="mission-task-notes"
                className="operator-input"
                rows={4}
                value={taskDraft.notes}
                onChange={(event) => onTaskDraftChange({ notes: event.target.value })}
                placeholder="What should this council member verify, build, or review?"
              />

              <div className="hero-actions">
                <button className="button primary" type="button" onClick={onCreateTask}>Create run</button>
                <button className="button ghost" type="button" onClick={() => onTaskDraftChange({ title: "", notes: "" })}>Clear</button>
              </div>
            </article>

            <article className="game-platform-card">
              <div className="game-platform-card-top">
                <div>
                  <h3>Run actions</h3>
                  <p className="section-body">Drive the selected run and append live diagnostics to its log.</p>
                </div>
              </div>
              <div className="hero-actions">
                <button className="button compact secondary" type="button" onClick={() => onRunAction("start")}>Start</button>
                <button className="button compact secondary" type="button" onClick={() => onRunAction("retry")}>Retry</button>
                <button className="button compact secondary" type="button" onClick={() => onRunAction("complete")}>Complete</button>
                <button className="button compact ghost" type="button" onClick={() => onRunAction("block")}>Block</button>
                <button className="button compact ghost" type="button" onClick={() => onRunAction("cancel")}>Cancel</button>
              </div>
              <div className="hero-actions">
                <button className="button compact secondary" type="button" onClick={() => onRunDiagnostic("runtime")}>Runtime sweep</button>
                <button className="button compact secondary" type="button" onClick={() => onRunDiagnostic("continuity")}>Continuity sync</button>
                <button className="button compact secondary" type="button" onClick={() => onRunDiagnostic("mail")}>Mail routing</button>
                <button className="button compact secondary" type="button" onClick={() => onRunDiagnostic("session")}>Session probe</button>
              </div>
            </article>
          </div>

          <div className="mission-control-column">
            <article className="game-platform-card">
              <h3>Active runs</h3>
              <ul className="bullet-list">
                {runs.map((run) => (
                  <li key={run.id}>
                    <button type="button" className="mission-control-item" style={{ width: "100%", textAlign: "left" }} onClick={() => onSelectRun(run.id)}>
                      <strong>{run.title}</strong>
                      <span>{run.owner}</span>
                    </button>
                    <div className="meta-pill-row">
                      <span className={`status-chip ${runTone(run.status)}`}>{run.status}</span>
                      <span className="status-chip muted">{run.stage}</span>
                      <span className="status-chip muted">{run.access}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </article>

            <article className="game-platform-card">
              <div className="game-platform-card-top">
                <div>
                  <h3>Selected run</h3>
                  <p className="section-body">Inspect the current run, then use the controls below to move it.</p>
                </div>
              </div>

              {selectedRun ? (
                <>
                  <p><strong>{selectedRun.title}</strong></p>
                  <div className="meta-pill-row">
                    <span className={`status-chip ${runTone(selectedRun.status)}`}>{selectedRun.status}</span>
                    <span className="status-chip muted">{selectedRun.owner}</span>
                    <span className="status-chip muted">{selectedRun.profile}</span>
                  </div>
                  <div className="status-banner secondary" style={{ marginTop: "0.75rem" }}>{selectedRun.stage}</div>
                  <p className="section-body" style={{ marginTop: "0.75rem" }}>{selectedRun.evidence}</p>
                </>
              ) : (
                <p className="section-body">No run selected yet.</p>
              )}
            </article>

            <article className="game-platform-card">
              <h3>Run log</h3>
              <ul className="bullet-list">
                {(selectedRun?.log || []).map((event) => (
                  <li key={event.id}>
                    <strong>{event.title}</strong>
                    <div className="meta-pill-row">
                      <span className={`status-chip ${toneClass(event.tone)}`}>{event.actor}</span>
                      <span className="status-chip muted">{formatDate(event.at)}</span>
                    </div>
                    <p className="section-body">{event.detail}</p>
                  </li>
                ))}
              </ul>
            </article>
          </div>

          <div className="mission-control-column">
            <article className="game-platform-card">
              <h3>Budgets and scheduler</h3>
              <ul className="bullet-list">
                {budgets.map((budget) => (
                  <li key={budget.id}>
                    <strong>{budget.label}</strong>
                    <div className="meta-pill-row">
                      <span className={`status-chip ${budgetTone(budget.status)}`}>{budget.status}</span>
                      <span className="status-chip muted">{budget.spent} / {budget.budget}</span>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="status-banner secondary" style={{ marginTop: "0.75rem" }}>Schedulers</div>
              <ul className="bullet-list">
                {schedules.map((schedule) => (
                  <li key={schedule.id}>
                    <strong>{schedule.name}</strong>
                    <div className="meta-pill-row">
                      <span className={`status-chip ${schedule.enabled ? "secondary" : "muted"}`}>
                        {schedule.enabled ? "enabled" : "paused"}
                      </span>
                      <span className="status-chip muted">{schedule.cadence}</span>
                    </div>
                    <p className="section-body">{schedule.nextRunLabel}</p>
                    <div className="hero-actions">
                      <button className="button compact secondary" type="button" onClick={() => onScheduleAction(schedule.id, "run-now")}>Run now</button>
                      <button className="button compact ghost" type="button" onClick={() => onScheduleAction(schedule.id, "toggle")}>
                        {schedule.enabled ? "Pause" : "Enable"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </div>
      ) : null}

      {activeTab === "council" ? (
        <div className="mission-control-grid">
          <div className="mission-control-column">
            <article className="game-platform-card">
              <div className="game-platform-card-top">
                <div>
                  <h3>Council roster</h3>
                  <p className="section-body">All 12 seats with status, assignment, spawn posture, and evidence boundaries.</p>
                </div>
              </div>
              <div className="mission-control-roster-grid">
                {displayAgents.map((agent) => (
                  <button
                    type="button"
                    key={agent.id}
                    className={`mission-control-agent-card ${selectedAgent?.id === agent.id ? "selected" : ""}`}
                    onClick={() => onSelectAgent(agent.id)}
                  >
                    <div className="mission-control-list-row">
                      <div>
                        <strong>{agent.displayName}</strong>
                        <p>{agent.job}</p>
                      </div>
                      <span className={`status-chip ${agentTone(agent.status)}`}>{agent.status}</span>
                    </div>
                    <div className="meta-pill-row">
                      <span className="status-chip muted">{agent.department}</span>
                      <span className="status-chip muted">{agent.spawnSurface}</span>
                      <span className="status-chip muted">{agent.spawnable ? "spawnable" : "fixed"}</span>
                    </div>
                    <p className="section-body">{agent.currentAssignment}</p>
                    <div className="mission-control-detail-grid">
                      <KeyValueRow label="Last seen" value={formatDate(agent.lastHeartbeatAt)} />
                      <KeyValueRow label="Spawn profile" value={agent.spawnProfile} />
                      <KeyValueRow label="Host impact" value={agent.hostImpact} />
                    </div>
                    <p className="section-body"><strong>Throughput:</strong> {agent.throughputNote}</p>
                    <p className="section-body"><strong>Evidence boundary:</strong> {agent.evidenceBoundary}</p>
                  </button>
                ))}
              </div>
            </article>
          </div>

          <div className="mission-control-column">
            <article className="game-platform-card">
              <h3>Selected agent</h3>
              {selectedAgent ? (
                <>
                  <p><strong>{selectedAgent.displayName}</strong></p>
                  <div className="meta-pill-row">
                    <span className={`status-chip ${agentTone(selectedAgent.status)}`}>{selectedAgent.status}</span>
                    <span className="status-chip muted">{selectedAgent.department}</span>
                    <span className="status-chip muted">{selectedAgent.profile}</span>
                  </div>
                  <div className="status-banner secondary" style={{ marginTop: "0.75rem" }}>{selectedAgent.job}</div>
                  <p className="section-body" style={{ marginTop: "0.75rem" }}>{selectedAgent.authority}</p>
                  <div className="mission-control-detail-grid">
                    <KeyValueRow label="Current assignment" value={selectedAgent.currentAssignment} />
                    <KeyValueRow label="Last heartbeat" value={formatDate(selectedAgent.lastHeartbeatAt)} />
                    <KeyValueRow label="Spawnable" value={selectedAgent.spawnable ? "yes" : "no"} />
                    <KeyValueRow label="Spawn surface" value={selectedAgent.spawnSurface} />
                    <KeyValueRow label="Spawn profile" value={selectedAgent.spawnProfile} />
                    <KeyValueRow label="Host impact" value={selectedAgent.hostImpact} />
                  </div>
                  <p className="section-body"><strong>Throughput note:</strong> {selectedAgent.throughputNote}</p>
                  <p className="section-body"><strong>Spawn strategy:</strong> {selectedAgent.spawnStrategy}</p>
                  <p className="section-body"><strong>Evidence boundary:</strong> {selectedAgent.evidenceBoundary}</p>
                  <div className="meta-pill-row">
                    {selectedAgent.focus.map((focusItem) => (
                      <span className="status-chip muted" key={focusItem}>{focusItem}</span>
                    ))}
                  </div>
                </>
              ) : (
                <p className="section-body">No agent selected yet.</p>
              )}
            </article>

            <article className="game-platform-card">
              <h3>Spawn policy</h3>
              {spawnPolicy ? (
                <>
                  <div className="mission-control-detail-grid">
                    <KeyValueRow label="Host seats" value={spawnPolicy.primaryHostSeats.join(", ")} />
                    <KeyValueRow label="Default worker surface" value={spawnPolicy.workerDefaultSurface} />
                    <KeyValueRow label="Concurrency guardrail" value={spawnPolicy.localConcurrencyGuardrail} />
                    <KeyValueRow label="Verifier policy" value={spawnPolicy.verifierPolicy} />
                    <KeyValueRow label="Heavy-work policy" value={spawnPolicy.heavyWorkPolicy} />
                    <KeyValueRow label="Preferred expensive surfaces" value={spawnPolicy.preferredExpensiveSurfaces.join(", ")} />
                  </div>
                  <p className="section-body">{spawnPolicy.note}</p>
                </>
              ) : (
                <p className="section-body">No spawn policy was returned by the registry yet.</p>
              )}
            </article>
          </div>

          <div className="mission-control-column">
            <article className="game-platform-card">
              <h3>Approvals</h3>
              <ul className="bullet-list">
                {approvals.map((approval) => (
                  <li key={approval.id}>
                    <strong>{approval.title}</strong>
                    <div className="meta-pill-row">
                      <span className={`status-chip ${approvalTone(approval.state)}`}>{approval.state}</span>
                      <span className="status-chip muted">{approval.owner}</span>
                    </div>
                    <p className="section-body">{approval.detail}</p>
                  </li>
                ))}
              </ul>
            </article>

            <article className="game-platform-card">
              <h3>Budget posture</h3>
              <ul className="bullet-list">
                {budgets.map((budget) => (
                  <li key={budget.id}>
                    <strong>{budget.label}</strong>
                    <div className="meta-pill-row">
                      <span className={`status-chip ${budgetTone(budget.status)}`}>{budget.status}</span>
                      <span className="status-chip muted">{budget.spent} / {budget.budget}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </article>

            <article className="game-platform-card">
              <h3>Worker inventory</h3>
              {workerMetadata.length ? (
                <ul className="bullet-list">
                  {workerMetadata.map((worker) => (
                    <li key={worker.id}>
                      <strong>{worker.label}</strong>
                      <div className="meta-pill-row">
                        <span className="status-chip muted">{worker.surface}</span>
                        <span className="status-chip muted">{worker.profile}</span>
                        <span className="status-chip muted">{worker.status}</span>
                      </div>
                      {worker.note ? <p className="section-body">{worker.note}</p> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="section-body">No worker metadata returned yet.</p>
              )}
            </article>
          </div>
        </div>
      ) : null}
    </section>
  );
}
