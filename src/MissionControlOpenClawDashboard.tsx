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
import { createUnavailableEnvelope, type ProvenanceEnvelope } from "./missionControlObservabilityV2";

export type DiagnosticId = BaseDiagnosticId | "openclaw";
export type { ControlEvent, ControlRun, ControlSchedule, NewTaskDraft };

type OpenClawWorker = { id: string; label: string; status: string; surface?: string | null; profile?: string | null; assignment?: string | null; updatedAt?: string | null };
type OpenClawQueue = { id: string; label: string; pending: number; running: number; blocked: number };
type OpenClawGateway = { healthy: boolean; configured: boolean; label: string; url?: string | null; dashboardUrl?: string | null; mode: string; version?: string | null; latencyMs?: number | null; workerCount: number; activeSessions: number; queueDepth: number; lastUpdated?: string | null; note?: string | null };
type OpenClawData = { gateway: OpenClawGateway; sessions: { active: number; queued: number; blocked: number; completed: number }; workers: OpenClawWorker[]; queues: OpenClawQueue[]; notes: string[] };

type Props = Omit<ComponentProps<typeof BaseDashboard>, "onRunDiagnostic"> & { onRunDiagnostic: (id: DiagnosticId) => void };

function modeTone(mode: string) {
  if (mode === "live" || mode === "connected") return "secondary";
  if (mode === "fallback" || mode === "degraded" || mode === "standby" || mode === "unavailable") return "warn";
  return "muted";
}
function formatOptionalDate(value?: string | null) { return value ? formatDate(value) : "unknown"; }
function fetchEnvelope<T>(url: string, label: string) { return fetchJson<ProvenanceEnvelope<T>>(url).catch((error) => createUnavailableEnvelope<T>(label, url, String(error instanceof Error ? error.message : error))); }
function InfoRow({ label, value }: { label: string; value: ReactNode }) { return <div className="mission-control-kv"><span>{label}</span><strong>{value}</strong></div>; }

export function MissionControlDashboard(props: Props) {
  const [openclawEnvelope, setOpenclawEnvelope] = useState<ProvenanceEnvelope<OpenClawData> | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadOpenClaw() {
      const envelope = await fetchEnvelope<OpenClawData>("/api/openclaw-status", "Mission Control OpenClaw bridge");
      if (!cancelled) setOpenclawEnvelope(envelope);
    }
    void loadOpenClaw();
    return () => { cancelled = true; };
  }, [props.lastRefreshAt]);

  const openclaw = openclawEnvelope?.data ?? null;
  const gateway = openclaw?.gateway ?? null;
  const workers = openclaw?.workers ?? [];
  const queues = openclaw?.queues ?? [];
  const notes = openclaw?.notes ?? [];
  const queueTotals = useMemo(() => queues.reduce((totals, queue) => ({ pending: totals.pending + queue.pending, running: totals.running + queue.running, blocked: totals.blocked + queue.blocked }), { pending: 0, running: 0, blocked: 0 }), [queues]);

  return (
    <>
      <BaseDashboard {...props} onRunDiagnostic={(id) => props.onRunDiagnostic(id as DiagnosticId)} />
      <section className="panel">
        <article className="game-platform-card">
          <div className="game-platform-card-top">
            <div>
              <h3>OpenClaw bridge</h3>
              <p className="section-body">Mission Control view of the MacBook agent gateway, queue pressure, worker inventory, and dashboard link.</p>
            </div>
            <div className="hero-actions">
              <button className="button compact secondary" type="button" onClick={() => props.onRunDiagnostic("openclaw")}>OpenClaw probe</button>
              {gateway?.dashboardUrl ? <a className="button compact ghost" href={gateway.dashboardUrl} target="_blank" rel="noreferrer">Open dashboard</a> : null}
            </div>
          </div>
          <div className="status-chip-row">
            <span className={`status-chip ${gateway?.healthy ? "secondary" : gateway?.configured ? "warn" : "muted"}`}>gateway {gateway?.healthy ? "healthy" : gateway?.configured ? "degraded" : "unconfigured"}</span>
            <span className={`status-chip ${modeTone(openclawEnvelope?.provenance.mode || gateway?.mode || "unavailable")}`}>{openclawEnvelope?.provenance.mode || gateway?.mode || "unavailable"}</span>
            <span className="status-chip muted">workers {gateway?.workerCount ?? workers.length}</span>
            <span className="status-chip muted">sessions {gateway?.activeSessions ?? openclaw?.sessions.active ?? 0}</span>
            <span className="status-chip muted">queue {gateway?.queueDepth ?? openclaw?.sessions.queued ?? queueTotals.pending}</span>
          </div>
          <div className="mission-control-detail-grid" style={{ marginTop: "1rem" }}>
            <InfoRow label="Gateway" value={gateway?.label || "OpenClaw gateway"} />
            <InfoRow label="Gateway URL" value={gateway?.url || "not exposed"} />
            <InfoRow label="Dashboard" value={gateway?.dashboardUrl || "not exposed"} />
            <InfoRow label="Mode" value={gateway?.mode || "unknown"} />
            <InfoRow label="Version" value={gateway?.version || "unknown"} />
            <InfoRow label="Latency" value={gateway?.latencyMs ? `${gateway.latencyMs} ms` : "unknown"} />
            <InfoRow label="Active sessions" value={openclaw?.sessions.active ?? 0} />
            <InfoRow label="Queued sessions" value={openclaw?.sessions.queued ?? queueTotals.pending} />
            <InfoRow label="Blocked sessions" value={openclaw?.sessions.blocked ?? queueTotals.blocked} />
            <InfoRow label="Completed sessions" value={openclaw?.sessions.completed ?? 0} />
            <InfoRow label="Workers" value={workers.length} />
            <InfoRow label="Last updated" value={formatOptionalDate(gateway?.lastUpdated || openclawEnvelope?.provenance.lastUpdated)} />
          </div>
          {gateway?.note || openclawEnvelope?.provenance.note ? <p className="section-body" style={{ marginTop: "1rem" }}><strong>Bridge note:</strong> {gateway?.note || openclawEnvelope?.provenance.note}</p> : null}
          <div className="mission-control-panel-grid" style={{ marginTop: "1rem" }}>
            <article className="mission-control-spotlight-card">
              <div className="mission-control-spotlight-top"><strong>Queues</strong><span className={`status-chip ${queueTotals.blocked > 0 ? "warn" : "secondary"}`}>{queues.length || 0} visible</span></div>
              {queues.length ? <div className="mission-control-activity-list">{queues.map((queue) => <div className="mission-control-list-row" key={queue.id}><div><strong>{queue.label}</strong><p>pending {queue.pending} · running {queue.running} · blocked {queue.blocked}</p></div><span className={`status-chip ${queue.blocked > 0 ? "warn" : queue.pending > 0 ? "muted" : "secondary"}`}>{queue.blocked > 0 ? "blocked" : queue.pending > 0 ? "queued" : "clear"}</span></div>)}</div> : <div className="mission-control-empty">No queue telemetry returned.</div>}
            </article>
            <article className="mission-control-spotlight-card">
              <div className="mission-control-spotlight-top"><strong>Workers</strong><span className={`status-chip ${workers.some((worker) => worker.status === "blocked" || worker.status === "offline") ? "warn" : "secondary"}`}>{workers.length || 0} visible</span></div>
              {workers.length ? <div className="mission-control-activity-list">{workers.map((worker) => <div className="mission-control-list-row" key={worker.id}><div><strong>{worker.label}</strong><p>{worker.assignment || worker.profile || worker.surface || "No assignment reported."}</p></div><span className={`status-chip ${worker.status === "healthy" || worker.status === "running" || worker.status === "active" ? "secondary" : worker.status === "blocked" || worker.status === "offline" ? "warn" : "muted"}`}>{worker.status}</span></div>)}</div> : <div className="mission-control-empty">No worker inventory returned.</div>}
            </article>
          </div>
          {notes.length ? <div style={{ marginTop: "1rem" }}><h4>OpenClaw notes</h4><ul className="bullet-list">{notes.map((note) => <li key={note}>{note}</li>)}</ul></div> : null}
        </article>
      </section>
    </>
  );
}
