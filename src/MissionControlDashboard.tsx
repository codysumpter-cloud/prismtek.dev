import type { ContinuitySnapshot, RuntimeStatus } from "./liveShared";

type RunRecord = {
  id: string;
  title: string;
  status: "running" | "completed" | "blocked" | "partial";
  owner: string;
  verifier: string;
  access: string;
  updatedAt: string;
};

type TaskRecord = {
  id: string;
  title: string;
  assignee: string;
  status: "todo" | "active" | "review" | "blocked" | "done";
  budget: string;
  nextAction: string;
};

type ScheduleRecord = {
  id: string;
  name: string;
  frequency: string;
  nextRun: string;
  state: "active" | "paused";
};

type MemoryRecord = {
  id: string;
  topic: string;
  summary: string;
  source: string;
};

type ApprovalRecord = {
  id: string;
  name: string;
  boundary: string;
  state: "required" | "approved" | "not-needed";
};

function tone(status: string) {
  switch (status) {
    case "completed":
    case "done":
    case "approved":
    case "active":
    case "running":
      return "secondary";
    case "blocked":
    case "required":
      return "warn";
    case "partial":
    case "review":
    case "paused":
      return "muted";
    default:
      return "muted";
  }
}

function deriveRuns(runtimeStatus: RuntimeStatus | null, continuitySnapshots: ContinuitySnapshot[]): RunRecord[] {
  return [
    {
      id: "site-runtime",
      title: "Prismtek public runtime",
      status: runtimeStatus?.healthy ? "running" : "blocked",
      owner: "host",
      verifier: runtimeStatus?.legacyConsole?.healthy ? "live checks" : "runtime probe",
      access: runtimeStatus?.healthy ? "full-analysis" : "partial-access",
      updatedAt: runtimeStatus?.checkedAt || continuitySnapshots[0]?.updatedAt || new Date().toISOString()
    },
    {
      id: "builder-review",
      title: "Builder Studio parity review",
      status: runtimeStatus?.builder?.healthy ? "partial" : "blocked",
      owner: "builder-studio",
      verifier: "parity panel",
      access: runtimeStatus?.builder?.healthy ? "full-analysis" : "metadata-only",
      updatedAt: continuitySnapshots.find((item) => item.surface === "repo")?.updatedAt || new Date().toISOString()
    },
    {
      id: "mail-routing",
      title: "AgentMail routing health",
      status: runtimeStatus?.mail?.relayReady ? "completed" : "blocked",
      owner: "communications",
      verifier: runtimeStatus?.mail?.configured ? "mail status endpoint" : "config check",
      access: runtimeStatus?.mail?.configured ? "full-analysis" : "partial-access",
      updatedAt: runtimeStatus?.checkedAt || new Date().toISOString()
    }
  ];
}

function deriveTasks(runtimeStatus: RuntimeStatus | null, continuitySnapshots: ContinuitySnapshot[]): TaskRecord[] {
  return [
    {
      id: "task-runtime-doctor",
      title: "Keep runtime doctor green",
      assignee: "host",
      status: runtimeStatus?.healthy ? "review" : "blocked",
      budget: "1 run / deploy",
      nextAction: runtimeStatus?.healthy ? "Re-run before any full-runtime claim." : "Repair failing runtime surface."
    },
    {
      id: "task-continuity",
      title: "Refresh continuity snapshots",
      assignee: "operator",
      status: continuitySnapshots.length ? "active" : "todo",
      budget: "5 snapshots",
      nextAction: continuitySnapshots.length ? "Inspect stale surfaces and update owners." : "Publish first continuity snapshot."
    },
    {
      id: "task-builder-proof",
      title: "Builder proof and release readiness",
      assignee: "builder-studio",
      status: runtimeStatus?.builder?.healthy ? "review" : "todo",
      budget: "1 parity pass",
      nextAction: runtimeStatus?.builder?.healthy ? "Review unsupported surface warnings." : "Bring builder persistence and proof path online."
    }
  ];
}

function deriveSchedules(runtimeStatus: RuntimeStatus | null): ScheduleRecord[] {
  return [
    {
      id: "schedule-runtime",
      name: "Runtime doctor",
      frequency: "before deploy",
      nextRun: "next branch update",
      state: "active"
    },
    {
      id: "schedule-docs",
      name: "Docs build",
      frequency: "on docs changes",
      nextRun: "on next docs diff",
      state: "active"
    },
    {
      id: "schedule-mail",
      name: "Mail routing review",
      frequency: "manual for now",
      nextRun: runtimeStatus?.mail?.configured ? "operator-triggered" : "after secrets are configured",
      state: runtimeStatus?.mail?.configured ? "active" : "paused"
    }
  ];
}

function deriveMemory(runtimeStatus: RuntimeStatus | null, continuitySnapshots: ContinuitySnapshot[]): MemoryRecord[] {
  return [
    {
      id: "memory-boundary",
      topic: "Runtime boundary",
      summary: "Cloudflare Pages is the public site and serverless companion, not the persistent OpenClaw host runtime.",
      source: "docs/RUNTIME_BOUNDARY.md"
    },
    {
      id: "memory-continuity",
      topic: "Continuity snapshots",
      summary: continuitySnapshots.length
        ? `Last known continuity surfaces: ${continuitySnapshots.map((item) => item.label).join(", ")}.`
        : "Continuity needs an operator-visible snapshot stream.",
      source: "mission-control"
    },
    {
      id: "memory-mail",
      topic: "Communications proof",
      summary: runtimeStatus?.mail?.relayReady
        ? "AgentMail relay is configured and reviewable from the workstation."
        : "Mail relay cannot be claimed ready until configuration and proof pass.",
      source: "/api/agentmail-status"
    }
  ];
}

function deriveApprovals(runtimeStatus: RuntimeStatus | null): ApprovalRecord[] {
  return [
    {
      id: "approval-runtime-claim",
      name: "Full runtime claim",
      boundary: "truthful runtime reporting",
      state: runtimeStatus?.healthy ? "approved" : "required"
    },
    {
      id: "approval-mail-send",
      name: "External communications",
      boundary: "mail routing",
      state: runtimeStatus?.mail?.relayReady ? "approved" : "required"
    },
    {
      id: "approval-public-release",
      name: "Builder release-ready state",
      boundary: "builder parity",
      state: runtimeStatus?.builder?.healthy ? "not-needed" : "required"
    }
  ];
}

export function MissionControlDashboard({
  runtimeStatus,
  continuitySnapshots
}: {
  runtimeStatus: RuntimeStatus | null;
  continuitySnapshots: ContinuitySnapshot[];
}) {
  const runs = deriveRuns(runtimeStatus, continuitySnapshots);
  const tasks = deriveTasks(runtimeStatus, continuitySnapshots);
  const schedules = deriveSchedules(runtimeStatus);
  const memory = deriveMemory(runtimeStatus, continuitySnapshots);
  const approvals = deriveApprovals(runtimeStatus);
  const usage = [
    { label: "Runs visible", value: String(runs.length) },
    { label: "Tasks visible", value: String(tasks.length) },
    { label: "Continuity surfaces", value: String(continuitySnapshots.length) },
    { label: "Mail mode", value: runtimeStatus?.mail?.mode || "checking" }
  ];

  return (
    <section className="panel">
      <div className="game-platform-card-top">
        <div>
          <h2 className="section-title">Mission Control dashboard</h2>
          <p className="section-body">
            This is the downstream browser mission-control layer: runs, tasks, approvals, schedules, memory, and usage in one operator view.
          </p>
        </div>
        <div className="status-chip-row">
          <span className={`status-chip ${tone(runs[0]?.status || "blocked")}`}>runtime {runs[0]?.status}</span>
          <span className={`status-chip ${tone(approvals[0]?.state || "required")}`}>claims {approvals[0]?.state}</span>
          <span className={`status-chip ${tone(schedules[2]?.state || "paused")}`}>mail {schedules[2]?.state}</span>
        </div>
      </div>

      <div className="mission-control-activity-grid">
        <article className="leaderboard-card">
          <h3>Runs</h3>
          <ul className="bullet-list">
            {runs.map((run) => (
              <li key={run.id}>
                <strong>{run.title}</strong> — {run.owner} — {run.verifier}
                <div className="meta-pill-row">
                  <span className={`status-chip ${tone(run.status)}`}>{run.status}</span>
                  <span className="status-chip muted">{run.access}</span>
                  <span className="status-chip muted">{run.updatedAt}</span>
                </div>
              </li>
            ))}
          </ul>
        </article>

        <article className="leaderboard-card">
          <h3>Tasks</h3>
          <ul className="bullet-list">
            {tasks.map((task) => (
              <li key={task.id}>
                <strong>{task.title}</strong> — {task.assignee}
                <div className="meta-pill-row">
                  <span className={`status-chip ${tone(task.status)}`}>{task.status}</span>
                  <span className="status-chip muted">{task.budget}</span>
                </div>
                <div className="status-banner secondary" style={{ marginTop: "0.5rem" }}>
                  {task.nextAction}
                </div>
              </li>
            ))}
          </ul>
        </article>

        <article className="leaderboard-card">
          <h3>Approvals</h3>
          <ul className="bullet-list">
            {approvals.map((approval) => (
              <li key={approval.id}>
                <strong>{approval.name}</strong> — {approval.boundary}
                <div className="meta-pill-row">
                  <span className={`status-chip ${tone(approval.state)}`}>{approval.state}</span>
                </div>
              </li>
            ))}
          </ul>
        </article>

        <article className="leaderboard-card">
          <h3>Schedules</h3>
          <ul className="bullet-list">
            {schedules.map((schedule) => (
              <li key={schedule.id}>
                <strong>{schedule.name}</strong>
                <div className="meta-pill-row">
                  <span className={`status-chip ${tone(schedule.state)}`}>{schedule.state}</span>
                  <span className="status-chip muted">{schedule.frequency}</span>
                </div>
                <div className="status-banner secondary" style={{ marginTop: "0.5rem" }}>
                  Next run: {schedule.nextRun}
                </div>
              </li>
            ))}
          </ul>
        </article>

        <article className="leaderboard-card">
          <h3>Memory</h3>
          <ul className="bullet-list">
            {memory.map((item) => (
              <li key={item.id}>
                <strong>{item.topic}</strong>
                <div className="status-banner secondary" style={{ marginTop: "0.5rem" }}>
                  {item.summary}
                </div>
                <div className="meta-pill-row">
                  <span className="status-chip muted">{item.source}</span>
                </div>
              </li>
            ))}
          </ul>
        </article>

        <article className="leaderboard-card">
          <h3>Usage</h3>
          <ul className="bullet-list">
            {usage.map((item) => (
              <li key={item.label}>
                <strong>{item.label}</strong>
                <div className="meta-pill-row">
                  <span className="status-chip muted">{item.value}</span>
                </div>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </section>
  );
}
