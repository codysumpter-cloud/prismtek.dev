import { type ComponentProps, type ReactNode, useEffect, useMemo, useState } from "react";
import { fetchJson, formatDate } from "./liveShared";
import {
  MissionControlDashboard as BaseDashboard,
  type ControlEvent,
  type ControlRun,
  type ControlSchedule,
  type DiagnosticId as BaseDiagnosticId,
  type NewTaskDraft
} from "./MissionControlDashboardV3";
import {
  createUnavailableEnvelope,
  formatFileSize,
  type CouncilRegistryData,
  type OllamaModelsData,
  type ProvenanceEnvelope,
  type SkillCatalogData
} from "./missionControlObservabilityV2";

export type DiagnosticId = BaseDiagnosticId | "openclaw";
export type { ControlEvent, ControlRun, ControlSchedule, NewTaskDraft };

type OpenClawDeckTab = "deck" | "lanes" | "models" | "control";
type OpenClawWorker = {
  id: string;
  label: string;
  status: string;
  surface?: string | null;
  profile?: string | null;
  assignment?: string | null;
  updatedAt?: string | null;
};
type OpenClawQueue = { id: string; label: string; pending: number; running: number; blocked: number };
type OpenClawGateway = {
  healthy: boolean;
  configured: boolean;
  label: string;
  url?: string | null;
  dashboardUrl?: string | null;
  mode: string;
  version?: string | null;
  latencyMs?: number | null;
  workerCount: number;
  activeSessions: number;
  queueDepth: number;
  lastUpdated?: string | null;
  note?: string | null;
};
type OpenClawData = {
  gateway: OpenClawGateway;
  sessions: { active: number; queued: number; blocked: number; completed: number };
  workers: OpenClawWorker[];
  queues: OpenClawQueue[];
  notes: string[];
};
type Props = Omit<ComponentProps<typeof BaseDashboard>, "onRunDiagnostic"> & {
  onRunDiagnostic: (id: DiagnosticId) => void;
};

function modeTone(mode: string) {
  if (mode === "live" || mode === "connected") return "secondary";
  if (mode === "fallback" || mode === "degraded" || mode === "standby" || mode === "unavailable") return "warn";
  return "muted";
}

function workerTone(status: string) {
  if (status === "healthy" || status === "running" || status === "active") return "secondary";
  if (status === "blocked" || status === "offline" || status === "degraded") return "warn";
  return "muted";
}

function surfaceTone(surface: string) {
  if (surface === "github") return "secondary";
  if (surface === "worker") return "muted";
  if (surface === "host") return "warn";
  return "muted";
}

function formatOptionalDate(value?: string | null) {
  return value ? formatDate(value) : "unknown";
}

function fetchEnvelope<T>(url: string, label: string) {
  return fetchJson<ProvenanceEnvelope<T>>(url).catch((error) =>
    createUnavailableEnvelope<T>(label, url, String(error instanceof Error ? error.message : error))
  );
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="mission-control-kv">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function DeckTabButton({
  id,
  title,
  helper,
  activeTab,
  onSelect
}: {
  id: OpenClawDeckTab;
  title: string;
  helper: string;
  activeTab: OpenClawDeckTab;
  onSelect: (tab: OpenClawDeckTab) => void;
}) {
  return (
    <button
      type="button"
      className={`mission-control-openclaw-tab ${activeTab === id ? "active" : ""}`}
      onClick={() => onSelect(id)}
    >
      <span className="mission-control-openclaw-tab-title">{title}</span>
      <span className="mission-control-openclaw-tab-helper">{helper}</span>
    </button>
  );
}

function buildRecommendations(
  openclaw: OpenClawData | null,
  envelope: ProvenanceEnvelope<OpenClawData> | null,
  queueTotals: { pending: number; running: number; blocked: number },
  remoteWorkerCount: number
) {
  const gateway = openclaw?.gateway;
  const items = [];
  if (!gateway?.configured) {
    items.push("Bridge URL is missing. Mission Control can only show fallback truth until the MacBook bridge is configured.");
  }
  if (gateway?.configured && !gateway.healthy) {
    items.push("The bridge is configured but degraded. Probe the bridge first before trusting dashboard claims.");
  }
  if (!gateway?.dashboardUrl) {
    items.push("No external dashboard URL is exposed right now, so this site deck is the main operator view.");
  }
  if (gateway?.configured && !openclaw?.workers.length) {
    items.push("No workers are reporting through the bridge yet. Confirm the local worker inventory is alive.");
  }
  if (queueTotals.blocked > 0) {
    items.push("Blocked queue work is visible. Clear blocked work before calling the fleet healthy.");
  }
  if (remoteWorkerCount <= 0) {
    items.push("No remote worker lanes are reporting. Heavy work will stay closer to the host until GitHub workers show up.");
  }
  if (envelope?.provenance.note && envelope.provenance.mode !== "live") {
    items.push(envelope.provenance.note);
  }
  return Array.from(new Set(items)).slice(0, 5);
}

export function MissionControlDashboard(props: Props) {
  const [activeTab, setActiveTab] = useState<OpenClawDeckTab>("deck");
  const [openclawEnvelope, setOpenclawEnvelope] = useState<ProvenanceEnvelope<OpenClawData> | null>(null);
  const [councilEnvelope, setCouncilEnvelope] = useState<ProvenanceEnvelope<CouncilRegistryData> | null>(null);
  const [ollamaEnvelope, setOllamaEnvelope] = useState<ProvenanceEnvelope<OllamaModelsData> | null>(null);
  const [skillEnvelope, setSkillEnvelope] = useState<ProvenanceEnvelope<SkillCatalogData> | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadDeck() {
      const [openclaw, council, ollama, skills] = await Promise.all([
        fetchEnvelope<OpenClawData>("/api/openclaw-status", "Mission Control OpenClaw bridge"),
        fetchEnvelope<CouncilRegistryData>("/api/council-registry", "Mission Control council registry"),
        fetchEnvelope<OllamaModelsData>("/api/ollama-usage", "Mission Control Ollama models"),
        fetchEnvelope<SkillCatalogData>("/api/skill-execution-logs", "Mission Control skill execution logs")
      ]);

      if (cancelled) {
        return;
      }

      setOpenclawEnvelope(openclaw);
      setCouncilEnvelope(council);
      setOllamaEnvelope(ollama);
      setSkillEnvelope(skills);
    }

    void loadDeck();

    return () => {
      cancelled = true;
    };
  }, [props.lastRefreshAt]);

  const openclaw = openclawEnvelope?.data ?? null;
  const gateway = openclaw?.gateway ?? null;
  const workers = openclaw?.workers ?? [];
  const queues = openclaw?.queues ?? [];
  const notes = openclaw?.notes ?? [];
  const registryMembers = councilEnvelope?.data?.council ?? [];
  const workerMetadata = councilEnvelope?.data?.workers ?? [];
  const spawnPolicy = councilEnvelope?.data?.spawnPolicy ?? null;
  const models = ollamaEnvelope?.data?.models ?? [];
  const skills = skillEnvelope?.data?.skills ?? [];
  const selectedRun = props.runs.find((run) => run.id === props.selectedRunId) ?? props.runs[0] ?? null;

  const queueTotals = useMemo(
    () =>
      queues.reduce(
        (totals, queue) => ({
          pending: totals.pending + queue.pending,
          running: totals.running + queue.running,
          blocked: totals.blocked + queue.blocked
        }),
        { pending: 0, running: 0, blocked: 0 }
      ),
    [queues]
  );

  const councilAgents = useMemo(
    () =>
      props.agents.map((agent) => {
        const registry = registryMembers.find((member) => member.id === agent.id);
        return {
          ...agent,
          displayName: registry?.name ?? agent.displayName,
          currentAssignment: registry?.currentAssignment ?? agent.currentAssignment,
          spawnSurface: registry?.spawnSurface ?? agent.spawnSurface,
          spawnProfile: registry?.spawnProfile ?? agent.spawnProfile,
          hostImpact: registry?.hostImpact ?? agent.hostImpact,
          throughputNote: registry?.throughputNote ?? agent.throughputNote,
          lastHeartbeatAt: registry?.lastHeartbeatAt ?? registry?.lastSeen ?? agent.lastHeartbeatAt
        };
      }),
    [props.agents, registryMembers]
  );

  const laneCounts = useMemo(
    () =>
      councilAgents.reduce(
        (totals, agent) => {
          if (agent.spawnSurface === "host") totals.host += 1;
          if (agent.spawnSurface === "worker") totals.worker += 1;
          if (agent.spawnSurface === "github") totals.github += 1;
          return totals;
        },
        { host: 0, worker: 0, github: 0 }
      ),
    [councilAgents]
  );

  const remoteWorkerCount = workerMetadata.filter((worker) => worker.surface === "github").length;
  const recommendations = useMemo(
    () => buildRecommendations(openclaw, openclawEnvelope, queueTotals, remoteWorkerCount),
    [openclaw, openclawEnvelope, queueTotals, remoteWorkerCount]
  );

  const sessionBoard = {
    active: openclaw?.sessions.active ?? gateway?.activeSessions ?? 0,
    queued: openclaw?.sessions.queued ?? gateway?.queueDepth ?? queueTotals.pending,
    blocked: openclaw?.sessions.blocked ?? queueTotals.blocked,
    completed: openclaw?.sessions.completed ?? 0
  };

  const incidentState = !gateway?.configured ? "unconfigured" : gateway.healthy ? "healthy" : "degraded";
  const incidentTone = incidentState === "healthy" ? "secondary" : incidentState === "degraded" ? "warn" : "muted";
  const liveSurfaceCount = [openclawEnvelope, councilEnvelope, ollamaEnvelope, skillEnvelope].filter(
    (entry) => entry?.provenance.mode === "live"
  ).length;
  const incidentMessage =
    incidentState === "healthy"
      ? `Bridge live · ${workers.length} workers · ${sessionBoard.active} active sessions`
      : incidentState === "degraded"
        ? `Bridge degraded · ${queueTotals.blocked} blocked · queue ${gateway?.queueDepth ?? queueTotals.pending}`
        : "Bridge not configured yet. The site can only show fallback truth.";

  return (
    <>
      <section className="panel">
        <article className="mission-control-openclaw-shell">
          <div className="mission-control-openclaw-marquee">
            <div className="mission-control-openclaw-marquee-copy">
              <div className="mission-control-openclaw-marquee-top">
                <strong>OpenClaw command deck</strong>
                <span className={`status-chip ${incidentTone}`}>{incidentState}</span>
              </div>
              <p>
                Site-native operator deck for the live bridge, council lanes, model inventory, and dispatch posture.
                This stays honest about live, fallback, and unavailable data instead of pretending the control plane is
                bigger than the bridge exposes.
              </p>
              <div className="status-chip-row">
                <span className={`status-chip ${modeTone(openclawEnvelope?.provenance.mode || gateway?.mode || "unavailable")}`}>
                  {openclawEnvelope?.provenance.mode || gateway?.mode || "unavailable"}
                </span>
                <span className="status-chip muted">workers {gateway?.workerCount ?? workers.length}</span>
                <span className="status-chip muted">sessions {sessionBoard.active}</span>
                <span className="status-chip muted">queue {gateway?.queueDepth ?? sessionBoard.queued}</span>
                <span className="status-chip muted">live surfaces {liveSurfaceCount}/4</span>
              </div>
              <p className="mission-control-openclaw-marquee-note">{incidentMessage}</p>
            </div>

            <div className="mission-control-openclaw-scoreboard">
              <div className="mission-control-openclaw-score">
                <span>Bridge</span>
                <strong>{gateway?.healthy ? "Live" : gateway?.configured ? "Watch" : "Setup"}</strong>
                <p>{openclawEnvelope?.provenance.sourceLabel || "Mission Control OpenClaw bridge"}</p>
              </div>
              <div className="mission-control-openclaw-score">
                <span>Fleet</span>
                <strong>{workers.length}</strong>
                <p>{laneCounts.host} host · {laneCounts.worker} worker · {remoteWorkerCount} GitHub lanes</p>
              </div>
              <div className="mission-control-openclaw-score">
                <span>Models</span>
                <strong>{models.length}</strong>
                <p>{models.length ? "Local model inventory visible" : "No local inventory returned"}</p>
              </div>
              <div className="mission-control-openclaw-score">
                <span>Runs</span>
                <strong>{props.runs.length}</strong>
                <p>{props.runs.filter((run) => run.status === "running").length} running · {props.runs.filter((run) => run.status === "blocked").length} blocked</p>
              </div>
            </div>
          </div>

          <div className="mission-control-openclaw-tab-row">
            <DeckTabButton id="deck" title="Deck" helper="Bridge truth, sessions, and notes." activeTab={activeTab} onSelect={setActiveTab} />
            <DeckTabButton id="lanes" title="Lanes" helper="Council seats, workers, and remote capacity." activeTab={activeTab} onSelect={setActiveTab} />
            <DeckTabButton id="models" title="Models" helper="Local model and skill activity surfaces." activeTab={activeTab} onSelect={setActiveTab} />
            <DeckTabButton id="control" title="Control" helper="Operator actions, dispatch posture, and next moves." activeTab={activeTab} onSelect={setActiveTab} />
          </div>

          {activeTab === "deck" ? (
            <div className="mission-control-panel-grid mission-control-openclaw-panel-grid">
              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Bridge snapshot</strong>
                  <span className={`status-chip ${modeTone(openclawEnvelope?.provenance.fetchStatus || "unknown")}`}>
                    {openclawEnvelope?.provenance.fetchStatus || "unknown"}
                  </span>
                </div>
                <div className="mission-control-detail-grid">
                  <InfoRow label="Gateway" value={gateway?.label || "OpenClaw gateway"} />
                  <InfoRow label="Mode" value={gateway?.mode || "unknown"} />
                  <InfoRow label="Version" value={gateway?.version || "unknown"} />
                  <InfoRow label="Source" value={openclawEnvelope?.provenance.sourceLabel || "unknown"} />
                  <InfoRow label="Latency" value={gateway?.latencyMs ? `${gateway.latencyMs} ms` : "unknown"} />
                  <InfoRow label="Path" value={openclawEnvelope?.provenance.sourcePath || "not exposed"} />
                  <InfoRow label="Dashboard" value={gateway?.dashboardUrl ? "available" : "site-native only"} />
                  <InfoRow label="Last updated" value={formatOptionalDate(gateway?.lastUpdated || openclawEnvelope?.provenance.lastUpdated)} />
                </div>
                {gateway?.note || openclawEnvelope?.provenance.note ? (
                  <p className="section-body">
                    <strong>Bridge note:</strong> {gateway?.note || openclawEnvelope?.provenance.note}
                  </p>
                ) : null}
              </article>

              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Session wall</strong>
                  <span className={`status-chip ${sessionBoard.blocked > 0 ? "warn" : "secondary"}`}>
                    {sessionBoard.blocked > 0 ? "watch" : "steady"}
                  </span>
                </div>
                <div className="mission-control-openclaw-signal-grid">
                  <div className="mission-control-openclaw-signal">
                    <span>Active</span>
                    <strong>{sessionBoard.active}</strong>
                  </div>
                  <div className="mission-control-openclaw-signal">
                    <span>Queued</span>
                    <strong>{sessionBoard.queued}</strong>
                  </div>
                  <div className="mission-control-openclaw-signal">
                    <span>Blocked</span>
                    <strong>{sessionBoard.blocked}</strong>
                  </div>
                  <div className="mission-control-openclaw-signal">
                    <span>Done</span>
                    <strong>{sessionBoard.completed}</strong>
                  </div>
                </div>
                <p className="section-body">
                  Queue pressure reflects the live bridge payload. When the bridge goes fallback, this deck keeps the provenance visible instead of silently smoothing it over.
                </p>
              </article>

              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Operator hints</strong>
                  <span className={`status-chip ${recommendations.length ? "warn" : "secondary"}`}>
                    {recommendations.length ? `${recommendations.length} hints` : "ready"}
                  </span>
                </div>
                {recommendations.length ? (
                  <ul className="bullet-list">
                    {recommendations.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <div className="mission-control-empty">
                    The bridge, queues, and worker lanes are reporting cleanly from the current site-facing surfaces.
                  </div>
                )}
              </article>

              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Live notes</strong>
                  <span className="status-chip muted">{notes.length} notes</span>
                </div>
                {notes.length ? (
                  <div className="mission-control-activity-list">
                    {notes.map((note) => (
                      <div className="mission-control-list-row" key={note}>
                        <div>
                          <strong>Bridge note</strong>
                          <p>{note}</p>
                        </div>
                        <span className="status-chip muted">live</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mission-control-empty">No live notes were returned by the bridge.</div>
                )}
              </article>
            </div>
          ) : null}

          {activeTab === "lanes" ? (
            <div className="mission-control-panel-grid mission-control-openclaw-panel-grid">
              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Worker inventory</strong>
                  <span className={`status-chip ${workers.some((worker) => ["blocked", "offline", "degraded"].includes(worker.status)) ? "warn" : "secondary"}`}>
                    {workers.length} workers
                  </span>
                </div>
                {workers.length ? (
                  <div className="mission-control-activity-list">
                    {workers.map((worker) => (
                      <div className="mission-control-list-row" key={worker.id}>
                        <div>
                          <strong>{worker.label}</strong>
                          <p>{worker.assignment || worker.profile || worker.surface || "No assignment reported."}</p>
                          <p>{worker.updatedAt ? `updated ${formatOptionalDate(worker.updatedAt)}` : "heartbeat time unknown"}</p>
                        </div>
                        <span className={`status-chip ${workerTone(worker.status)}`}>{worker.status}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mission-control-empty">No worker inventory returned by the bridge.</div>
                )}
              </article>

              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Council lanes</strong>
                  <span className="status-chip muted">{councilAgents.length} seats</span>
                </div>
                <div className="mission-control-openclaw-signal-grid">
                  <div className="mission-control-openclaw-signal">
                    <span>Host</span>
                    <strong>{laneCounts.host}</strong>
                  </div>
                  <div className="mission-control-openclaw-signal">
                    <span>Worker</span>
                    <strong>{laneCounts.worker}</strong>
                  </div>
                  <div className="mission-control-openclaw-signal">
                    <span>GitHub</span>
                    <strong>{laneCounts.github + remoteWorkerCount}</strong>
                  </div>
                  <div className="mission-control-openclaw-signal">
                    <span>Spawnable</span>
                    <strong>{councilAgents.filter((agent) => agent.spawnable).length}</strong>
                  </div>
                </div>
                <div className="mission-control-activity-list">
                  {councilAgents.slice(0, 6).map((agent) => (
                    <div className="mission-control-list-row" key={agent.id}>
                      <div>
                        <strong>{agent.displayName}</strong>
                        <p>{agent.currentAssignment}</p>
                      </div>
                      <span className={`status-chip ${surfaceTone(agent.spawnSurface)}`}>{agent.spawnSurface}</span>
                    </div>
                  ))}
                </div>
              </article>

              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Remote power lanes</strong>
                  <span className={`status-chip ${remoteWorkerCount > 0 ? "secondary" : "muted"}`}>
                    {remoteWorkerCount > 0 ? "online" : "not reporting"}
                  </span>
                </div>
                {workerMetadata.length ? (
                  <div className="mission-control-activity-list">
                    {workerMetadata.map((worker) => (
                      <div className="mission-control-list-row" key={worker.id}>
                        <div>
                          <strong>{worker.label}</strong>
                          <p>{worker.note || worker.profile}</p>
                        </div>
                        <span className={`status-chip ${surfaceTone(worker.surface)}`}>{worker.surface}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mission-control-empty">No remote worker metadata returned by the council registry.</div>
                )}
                {spawnPolicy ? <p className="section-body"><strong>Heavy work:</strong> {spawnPolicy.heavyWorkPolicy}</p> : null}
              </article>

              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Queue pressure</strong>
                  <span className={`status-chip ${queueTotals.blocked > 0 ? "warn" : "secondary"}`}>
                    {queueTotals.blocked > 0 ? "blocked" : "clear"}
                  </span>
                </div>
                {queues.length ? (
                  <div className="mission-control-activity-list">
                    {queues.map((queue) => (
                      <div className="mission-control-list-row" key={queue.id}>
                        <div>
                          <strong>{queue.label}</strong>
                          <p>pending {queue.pending} · running {queue.running} · blocked {queue.blocked}</p>
                        </div>
                        <span className={`status-chip ${queue.blocked > 0 ? "warn" : queue.pending > 0 ? "muted" : "secondary"}`}>
                          {queue.blocked > 0 ? "blocked" : queue.pending > 0 ? "queued" : "clear"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mission-control-empty">No queue telemetry returned by the bridge.</div>
                )}
              </article>
            </div>
          ) : null}

          {activeTab === "models" ? (
            <div className="mission-control-panel-grid mission-control-openclaw-panel-grid">
              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Local model rack</strong>
                  <span className={`status-chip ${models.length ? "secondary" : "muted"}`}>
                    {models.length ? `${models.length} models` : "empty"}
                  </span>
                </div>
                {models.length ? (
                  <div className="mission-control-activity-list">
                    {models.map((model) => (
                      <div className="mission-control-list-row" key={model.name}>
                        <div>
                          <strong>{model.name}</strong>
                          <p>{formatFileSize(model.size)} · {formatOptionalDate(model.modifiedAt)}</p>
                        </div>
                        <span className={`status-chip ${modeTone(ollamaEnvelope?.provenance.mode || "unavailable")}`}>
                          {ollamaEnvelope?.provenance.mode || "unknown"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mission-control-empty">No local model inventory returned.</div>
                )}
                <p className="section-body">{ollamaEnvelope?.data?.note || "This rack mirrors the live local model inventory exposed to Mission Control."}</p>
              </article>

              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Skill activity</strong>
                  <span className={`status-chip ${skills.length ? "secondary" : "muted"}`}>
                    {skills.length ? `${skills.length} recent` : "quiet"}
                  </span>
                </div>
                {skills.length ? (
                  <div className="mission-control-activity-list">
                    {skills.map((skill) => (
                      <div className="mission-control-list-row" key={skill.id}>
                        <div>
                          <strong>{skill.title}</strong>
                          <p>{skill.summary}</p>
                          {skill.executedAt ? <p>{formatOptionalDate(skill.executedAt)}</p> : null}
                        </div>
                        <span className={`status-chip ${skill.status === "active" || skill.status === "recent" ? "secondary" : skill.status ? "warn" : "muted"}`}>
                          {skill.status || "logged"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mission-control-empty">No recent skill executions were returned.</div>
                )}
                <p className="section-body">{skillEnvelope?.data?.note || "This panel only reflects the skills feed that Mission Control can verify."}</p>
              </article>

              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Model posture</strong>
                  <span className="status-chip muted">{liveSurfaceCount}/4 live</span>
                </div>
                <div className="mission-control-detail-grid">
                  <InfoRow label="Bridge mode" value={openclawEnvelope?.provenance.mode || "unknown"} />
                  <InfoRow label="Council mode" value={councilEnvelope?.provenance.mode || "unknown"} />
                  <InfoRow label="Ollama mode" value={ollamaEnvelope?.provenance.mode || "unknown"} />
                  <InfoRow label="Skills mode" value={skillEnvelope?.provenance.mode || "unknown"} />
                </div>
                <p className="section-body">
                  Local models stay visible here so you can tell when the site is reading the real model rack versus a fallback envelope.
                </p>
              </article>

              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Bridge notes</strong>
                  <span className="status-chip muted">{notes.length} notes</span>
                </div>
                {notes.length ? (
                  <ul className="bullet-list">
                    {notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                ) : (
                  <div className="mission-control-empty">No bridge notes were returned with the current model and skill view.</div>
                )}
              </article>
            </div>
          ) : null}

          {activeTab === "control" ? (
            <div className="mission-control-panel-grid mission-control-openclaw-panel-grid">
              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Quick controls</strong>
                  <span className="status-chip muted">real actions only</span>
                </div>
                <div className="hero-actions">
                  <button className="button compact secondary" type="button" onClick={() => props.onRunDiagnostic("openclaw")}>
                    OpenClaw probe
                  </button>
                  <button className="button compact secondary" type="button" onClick={props.onRefresh}>
                    {props.refreshing ? "Refreshing..." : "Refresh site deck"}
                  </button>
                  {gateway?.dashboardUrl ? (
                    <a className="button compact ghost" href={gateway.dashboardUrl} target="_blank" rel="noreferrer">
                      External dashboard
                    </a>
                  ) : null}
                  {!gateway?.dashboardUrl && gateway?.url ? (
                    <a className="button compact ghost" href={gateway.url} target="_blank" rel="noreferrer">
                      Bridge JSON
                    </a>
                  ) : null}
                </div>
                <p className="section-body">
                  The site deck stays native. When you need raw control-ui behavior, the external dashboard button is still available as an escape hatch.
                </p>
              </article>

              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Dispatch posture</strong>
                  <span className={`status-chip ${selectedRun ? "secondary" : "muted"}`}>
                    {selectedRun ? selectedRun.status : "no run selected"}
                  </span>
                </div>
                {selectedRun ? (
                  <>
                    <div className="mission-control-detail-grid">
                      <InfoRow label="Run" value={selectedRun.title} />
                      <InfoRow label="Owner" value={selectedRun.owner} />
                      <InfoRow label="Profile" value={selectedRun.profile} />
                      <InfoRow label="Stage" value={selectedRun.stage} />
                    </div>
                    <p className="section-body"><strong>Evidence:</strong> {selectedRun.evidence}</p>
                  </>
                ) : (
                  <div className="mission-control-empty">Pick a run in the Work tab below to see its dispatch posture here.</div>
                )}
              </article>

              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>Power surfaces</strong>
                  <span className="status-chip muted">host + remote</span>
                </div>
                <div className="mission-control-detail-grid">
                  <InfoRow label="Primary host seats" value={spawnPolicy?.primaryHostSeats.join(", ") || "not reported"} />
                  <InfoRow label="Worker default" value={spawnPolicy?.workerDefaultSurface || "not reported"} />
                  <InfoRow label="Concurrency guardrail" value={spawnPolicy?.localConcurrencyGuardrail || "not reported"} />
                  <InfoRow label="Heavy work" value={spawnPolicy?.heavyWorkPolicy || "not reported"} />
                </div>
                <p className="section-body">
                  Heavy work should leave the host whenever the registry reports GitHub-backed or worker-backed lanes. This deck keeps that policy visible so the site can be the planning and dispatch surface without pretending the MacBook is infinite.
                </p>
              </article>

              <article className="mission-control-openclaw-card">
                <div className="mission-control-spotlight-top">
                  <strong>What this deck owns</strong>
                  <span className="status-chip muted">site-native</span>
                </div>
                <ul className="bullet-list">
                  <li>Live bridge health, worker telemetry, queues, notes, and provenance-backed truth.</li>
                  <li>Council lane posture, remote worker inventory, and heavy-work policy from the registry.</li>
                  <li>Local model rack and skill activity surfaces without forcing you into the raw dashboard UI.</li>
                  <li>Run creation and dispatch continue in the Mission Control work surface below.</li>
                </ul>
              </article>
            </div>
          ) : null}
        </article>
      </section>

      <BaseDashboard {...props} onRunDiagnostic={(id) => props.onRunDiagnostic(id as DiagnosticId)} />
    </>
  );
}
