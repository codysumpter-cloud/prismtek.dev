import { json } from "../lib/legacy-origin.js";

const STATE_COOKIE = "prismtek_mission_control_v1";
const MAX_COOKIE_AGE = 60 * 60 * 24 * 14;
const DEFAULT_STATE = { version: 1, extraRuns: [], runOverrides: {}, scheduleOverrides: {} };

const AGENT_INDEX = {
  bmo: { displayName: "BMO", profile: "captain" },
  prismo: { displayName: "Prismo", profile: "router" },
  neptr: { displayName: "NEPTR", profile: "verifier" },
  "princess-bubblegum": { displayName: "Princess Bubblegum", profile: "builder" },
  finn: { displayName: "Finn", profile: "builder" },
  jake: { displayName: "Jake", profile: "ops" },
  marceline: { displayName: "Marceline", profile: "comms" },
  simon: { displayName: "Simon", profile: "continuity" },
  "peppermint-butler": { displayName: "Peppermint Butler", profile: "security" },
  "lady-rainicorn": { displayName: "Lady Rainicorn", profile: "translator" },
  lemongrab: { displayName: "Lemongrab", profile: "audit" },
  "flame-princess": { displayName: "Flame Princess", profile: "performance" }
};

function parseCookies(header) {
  return String(header || "")
    .split(";")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .reduce((cookies, entry) => {
      const separator = entry.indexOf("=");
      if (separator === -1) return cookies;
      cookies[entry.slice(0, separator).trim()] = entry.slice(separator + 1).trim();
      return cookies;
    }, {});
}

function readStateCookie(request) {
  const cookies = parseCookies(request.headers.get("cookie"));
  const raw = cookies[STATE_COOKIE];
  if (!raw) return { ...DEFAULT_STATE };
  try {
    const parsed = JSON.parse(decodeURIComponent(raw));
    return { ...DEFAULT_STATE, ...(parsed && typeof parsed === "object" ? parsed : {}) };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function serializeStateCookie(state) {
  return `${STATE_COOKIE}=${encodeURIComponent(JSON.stringify(state))}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${MAX_COOKIE_AGE}`;
}

async function fetchInternalJson(request, path) {
  const response = await fetch(new Request(new URL(path, request.url).toString(), {
    method: "GET",
    headers: { accept: "application/json", cookie: request.headers.get("cookie") || "" }
  }));
  const text = await response.text();
  const payload = text.trim() ? JSON.parse(text) : null;
  if (!response.ok) throw new Error(payload?.error || `Request failed with HTTP ${response.status}`);
  return payload;
}

async function requireAdmin(request) {
  const accountPayload = await fetchInternalJson(request, "/wp-json/prismtek/v1/account/me");
  if (!accountPayload?.account?.isAdmin) throw new Error("Mission Control is restricted to admin operators.");
  return accountPayload;
}

function buildSchedules(runtimeStatus) {
  return [
    { id: "runtime-sweep", name: "Runtime sweep", cadence: "Manual + browser auto refresh", enabled: true, nextRunLabel: "On refresh" },
    { id: "continuity-review", name: "Continuity review", cadence: "Operator review", enabled: true, nextRunLabel: "When snapshots change" },
    { id: "mail-readiness", name: "Mail readiness", cadence: runtimeStatus?.mail?.configured ? "Operator trigger" : "Paused until configured", enabled: Boolean(runtimeStatus?.mail?.configured), nextRunLabel: runtimeStatus?.mail?.configured ? "Run when preparing outbound comms" : "Waiting for relay setup" }
  ];
}

function buildSeedRuns(runtimeStatus, continuitySnapshots, session) {
  const now = new Date().toISOString();
  return [
    { id: "run-runtime-sweep", title: "Runtime readiness sweep", owner: "Princess Bubblegum", profile: "builder", status: runtimeStatus?.healthy ? "running" : "blocked", stage: runtimeStatus?.healthy ? "Monitoring public surfaces" : "Waiting for degraded surface repair", access: runtimeStatus?.healthy ? "full-analysis" : "partial-access", evidence: runtimeStatus?.healthy ? "Runtime status endpoint is healthy." : "Runtime status reports a degraded primary surface.", createdAt: now, updatedAt: now, log: [{ id: "evt-runtime-seed", at: now, actor: "Princess Bubblegum", tone: runtimeStatus?.healthy ? "secondary" : "warn", title: runtimeStatus?.healthy ? "Runtime healthy" : "Runtime degraded", detail: "Runtime proof loaded into Mission Control." }] },
    { id: "run-continuity-sync", title: "Continuity sync review", owner: "Simon", profile: "continuity", status: continuitySnapshots.some((entry) => entry.status === "error") ? "blocked" : "queued", stage: `${continuitySnapshots.length} surfaces visible`, access: continuitySnapshots.length ? "full-analysis" : "metadata-only", evidence: continuitySnapshots.length ? continuitySnapshots.map((entry) => `${entry.label}:${entry.status}`).join(" • ") : "No continuity snapshots returned yet.", createdAt: now, updatedAt: now, log: [{ id: "evt-continuity-seed", at: now, actor: "Simon", tone: continuitySnapshots.some((entry) => entry.status === "error") ? "warn" : "secondary", title: "Continuity surfaces loaded", detail: "Continuity snapshots are available for review." }] },
    { id: "run-session-gate", title: "Operator session gate", owner: "Peppermint Butler", profile: "security", status: session?.loggedIn ? "done" : "queued", stage: session?.loggedIn ? "Operator present" : "Waiting for operator", access: session?.loggedIn ? "full-analysis" : "metadata-only", evidence: session?.loggedIn ? `Signed in as ${session.playerName}.` : "No signed-in operator session detected.", createdAt: now, updatedAt: now, log: [{ id: "evt-session-seed", at: now, actor: "Peppermint Butler", tone: session?.loggedIn ? "secondary" : "muted", title: session?.loggedIn ? "Operator session active" : "Guest session active", detail: "Mission Control checked the admin session boundary." }] },
    { id: "run-verifier-pass", title: "Verifier completion sweep", owner: "NEPTR", profile: "verifier", status: "queued", stage: "Waiting for runs that need final evidence", access: "metadata-only", evidence: "Verifier will mark completion only when run evidence exists.", createdAt: now, updatedAt: now, log: [{ id: "evt-verifier-seed", at: now, actor: "NEPTR", tone: "muted", title: "Verifier standing by", detail: "NEPTR is ready to verify outputs before completion claims land." }] }
  ];
}

function appendEvent(run, event) { return { ...run, updatedAt: event.at, log: [event, ...(Array.isArray(run.log) ? run.log : [])].slice(0, 20) }; }
function mergeSchedules(defaultSchedules, persistedState) { return defaultSchedules.map((schedule) => persistedState.scheduleOverrides?.[schedule.id] ? { ...schedule, ...persistedState.scheduleOverrides[schedule.id] } : schedule); }
function mergeRuns(seedRuns, persistedState) { return [...(Array.isArray(persistedState.extraRuns) ? persistedState.extraRuns : []), ...seedRuns.map((run) => persistedState.runOverrides?.[run.id] ? { ...run, ...persistedState.runOverrides[run.id] } : run)]; }
function clampState(state) { return { version: 1, extraRuns: (Array.isArray(state.extraRuns) ? state.extraRuns : []).slice(0, 16).map((run) => ({ ...run, log: Array.isArray(run.log) ? run.log.slice(0, 20) : [] })), runOverrides: Object.fromEntries(Object.entries(state.runOverrides || {}).slice(0, 12).map(([key, value]) => [key, { ...value, log: Array.isArray(value?.log) ? value.log.slice(0, 20) : [] }])), scheduleOverrides: state.scheduleOverrides || {} }; }

function createTaskRun(input) {
  const now = new Date().toISOString();
  const assignee = AGENT_INDEX[input.agentId] || AGENT_INDEX.finn;
  return { id: `run-${now}`, title: String(input.title).trim(), owner: assignee.displayName, profile: assignee.profile, status: "queued", stage: `Queued for ${assignee.displayName}`, access: "metadata-only", evidence: String(input.notes || "").trim() || `Task created for ${assignee.displayName}.`, createdAt: now, updatedAt: now, log: [{ id: `evt-create-${now}`, at: now, actor: "operator", tone: "secondary", title: "Task created", detail: String(input.notes || "").trim() || `${assignee.displayName} accepted a new Mission Control task.` }] };
}

function applyRunAction(run, action) {
  const now = new Date().toISOString();
  if (action === "start") return appendEvent({ ...run, status: "running", stage: `Running with ${run.owner}`, access: "partial-access" }, { id: `evt-start-${now}`, at: now, actor: "Prismo", tone: "secondary", title: "Run started", detail: `${run.owner} was routed into active execution.` });
  if (action === "retry") return appendEvent({ ...run, status: "queued", stage: `Queued for retry by ${run.owner}`, access: "partial-access" }, { id: `evt-retry-${now}`, at: now, actor: "Jake", tone: "secondary", title: "Retry queued", detail: `The council requested another pass for ${run.owner}.` });
  if (action === "complete") return appendEvent({ ...run, status: "done", stage: "Marked complete", access: "full-analysis", evidence: run.evidence || "Operator completion recorded in Mission Control." }, { id: `evt-complete-${now}`, at: now, actor: "NEPTR", tone: "secondary", title: "Run marked complete", detail: "Verifier-ready completion was recorded after reviewing the latest evidence." });
  if (action === "block") return appendEvent({ ...run, status: "blocked", stage: "Blocked pending council intervention" }, { id: `evt-block-${now}`, at: now, actor: "Peppermint Butler", tone: "warn", title: "Run blocked", detail: "The run was blocked until the dependency, approval, or security issue is resolved." });
  return appendEvent({ ...run, status: "canceled", stage: "Canceled by operator", access: "metadata-only" }, { id: `evt-cancel-${now}`, at: now, actor: "operator", tone: "muted", title: "Run canceled", detail: "Operator canceled the selected run." });
}

function applyDiagnosticEvent(run, input) {
  const now = new Date().toISOString();
  return appendEvent(run, { id: `evt-diagnostic-${input.diagnosticId}-${now}`, at: now, actor: input.diagnosticId, tone: input.success ? "secondary" : "warn", title: input.success ? `Diagnostic ${input.diagnosticId} returned` : `Diagnostic ${input.diagnosticId} failed`, detail: String(input.detail || "Mission Control recorded a diagnostic event.") });
}

function applyScheduleAction(schedule, action) { return action === "toggle" ? { ...schedule, enabled: !schedule.enabled } : { ...schedule, nextRunLabel: `Last run ${new Date().toISOString()}` }; }

async function buildControlPlaneSnapshot(request, persistedState) {
  const [runtimeStatus, sessionPayload, continuityPayload] = await Promise.all([
    fetchInternalJson(request, "/api/runtime-status"),
    fetchInternalJson(request, "/wp-json/prismtek/v1/session"),
    fetchInternalJson(request, "/wp-json/prismtek/v1/continuity")
  ]);
  const continuitySnapshots = Array.isArray(continuityPayload?.snapshots) ? continuityPayload.snapshots : [];
  return { runtimeStatus, session: sessionPayload, continuitySnapshots, runs: mergeRuns(buildSeedRuns(runtimeStatus, continuitySnapshots, sessionPayload), persistedState), schedules: mergeSchedules(buildSchedules(runtimeStatus), persistedState), generatedAt: new Date().toISOString(), persistence: "server-backed cookie state" };
}

function findRunLocation(persistedState, runs, runId) {
  const extraRunIndex = (persistedState.extraRuns || []).findIndex((run) => run.id === runId);
  if (extraRunIndex !== -1) return { type: "extra", index: extraRunIndex };
  const currentRun = runs.find((run) => run.id === runId);
  return currentRun ? { type: "override", run: currentRun } : null;
}

async function mutateState(request, persistedState, input) {
  const snapshot = await buildControlPlaneSnapshot(request, persistedState);
  const nextState = { ...persistedState, extraRuns: [...(persistedState.extraRuns || [])], runOverrides: { ...(persistedState.runOverrides || {}) }, scheduleOverrides: { ...(persistedState.scheduleOverrides || {}) } };
  let focusRunId = null;
  if (input.type === "createTask") {
    const title = String(input.title || "").trim();
    if (!title) throw new Error("Task title is required.");
    const newRun = createTaskRun(input);
    nextState.extraRuns = [newRun, ...nextState.extraRuns].slice(0, 16);
    focusRunId = newRun.id;
  } else if (input.type === "runAction") {
    const location = findRunLocation(nextState, snapshot.runs, input.runId);
    if (!location) throw new Error("Selected run was not found.");
    if (location.type === "extra") { nextState.extraRuns[location.index] = applyRunAction(nextState.extraRuns[location.index], input.action); focusRunId = nextState.extraRuns[location.index].id; }
    else { nextState.runOverrides[input.runId] = applyRunAction(location.run, input.action); focusRunId = input.runId; }
  } else if (input.type === "scheduleAction") {
    const schedule = snapshot.schedules.find((entry) => entry.id === input.scheduleId);
    if (!schedule) throw new Error("Selected schedule was not found.");
    nextState.scheduleOverrides[input.scheduleId] = applyScheduleAction(schedule, input.action);
  } else if (input.type === "diagnosticEvent") {
    const location = findRunLocation(nextState, snapshot.runs, input.runId);
    if (!location) throw new Error("Selected run was not found.");
    if (location.type === "extra") { nextState.extraRuns[location.index] = applyDiagnosticEvent(nextState.extraRuns[location.index], input); focusRunId = nextState.extraRuns[location.index].id; }
    else { nextState.runOverrides[input.runId] = applyDiagnosticEvent(location.run, input); focusRunId = input.runId; }
  } else {
    throw new Error("Unknown Mission Control action.");
  }
  const clamped = clampState(nextState);
  return { state: clamped, payload: { ...(await buildControlPlaneSnapshot(request, clamped)), focusRunId } };
}

export async function onRequestGet(context) {
  try {
    await requireAdmin(context.request);
    return json({ ok: true, data: await buildControlPlaneSnapshot(context.request, clampState(readStateCookie(context.request))) }, 200);
  } catch (error) {
    return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 403);
  }
}

export async function onRequestPost(context) {
  try {
    await requireAdmin(context.request);
    const result = await mutateState(context.request, clampState(readStateCookie(context.request)), await context.request.json());
    return json({ ok: true, data: result.payload }, 200, { "set-cookie": serializeStateCookie(result.state) });
  } catch (error) {
    return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400);
  }
}
