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
  profile: "router" | "builder" | "mail" | "ops";
  notes: string;
};

type Props = {
  runtimeStatus: RuntimeStatus | null;
  session: SessionPayload | null;
  continuitySnapshots: ContinuitySnapshot[];
  runs: ControlRun[];
  schedules: ControlSchedule[];
  selectedRunId: string;
  onSelectRun: (runId: string) => void;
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

export function MissionControlDashboard({
  runtimeStatus,
  session,
  continuitySnapshots,
  runs,
  schedules,
  selectedRunId,
  onSelectRun,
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
  const selectedRun = runs.find((run) => run.id === selectedRunId) ?? runs[0] ?? null;

  return (
    <section className="panel">
      <div className="game-platform-card-top">
        <div>
          <h2 className="section-title">Control slice</h2>
          <p className="section-body">This view is built for action: create a task, move a run, inspect the log, and drive scheduler state.</p>
        </div>
        <div className="status-chip-row">
          <span className={`status-chip ${runtimeStatus?.healthy ? "secondary" : "warn"}`}>
            runtime {runtimeStatus?.healthy ? "healthy" : "degraded"}
          </span>
          <span className={`status-chip ${autoRefresh ? "secondary" : "muted"}`}>auto refresh {autoRefresh ? "on" : "off"}</span>
          <span className="status-chip muted">{lastRefreshAt ? formatDate(lastRefreshAt) : "not refreshed yet"}</span>
        </div>
      </div>

      <div className="mission-control-grid">
        <div className="mission-control-column">
          <article className="game-platform-card">
            <div className="game-platform-card-top">
              <div>
                <h3>New task</h3>
                <p className="section-body">Create a run from the browser and send it into the operator queue.</p>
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

            <label className="section-body" htmlFor="mission-task-profile">Worker profile</label>
            <select
              id="mission-task-profile"
              className="operator-input"
              value={taskDraft.profile}
              onChange={(event) => onTaskDraftChange({ profile: event.target.value as NewTaskDraft["profile"] })}
            >
              <option value="router">Executive Router</option>
              <option value="builder">Builder Studio</option>
              <option value="mail">AgentMail Ops</option>
              <option value="ops">Continuity Monitor</option>
            </select>

            <label className="section-body" htmlFor="mission-task-notes">Notes</label>
            <textarea
              id="mission-task-notes"
              className="operator-input"
              rows={4}
              value={taskDraft.notes}
              onChange={(event) => onTaskDraftChange({ notes: event.target.value })}
              placeholder="What should the operator or worker verify?"
            />

            <div className="hero-actions">
              <button className="button primary" type="button" onClick={onCreateTask}>Create run</button>
              <button className="button ghost" type="button" onClick={() => onTaskDraftChange({ title: "", notes: "" })}>Clear</button>
            </div>
          </article>

          <article className="game-platform-card">
            <h3>Active runs</h3>
            <ul className="bullet-list">
              {runs.map((run) => (
                <li key={run.id}>
                  <button
                    type="button"
                    className="mission-control-item"
                    style={{ width: "100%", textAlign: "left" }}
                    onClick={() => onSelectRun(run.id)}
                  >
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
        </div>

        <div className="mission-control-column">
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

                <div className="hero-actions">
                  <button className="button compact secondary" type="button" onClick={() => onRunAction("start")}>Start</button>
                  <button className="button compact secondary" type="button" onClick={() => onRunAction("retry")}>Retry</button>
                  <button className="button compact secondary" type="button" onClick={() => onRunAction("complete")}>Complete</button>
                  <button className="button compact ghost" type="button" onClick={() => onRunAction("block")}>Block</button>
                  <button className="button compact ghost" type="button" onClick={() => onRunAction("cancel")}>Cancel</button>
                </div>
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
            <h3>Run actions</h3>
            <p className="section-body">These controls hit real site diagnostics and append the result to the selected run log.</p>
            <div className="hero-actions">
              <button className="button secondary" type="button" onClick={() => onRunDiagnostic("runtime")}>Runtime sweep</button>
              <button className="button secondary" type="button" onClick={() => onRunDiagnostic("continuity")}>Continuity sync</button>
              <button className="button secondary" type="button" onClick={() => onRunDiagnostic("mail")}>Mail routing</button>
              <button className="button secondary" type="button" onClick={() => onRunDiagnostic("session")}>Session probe</button>
            </div>
            <div className="status-chip-row" style={{ marginTop: "0.75rem" }}>
              <span className={`status-chip ${runtimeStatus?.healthy ? "secondary" : "warn"}`}>runtime</span>
              <span className="status-chip muted">{session?.playerName || "guest"}</span>
              <span className="status-chip muted">{continuitySnapshots.length} continuity surfaces</span>
            </div>
          </article>

          <article className="game-platform-card">
            <h3>Scheduler</h3>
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
                    <button className="button compact secondary" type="button" onClick={() => onScheduleAction(schedule.id, "run-now")}>
                      Run now
                    </button>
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
    </section>
  );
}
