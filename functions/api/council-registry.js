import { json } from "../lib/legacy-origin.js";

const FIXTURE = {
  council: [
    {
      id: "bmo-tron",
      name: "BMO_TRON",
      role: "Orchestrator",
      status: "active",
      lastUpdated: "2026-03-31T16:00:00Z"
    },
    {
      id: "cosmic-owl",
      name: "COSMIC_OWL",
      role: "Research and context",
      status: "ready",
      lastUpdated: "2026-03-31T15:57:00Z"
    },
    {
      id: "finn",
      name: "FINN",
      role: "Implementation",
      status: "active",
      lastUpdated: "2026-03-31T15:59:00Z"
    }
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

function normalizeCouncilPayload(payload) {
  if (Array.isArray(payload)) {
    return {
      council: payload,
      count: payload.length
    };
  }

  if (payload && typeof payload === "object" && Array.isArray(payload.council)) {
    return {
      council: payload.council,
      count: payload.council.length
    };
  }

  return FIXTURE;
}

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const sourceUrl = context.env?.BMO_COUNCIL_URL || "";
  const sourceJson = context.env?.BMO_COUNCIL_JSON || "";

  if (sourceUrl) {
    try {
      const response = await fetch(sourceUrl, {
        headers: { accept: "application/json" }
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const payload = await response.json();
      const data = normalizeCouncilPayload(payload);

      return json(
        {
          ok: true,
          data,
          provenance: buildProvenance({
            source: "url",
            sourceLabel: "Configured council source",
            lastUpdated: checkedAt,
            fetchStatus: "success",
            fallback: false,
            sourcePath: sourceUrl,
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
            sourceLabel: "Embedded council fixture",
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
      const data = normalizeCouncilPayload(payload);

      return json(
        {
          ok: true,
          data,
          provenance: buildProvenance({
            source: "env-json",
            sourceLabel: "Environment council payload",
            lastUpdated: checkedAt,
            fetchStatus: "success",
            fallback: false,
            sourcePath: "BMO_COUNCIL_JSON",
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
            sourceLabel: "Embedded council fixture",
            lastUpdated: checkedAt,
            fetchStatus: "error",
            fallback: true,
            sourcePath: "BMO_COUNCIL_JSON",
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
        sourceLabel: "Embedded council fixture",
        lastUpdated: checkedAt,
        fetchStatus: "success",
        fallback: true,
        sourcePath: null,
        environment: "deployed",
        mode: "mock",
        note: "Set BMO_COUNCIL_URL or BMO_COUNCIL_JSON for a live source."
      })
    },
    200
  );
}
