import { json } from "../lib/legacy-origin.js";
import { resolveOpenClawBridgeUrl } from "../lib/openclaw-bridge.js";

const FIXTURE = {
  heartbeats: [
    { id: "bmo-tron", label: "BMO_TRON", status: "healthy", lastSeen: "2026-03-31T16:00:00Z" },
    { id: "cosmic-owl", label: "COSMIC_OWL", status: "warn", lastSeen: "2026-03-31T15:56:00Z" },
    { id: "finn", label: "FINN", status: "healthy", lastSeen: "2026-03-31T15:59:00Z" }
  ],
  count: 3
};

function buildProvenance({
  source,
  sourceLabel,
  lastUpdated,
  fetchStatus,
  fallback,
  sourcePath,
  environment,
  mode,
  note
}) {
  return {
    source,
    sourceLabel,
    lastUpdated,
    fetchStatus,
    fallback,
    sourcePath,
    environment,
    mode,
    ...(note ? { note } : {})
  };
}

function normalizeHeartbeatPayload(payload) {
  if (payload && typeof payload === "object" && Array.isArray(payload.data)) {
    const heartbeats = payload.data.map((entry, index) => ({
      id: String(entry?.id || entry?.agent || entry?.routine || `heartbeat-${index}`),
      label: String(entry?.label || entry?.agent || entry?.routine || `heartbeat-${index}`),
      status:
        entry?.status === "active" || entry?.status === "recent"
          ? "healthy"
          : entry?.status === "stale" || entry?.status === "inactive"
            ? "warn"
            : entry?.status === "offline"
              ? "offline"
              : String(entry?.status || "warn"),
      lastSeen: String(entry?.lastSeen || entry?.last_seen || payload.timestamp || new Date().toISOString())
    }));

    return {
      heartbeats,
      count: heartbeats.length
    };
  }

  if (Array.isArray(payload)) {
    return {
      heartbeats: payload,
      count: payload.length
    };
  }

  if (payload && typeof payload === "object" && Array.isArray(payload.heartbeats)) {
    return {
      heartbeats: payload.heartbeats,
      count: payload.heartbeats.length
    };
  }

  return FIXTURE;
}

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const sourceUrl = context.env?.BMO_HEARTBEATS_URL || resolveOpenClawBridgeUrl(context.env, "/heartbeats") || "";
  const sourceJson = context.env?.BMO_HEARTBEATS_JSON || "";
  const sourceLabel = context.env?.BMO_HEARTBEATS_URL ? "Configured heartbeat source" : "OpenClaw heartbeat bridge";
  const sourceEnvironment = context.env?.BMO_HEARTBEATS_URL ? "configured" : "derived";

  if (sourceUrl) {
    try {
      const response = await fetch(sourceUrl, {
        headers: { accept: "application/json" }
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const payload = await response.json();
      const data = normalizeHeartbeatPayload(payload);

      return json(
        {
          ok: true,
          data,
          provenance: buildProvenance({
            source: "url",
            sourceLabel,
            lastUpdated: checkedAt,
            fetchStatus: "success",
            fallback: false,
            sourcePath: sourceUrl,
            environment: sourceEnvironment,
            mode: "live"
          })
        },
        200
      );
    } catch (error) {
      return json(
        {
          ok: true,
          data: FIXTURE,
          provenance: buildProvenance({
            source: "fixture",
            sourceLabel: "Embedded heartbeat fixture",
            lastUpdated: checkedAt,
            fetchStatus: "error",
            fallback: true,
            sourcePath: sourceUrl,
            environment: "deployed",
            mode: "fallback",
            note: String(error instanceof Error ? error.message : error)
          })
        },
        200
      );
    }
  }

  if (sourceJson) {
    try {
      const payload = JSON.parse(sourceJson);
      const data = normalizeHeartbeatPayload(payload);

      return json(
        {
          ok: true,
          data,
          provenance: buildProvenance({
            source: "env-json",
            sourceLabel: "Environment heartbeat payload",
            lastUpdated: checkedAt,
            fetchStatus: "success",
            fallback: false,
            sourcePath: "BMO_HEARTBEATS_JSON",
            environment: "configured",
            mode: "live"
          })
        },
        200
      );
    } catch (error) {
      return json(
        {
          ok: true,
          data: FIXTURE,
          provenance: buildProvenance({
            source: "fixture",
            sourceLabel: "Embedded heartbeat fixture",
            lastUpdated: checkedAt,
            fetchStatus: "error",
            fallback: true,
            sourcePath: "BMO_HEARTBEATS_JSON",
            environment: "deployed",
            mode: "fallback",
            note: String(error instanceof Error ? error.message : error)
          })
        },
        200
      );
    }
  }

  return json(
    {
      ok: true,
      data: FIXTURE,
      provenance: buildProvenance({
        source: "fixture",
        sourceLabel: "Embedded heartbeat fixture",
        lastUpdated: checkedAt,
        fetchStatus: "success",
        fallback: true,
        sourcePath: null,
        environment: "deployed",
        mode: "mock",
        note: "Set BMO_HEARTBEATS_URL or BMO_HEARTBEATS_JSON for a live source."
      })
    },
    200
  );
}
