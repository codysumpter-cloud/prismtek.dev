import { json } from "../lib/legacy-origin.js";

function buildProvenance({ source, sourceLabel, lastUpdated, fetchStatus, fallback, sourcePath, environment, mode, note }) {
  return { source, sourceLabel, lastUpdated, fetchStatus, fallback, sourcePath, environment, mode, ...(note ? { note } : {}) };
}

function pickString(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function pickNumber(...values) {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return 0;
}

function normalizeWorker(worker, index) {
  return {
    id: pickString(worker?.id, worker?.name, `openclaw-worker-${index + 1}`) || `openclaw-worker-${index + 1}`,
    label: pickString(worker?.label, worker?.name, worker?.id, `Worker ${index + 1}`) || `Worker ${index + 1}`,
    status: pickString(worker?.status, worker?.state, worker?.health, "unknown") || "unknown",
    surface: pickString(worker?.surface, worker?.runtime, worker?.host, worker?.target),
    profile: pickString(worker?.profile, worker?.role, worker?.class),
    assignment: pickString(worker?.assignment, worker?.task, worker?.job, worker?.currentAssignment),
    updatedAt: pickString(worker?.updatedAt, worker?.lastSeen, worker?.heartbeatAt)
  };
}

function normalizeQueue(queue, index) {
  return {
    id: pickString(queue?.id, queue?.name, `openclaw-queue-${index + 1}`) || `openclaw-queue-${index + 1}`,
    label: pickString(queue?.label, queue?.name, queue?.id, `Queue ${index + 1}`) || `Queue ${index + 1}`,
    pending: pickNumber(queue?.pending, queue?.queued, queue?.depth),
    running: pickNumber(queue?.running, queue?.active),
    blocked: pickNumber(queue?.blocked, queue?.stalled)
  };
}

function normalizeNotes(payload, fetchNote) {
  const notes = [];
  if (Array.isArray(payload?.notes)) {
    payload.notes.forEach((entry) => {
      if (typeof entry === "string" && entry.trim()) notes.push(entry.trim());
    });
  }
  [payload?.note, payload?.message, payload?.statusText, fetchNote].forEach((entry) => {
    if (typeof entry === "string" && entry.trim()) notes.push(entry.trim());
  });
  return Array.from(new Set(notes)).slice(0, 8);
}

function normalizeOpenClawPayload(payload, env, checkedAt, fetchNote = null) {
  const gatewayPayload = payload?.gateway && typeof payload.gateway === "object" ? payload.gateway : payload || {};
  const dashboardPayload = payload?.dashboard && typeof payload.dashboard === "object" ? payload.dashboard : {};
  const rawWorkers = Array.isArray(payload?.workers) ? payload.workers : Array.isArray(payload?.agents) ? payload.agents : Array.isArray(payload?.processes) ? payload.processes : [];
  const rawQueues = Array.isArray(payload?.queues) ? payload.queues : payload?.queue && typeof payload.queue === "object" ? [payload.queue] : [];
  const workers = rawWorkers.map(normalizeWorker);
  const queues = rawQueues.map(normalizeQueue);
  const sessionsPayload = payload?.sessions && typeof payload.sessions === "object" ? payload.sessions : {};
  const activeSessions = pickNumber(sessionsPayload.active, payload?.activeSessions, payload?.active, workers.filter((worker) => ["running", "active", "healthy"].includes(worker.status)).length);
  const queueDepth = pickNumber(sessionsPayload.queued, payload?.queueDepth, payload?.queued, queues.reduce((sum, queue) => sum + queue.pending, 0));
  const blockedSessions = pickNumber(sessionsPayload.blocked, payload?.blockedSessions, payload?.blocked);
  const completedSessions = pickNumber(sessionsPayload.completed, payload?.completedSessions, payload?.completed);
  const healthy = Boolean(gatewayPayload?.healthy ?? gatewayPayload?.ok ?? gatewayPayload?.running ?? gatewayPayload?.reachable ?? payload?.healthy ?? payload?.ok ?? payload?.running ?? payload?.reachable);
  const dashboardUrl = pickString(env?.OPENCLAW_DASHBOARD_URL, payload?.dashboardUrl, dashboardPayload?.url, gatewayPayload?.dashboardUrl, payload?.links?.dashboard);
  const gatewayUrl = pickString(payload?.gatewayUrl, gatewayPayload?.url, payload?.url, payload?.endpoint, env?.OPENCLAW_GATEWAY_URL, env?.OPENCLAW_STATUS_URL);
  const configured = Boolean(env?.OPENCLAW_STATUS_URL || env?.OPENCLAW_STATUS_JSON || gatewayUrl || dashboardUrl);

  return {
    gateway: { healthy, configured, label: pickString(gatewayPayload?.label, payload?.label, "OpenClaw gateway") || "OpenClaw gateway", url: gatewayUrl, dashboardUrl, mode: pickString(gatewayPayload?.mode, payload?.mode, healthy ? "connected" : configured ? "standby" : "unconfigured") || (healthy ? "connected" : configured ? "standby" : "unconfigured"), version: pickString(gatewayPayload?.version, payload?.version, payload?.build), latencyMs: pickNumber(gatewayPayload?.latencyMs, payload?.latencyMs), workerCount: pickNumber(payload?.workerCount, workers.length), activeSessions, queueDepth, lastUpdated: pickString(gatewayPayload?.lastUpdated, payload?.checkedAt, payload?.updatedAt, checkedAt), note: pickString(gatewayPayload?.note, payload?.note, fetchNote) },
    sessions: { active: activeSessions, queued: queueDepth, blocked: blockedSessions, completed: completedSessions },
    workers,
    queues,
    notes: normalizeNotes(payload, fetchNote)
  };
}

const UNCONFIGURED_FIXTURE = {
  gateway: { healthy: false, configured: false, label: "OpenClaw gateway", url: null, dashboardUrl: null, mode: "unconfigured", version: null, latencyMs: 0, workerCount: 0, activeSessions: 0, queueDepth: 0, lastUpdated: null, note: "Set OPENCLAW_STATUS_URL or OPENCLAW_STATUS_JSON to connect Mission Control to the MacBook agent." },
  sessions: { active: 0, queued: 0, blocked: 0, completed: 0 },
  workers: [],
  queues: [],
  notes: ["For a local MacBook agent, either run prismtek-site locally against a localhost OpenClaw status URL or expose a trusted tunnel URL to the deployed site."]
};

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const sourceUrl = context.env?.OPENCLAW_STATUS_URL || "";
  const sourceJson = context.env?.OPENCLAW_STATUS_JSON || "";

  if (sourceUrl) {
    try {
      const response = await fetch(sourceUrl, { headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      const data = normalizeOpenClawPayload(payload, context.env, checkedAt);
      return json({ ok: true, data, provenance: buildProvenance({ source: "url", sourceLabel: "Configured OpenClaw source", lastUpdated: checkedAt, fetchStatus: "success", fallback: false, sourcePath: sourceUrl, environment: "configured", mode: "live" }) }, 200);
    } catch (error) {
      const note = String(error instanceof Error ? error.message : error);
      const data = normalizeOpenClawPayload({}, context.env, checkedAt, note);
      return json({ ok: true, data, provenance: buildProvenance({ source: "fixture", sourceLabel: "OpenClaw fallback payload", lastUpdated: checkedAt, fetchStatus: "error", fallback: true, sourcePath: sourceUrl, environment: "deployed", mode: "fallback", note }) }, 200);
    }
  }

  if (sourceJson) {
    try {
      const payload = JSON.parse(sourceJson);
      const data = normalizeOpenClawPayload(payload, context.env, checkedAt);
      return json({ ok: true, data, provenance: buildProvenance({ source: "env-json", sourceLabel: "Environment OpenClaw payload", lastUpdated: checkedAt, fetchStatus: "success", fallback: false, sourcePath: "OPENCLAW_STATUS_JSON", environment: "configured", mode: "live" }) }, 200);
    } catch (error) {
      const note = String(error instanceof Error ? error.message : error);
      const data = normalizeOpenClawPayload({}, context.env, checkedAt, note);
      return json({ ok: true, data, provenance: buildProvenance({ source: "fixture", sourceLabel: "OpenClaw fallback payload", lastUpdated: checkedAt, fetchStatus: "error", fallback: true, sourcePath: "OPENCLAW_STATUS_JSON", environment: "deployed", mode: "fallback", note }) }, 200);
    }
  }

  return json({ ok: true, data: normalizeOpenClawPayload(UNCONFIGURED_FIXTURE, context.env, checkedAt), provenance: buildProvenance({ source: "fixture", sourceLabel: "OpenClaw integration placeholder", lastUpdated: checkedAt, fetchStatus: "success", fallback: true, sourcePath: null, environment: "deployed", mode: "mock", note: "Set OPENCLAW_STATUS_URL or OPENCLAW_STATUS_JSON. OPENCLAW_DASHBOARD_URL is optional for a direct dashboard link." }) }, 200);
}
