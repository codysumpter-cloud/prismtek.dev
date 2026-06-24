import { useMemo, useState } from "react";
import { formatDate, type ContinuitySnapshot, type RuntimeStatus, type SessionPayload } from "./liveShared";

export type DiagnosticId = "runtime" | "session" | "continuity" | "mail";

export type ControlEvent = {
  id: string;
  at: string;
  actor: string;
  tone: "secondary" | "warn" | "muted";
  title: string;
  detail: string;
};

type AgentCard = {
  id: string;
  name: string;
  department: string;
  status: "running" | "attention" | "idle";
  purpose: string;
  nextAction: string;
};

type RunCard = {
  id: string;
  title: string;
  owner: string;
  status: "running" | "partial" | "blocked" | "completed";
  stage: string;
  evidence: string;
};

type QueueCard = {
  id: string;
  title: string;
  priority: "high" | "medium" | "low";
  owner: string;
  action: DiagnosticId | null;
};

type ScheduleCard = {
  id: string;
  name: string;
  cadence: string;
  state: "active" | "paused";
  nextRun: string;
};

type ApprovalCard = {
  id: string;
  name: string;
  state: "required" | "approved" | "not-needed";
  detail: string;
};

type ManifestEntry = {
  id: string;
  title: string;
  description: string;
  meta: string;
  kind: "document" | "validation" | "profile" | "skill";
};

function panelStyle(columns = 1) {
  return {
    display: "grid",
    gap: "1rem",
    gridTemplateColumns: columns > 1 ? `repeat(${columns}, minmax(0, 1fr))` : "1fr"
  };
}

function statusChip(status: string) {
  if (["running", "approved", "active", "completed"].includes(status)) {
    return "secondary";
  }

  if (["attention", "blocked", "required"].includes(status)) {
    return "warn";
  }

  return "muted";
}

function deriveAgents(runtimeStatus: RuntimeStatus | null, continuitySnapshots: ContinuitySnapshot[]): AgentCard[] {
  return [
    {
      id: "router",
      name: "Executive Router",
      department: "Command",
      status: runtimeStatus?.healthy ? "running" : "attention",
      purpose: "Routes work across runtime, diagnostics, and release gates.",
      nextAction: runtimeStatus?.healthy ? "Keep live runs green." : "Run runtime sweep and repair degraded surfaces."
    },
    {
      id: "builder",
      name: "Builder Studio",
      department: "Product",
      status: runtimeStatus?.builder?.healthy ? "running" : "idle",
      purpose: "Owns generated-app readiness and builder proof state.",
      nextAction: runtimeStatus?.builder?.healthy ? "Review unsupported warnings." : "Bring builder parity proof online."
    },
    {
      id: "mail",
      name: "AgentMail Ops",
      department: "Communications",
      status: runtimeStatus?.mail?.relayReady ? "running" : "attention",
      purpose: "Owns inbox routing, draft boundaries, and external comms readiness.",
      nextAction: runtimeStatus?.mail?.relayReady ? "Monitor relay and inboxes." : "Configure relay before any live send."
    },
    {
      id: "continuity",
      name: "Continuity Monitor",
      department: "Operations",
      status: continuitySnapshots.some((item) => item.status === "error") ? "attention" : "running",
      purpose: "Keeps repo, runtime, and site snapshots aligned for operators.",
      nextAction: continuitySnapshots.length ? "Inspect stale or warning surfaces." : "Publish first continuity snapshot."
    },
    {
      id: "public-chat",
      name: "Public Chat Surface",
      department: "Frontend",
      status: runtimeStatus?.publicChat?.healthy ? "running" : "attention",
      purpose: "Owns customer-visible AI response readiness.",
      nextAction: runtimeStatus?.publicChat?.healthy ? "Track model and fallback behavior." : "Repair public chat before launch claims."
    },
    {
      id: "legacy-console",
      name: "Legacy Console Bridge",
      department: "Compatibility",
      status: runtimeStatus?.legacyConsole?.healthy ? "running" : "idle",
      purpose: "Tracks older operator console handoff health.",
      nextAction: runtimeStatus?.legacyConsole?.healthy ? "Keep bridge reachable." : "Treat legacy console as optional fallback only."
    }
  ];
}

function deriveRuns(runtimeStatus: RuntimeStatus | null, continuitySnapshots: ContinuitySnapshot[]): RunCard[] {
  return [
    {
      id: "run-runtime",
      title: "Runtime readiness sweep",
      owner: "Executive Router",
      status: runtimeStatus?.healthy ? "running" : "blocked",
      stage: runtimeStatus?.healthy ? "All primary surfaces reachable" : "Waiting on degraded surface",
      evidence: runtimeStatus?.healthy ? "Runtime status endpoint" : "Repair needed before full claim"
    },
    {
      id: "run-builder",
      title: "Builder parity pass",
      owner: "Builder Studio",
      status: runtimeStatus?.builder?.healthy ? "partial" : "blocked",
      stage: runtimeStatus?.builder?.healthy ? "Proof review" : "Builder not ready",
      evidence: runtimeStatus?.builder?.healthy ? runtimeStatus.builder.mode : "No builder proof yet"
    },
    {
      id: "run-mail",
      title: "Comms routing check",
      owner: "AgentMail Ops",
      status: runtimeStatus?.mail?.relayReady ? "completed" : "blocked",
      stage: runtimeStatus?.mail?.relayReady ? "Relay configured" : "Relay not ready",
      evidence: runtimeStatus?.mail?.provider || "Unknown provider"
    },
    {
      id: "run-continuity",
      title: "Continuity sync",
      owner: "Continuity Monitor",
      status: continuitySnapshots.some((item) => item.status === "error") ? "blocked" : "running",
      stage: `${continuitySnapshots.length} surfaces visible`,
      evidence: continuitySnapshots.map((item) => `${item.label}:${item.status}`).join(" · ") || "No snapshots"
    }
  ];
}

function deriveQueue(runtimeStatus: RuntimeStatus | null, continuitySnapshots: ContinuitySnapshot[]): QueueCard[] {
  return [
    {
      id: "queue-runtime",
      title: runtimeStatus?.healthy ? "Runtime claim review" : "Repair degraded runtime",
      priority: runtimeStatus?.healthy ? "medium" : "high",
      owner: "Executive Router",
      action: "runtime"
    },
    {
      id: "queue-mail",
      title: runtimeStatus?.mail?.relayReady ? "Review external send boundary" : "Configure AgentMail relay",
      priority: runtimeStatus?.mail?.relayReady ? "medium" : "high",
      owner: "AgentMail Ops",
      action: "mail"
    },
    {
      id: "queue-continuity",
      title: continuitySnapshots.length ? "Review continuity warnings" : "Publish continuity snapshots",
      priority: continuitySnapshots.some((item) => item.status !== "ok") ? "high" : "low",
      owner: "Continuity Monitor",
      action: "continuity"
    }
  ];
}

function deriveSchedules(runtimeStatus: RuntimeStatus | null): ScheduleCard[] {
  return [
    {
      id: "sched-runtime",
      name: "Runtime sweep",
      cadence: "Every 15 seconds in browser auto-refresh",
      state: "active",
      nextRun: "Automatic"
    },
    {
      id: "sched-docs",
      name: "Docs rebuild review",
      cadence: "On docs changes",
      state: "active",
      nextRun: "Next docs push"
    },
    {
      id: "sched-mail",
      name: "Mail readiness review",
      cadence: runtimeStatus?.mail?.configured ? "Manual operator trigger" : "Paused until configured",
      state: runtimeStatus?.mail?.configured ? "active" : "paused",
      nextRun: runtimeStatus?.mail?.configured ? "On operator request" : "After relay setup"
    }
  ];
}

function deriveApprovals(runtimeStatus: RuntimeStatus | null): ApprovalCard[] {
  return [
    {
      id: "approve-runtime",
      name: "Full runtime claim",
      state: runtimeStatus?.healthy ? "approved" : "required",
      detail: "Blocked whenever core runtime surfaces are degraded."
    },
    {
      id: "approve-comms",
      name: "External communications",
      state: runtimeStatus?.mail?.relayReady ? "approved" : "required",
      detail: "Relay must be configured before live send claims."
    },
    {
      id: "approve-builder",
      name: "Builder release state",
      state: runtimeStatus?.builder?.healthy ? "not-needed" : "required",
      detail: "Builder proof must be healthy before release-ready language."
    }
  ];
}

export function MissionControlDashboard({
  runtimeStatus,
  continuitySnapshots,
  session,
  eventFeed,
  manifestEntries,
  selectedManifestId,
  onSelectManifest,
  onRunDiagnostic,
  onRefresh,
  autoRefresh,
  lastRefreshAt,
  refreshing
}: {
  runtimeStatus: RuntimeStatus | null;
  continuitySnapshots: ContinuitySnapshot[];
  session: SessionPayload | null;
  eventFeed: ControlEvent[];
  manifestEntries: ManifestEntry[];
  selectedManifestId: string;
  onSelectManifest: (id: string) => void;
  onRunDiagnostic: (id: DiagnosticId) => void;
  onRefresh: () => void;
  autoRefresh: boolean;
  lastRefreshAt: string | null;
  refreshing: boolean;
}) {
  const [selectedAgentId, setSelectedAgentId] = useState<string>("router");
  const [selectedRunId, setSelectedRunId] = useState<string>("run-runtime");

  const agents = useMemo(() => deriveAgents(runtimeStatus, continuitySnapshots), [continuitySnapshots, runtimeStatus]);
  const runs = useMemo(() => deriveRuns(runtimeStatus, continuitySnapshots), [continuitySnapshots, runtimeStatus]);
  const queue = useMemo(() => deriveQueue(runtimeStatus, continuitySnapshots), [continuitySnapshots, runtimeStatus]);
  const schedules = useMemo(() => deriveSchedules(runtimeStatus), [runtimeStatus]);
  const approvals = useMemo(() => deriveApprovals(runtimeStatus), [runtimeStatus]);

  const selectedAgent = agents.find((item) => item.id === selectedAgentId) ?? agents[0];
  const selectedRun = runs.find((item) => item.id === selectedRunId) ?? runs[0];
  const selectedManifest = manifestEntries.find((item) => item.id === selectedManifestId) ?? manifestEntries[0];

  return (
    <section className="panel">
      <div className="game-platform-card-top">
        <div>
          <h2 className="section-title">Control plane</h2>
          <p className="section-body">Real-time operator model over the site’s live runtime, continuity, session, and mail surfaces.</p>
        </div>
        <div className="status-chip-row">
          <span className={`status-chip ${statusChip(runtimeStatus?.healthy ? "running" : "blocked")}`}>runtime {runtimeStatus?.healthy ? "running" : "blocked"}</span>
          <span className={`status-chip ${statusChip(autoRefresh ? "active" : "idle")}`}>auto refresh {autoRefresh ? "on" : "off"}</span>
          <span className="status-chip muted">{lastRefreshAt ? `updated ${lastRefreshAt}` : "not loaded"}</span>
        </div>
      </div>

      <div style={panelStyle(2)}>
        <article className="game-platform-card">
          <div className="game-platform-card-top">
            <div>
              <h3>Mission control board</h3>
              <p className="section-body">Player: {session?.playerName || "loading"} · Active surfaces: {continuitySnapshots.length}</p>
            </div>
            <button className="button compact secondary" type="button" onClick={onRefresh}>{refreshing ? "Refreshing..." : "Refresh now"}</button>
          </div>
          <div style={panelStyle(2)}>
            <div className="leaderboard-card">
              <h4>Live runs</h4>
              <ul className="bullet-list">
                {runs.map((run) => (
                  <li key={run.id}>
                    <button type="button" className="mission-control-item" style={{ width: "100%", textAlign: "left" }} onClick={() => setSelectedRunId(run.id)}>
                      <strong>{run.title}</strong>
                      <span>{run.owner}</span>
                    </button>
                    <div className="meta-pill-row">
                      <span className={`status-chip ${statusChip(run.status)}`}>{run.status}</span>
                      <span className="status-chip muted">{run.stage}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="leaderboard-card">
              <h4>Run inspector</h4>
              {selectedRun ? (
                <>
                  <p><strong>{selectedRun.title}</strong></p>
                  <p className="section-body">{selectedRun.owner}</p>
                  <div className="status-banner secondary">{selectedRun.stage}</div>
                  <p className="section-body" style={{ marginTop: "0.75rem" }}>{selectedRun.evidence}</p>
                </>
              ) : null}
            </div>
          </div>
        </article>

        <article className="game-platform-card">
          <div className="game-platform-card-top">
            <div>
              <h3>Agent organization</h3>
              <p className="section-body">Team-style roster with selectable workers and departments.</p>
            </div>
          </div>
          <div style={panelStyle(2)}>
            <div className="leaderboard-card">
              <h4>Departments</h4>
              <ul className="bullet-list">
                {agents.map((agent) => (
                  <li key={agent.id}>
                    <button type="button" className="mission-control-item" style={{ width: "100%", textAlign: "left" }} onClick={() => setSelectedAgentId(agent.id)}>
                      <strong>{agent.name}</strong>
                      <span>{agent.department}</span>
                    </button>
                    <div className="meta-pill-row">
                      <span className={`status-chip ${statusChip(agent.status)}`}>{agent.status}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="leaderboard-card">
              <h4>Selected agent</h4>
              {selectedAgent ? (
                <>
                  <p><strong>{selectedAgent.name}</strong></p>
                  <p className="section-body">{selectedAgent.department}</p>
                  <div className="status-banner secondary">{selectedAgent.purpose}</div>
                  <p className="section-body" style={{ marginTop: "0.75rem" }}>{selectedAgent.nextAction}</p>
                </>
              ) : null}
            </div>
          </div>
        </article>

        <article className="game-platform-card">
          <h3>Queue and approvals</h3>
          <div style={panelStyle(2)}>
            <div className="leaderboard-card">
              <h4>Operator queue</h4>
              <ul className="bullet-list">
                {queue.map((item) => (
                  <li key={item.id}>
                    <strong>{item.title}</strong>
                    <div className="meta-pill-row">
                      <span className={`status-chip ${statusChip(item.priority === "high" ? "blocked" : item.priority === "medium" ? "idle" : "active")}`}>{item.priority}</span>
                      <span className="status-chip muted">{item.owner}</span>
                    </div>
                    {item.action ? (
                      <button className="button compact ghost" type="button" onClick={() => onRunDiagnostic(item.action!)} style={{ marginTop: "0.5rem" }}>Run related check</button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
            <div className="leaderboard-card">
              <h4>Approvals</h4>
              <ul className="bullet-list">
                {approvals.map((item) => (
                  <li key={item.id}>
                    <strong>{item.name}</strong>
                    <div className="meta-pill-row">
                      <span className={`status-chip ${statusChip(item.state)}`}>{item.state}</span>
                    </div>
                    <p className="section-body">{item.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </article>

        <article className="game-platform-card">
          <h3>Schedules and event feed</h3>
          <div style={panelStyle(2)}>
            <div className="leaderboard-card">
              <h4>Schedules</h4>
              <ul className="bullet-list">
                {schedules.map((item) => (
                  <li key={item.id}>
                    <strong>{item.name}</strong>
                    <div className="meta-pill-row">
                      <span className={`status-chip ${statusChip(item.state)}`}>{item.state}</span>
                      <span className="status-chip muted">{item.cadence}</span>
                    </div>
                    <p className="section-body">{item.nextRun}</p>
                  </li>
                ))}
              </ul>
            </div>
            <div className="leaderboard-card">
              <h4>Event feed</h4>
              <ul className="bullet-list">
                {eventFeed.slice(0, 8).map((event) => (
                  <li key={event.id}>
                    <strong>{event.title}</strong>
                    <div className="meta-pill-row">
                      <span className={`status-chip ${event.tone}`}>{event.actor}</span>
                      <span className="status-chip muted">{formatDate(event.at)}</span>
                    </div>
                    <p className="section-body">{event.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </article>

        <article className="game-platform-card">
          <h3>Workstation map</h3>
          <div style={panelStyle(2)}>
            <div className="leaderboard-card">
              <h4>References</h4>
              <ul className="bullet-list">
                {manifestEntries.map((item) => (
                  <li key={item.id}>
                    <button type="button" className="mission-control-item" style={{ width: "100%", textAlign: "left" }} onClick={() => onSelectManifest(item.id)}>
                      <strong>{item.title}</strong>
                      <span>{item.kind}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="leaderboard-card">
              <h4>Selected reference</h4>
              {selectedManifest ? (
                <>
                  <p><strong>{selectedManifest.title}</strong></p>
                  <code className="operator-meta">{selectedManifest.meta}</code>
                  <p className="section-body" style={{ marginTop: "0.75rem" }}>{selectedManifest.description}</p>
                </>
              ) : null}
            </div>
          </div>
        </article>

        <article className="game-platform-card">
          <h3>Live controls</h3>
          <div className="hero-actions">
            <button className="button secondary" type="button" onClick={() => onRunDiagnostic("runtime")}>Runtime sweep</button>
            <button className="button secondary" type="button" onClick={() => onRunDiagnostic("continuity")}>Continuity sync</button>
            <button className="button secondary" type="button" onClick={() => onRunDiagnostic("mail")}>Mail routing</button>
            <button className="button secondary" type="button" onClick={() => onRunDiagnostic("session")}>Session probe</button>
          </div>
        </article>
      </div>
    </section>
  );
}
