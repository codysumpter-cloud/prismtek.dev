import { json } from "../lib/legacy-origin.js";
import { resolveOpenClawBridgeUrl } from "../lib/openclaw-bridge.js";

const FIXTURE = {
  models: [
    {
      name: "llama3.2",
      size: 2013265920,
      modifiedAt: "2026-03-31T15:40:00Z"
    },
    {
      name: "phi3",
      size: 1468006400,
      modifiedAt: "2026-03-31T15:10:00Z"
    }
  ],
  note: "This endpoint reports available Ollama models. Token usage metrics are not provided by the Ollama tags API."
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

function normalizeModelPayload(payload) {
  const models = Array.isArray(payload?.models) ? payload.models : [];
  return {
    models: models.map((model) => ({
      name: model.name,
      size: model.size,
      modifiedAt: model.modified_at || model.modifiedAt || null
    })),
    note: "This endpoint reports available Ollama models. Token usage metrics are not provided by the Ollama tags API."
  };
}

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const ollamaHost = context.env?.OLLAMA_HOST || "";
  const apiUrl = ollamaHost
    ? `${ollamaHost.replace(/\/$/, "")}/api/tags`
    : resolveOpenClawBridgeUrl(context.env, "/ollama/api/tags") || "";
  const sourceLabel = ollamaHost ? "Configured Ollama host" : "OpenClaw Ollama bridge";
  const sourceEnvironment = ollamaHost ? "configured" : "derived";

  if (apiUrl) {
    try {
      const response = await fetch(apiUrl, {
        headers: { accept: "application/json" }
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const payload = await response.json();
      const data = normalizeModelPayload(payload);

      return json(
        {
          ok: true,
          data,
          provenance: buildProvenance({
            source: "ollama-api",
            sourceLabel,
            lastUpdated: checkedAt,
            fetchStatus: "success",
            fallback: false,
            sourcePath: apiUrl,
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
            sourceLabel: "Embedded Ollama fixture",
            lastUpdated: checkedAt,
            fetchStatus: "error",
            fallback: true,
            sourcePath: apiUrl,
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
        sourceLabel: "Embedded Ollama fixture",
        lastUpdated: checkedAt,
        fetchStatus: "success",
        fallback: true,
        sourcePath: null,
        environment: "deployed",
        mode: "mock",
        note: "Set OLLAMA_HOST for a live model source."
      })
    },
    200
  );
}
