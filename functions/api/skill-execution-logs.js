import { json } from "../lib/legacy-origin.js";

const FIXTURE = {
  skills: [
    {
      id: "mission-control-audit",
      title: "Mission Control Audit",
      summary: "Audits control-plane surfaces and provenance."
    },
    {
      id: "repo-health-check",
      title: "Repo Health Check",
      summary: "Checks validation, branch state, and deployment readiness."
    },
    {
      id: "agentmail-review",
      title: "AgentMail Review",
      summary: "Reviews mail relay readiness and external comms posture."
    }
  ],
  count: 3,
  mode: "catalog",
  note: "This endpoint currently exposes a skill catalog, not true execution logs."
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

function normalizeSkillPayload(payload) {
  if (Array.isArray(payload)) {
    return {
      skills: payload,
      count: payload.length,
      mode: "catalog",
      note: "This endpoint currently exposes a skill catalog, not true execution logs."
    };
  }

  if (payload && typeof payload === "object" && Array.isArray(payload.skills)) {
    return {
      skills: payload.skills,
      count: payload.skills.length,
      mode: "catalog",
      note:
        payload.note ||
        "This endpoint currently exposes a skill catalog, not true execution logs."
    };
  }

  return FIXTURE;
}

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const sourceUrl = context.env?.BMO_SKILL_CATALOG_URL || "";
  const sourceJson = context.env?.BMO_SKILL_CATALOG_JSON || "";

  if (sourceUrl) {
    try {
      const response = await fetch(sourceUrl, {
        headers: { accept: "application/json" }
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const payload = await response.json();
      const data = normalizeSkillPayload(payload);

      return json(
        {
          ok: true,
          data,
          provenance: buildProvenance({
            source: "url",
            sourceLabel: "Configured skill catalog source",
            lastUpdated: checkedAt,
            fetchStatus: "success",
            fallback: false,
            sourcePath: sourceUrl,
            environment: "configured",
            mode: "partial",
            note: "Skill execution logs are not implemented yet; this is a catalog surface."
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
            sourceLabel: "Embedded skill catalog fixture",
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
      const data = normalizeSkillPayload(payload);

      return json(
        {
          ok: true,
          data,
          provenance: buildProvenance({
            source: "env-json",
            sourceLabel: "Environment skill catalog payload",
            lastUpdated: checkedAt,
            fetchStatus: "success",
            fallback: false,
            sourcePath: "BMO_SKILL_CATALOG_JSON",
            environment: "configured",
            mode: "partial",
            note: "Skill execution logs are not implemented yet; this is a catalog surface."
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
            sourceLabel: "Embedded skill catalog fixture",
            lastUpdated: checkedAt,
            fetchStatus: "error",
            fallback: true,
            sourcePath: "BMO_SKILL_CATALOG_JSON",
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
        sourceLabel: "Embedded skill catalog fixture",
        lastUpdated: checkedAt,
        fetchStatus: "success",
        fallback: true,
        sourcePath: null,
        environment: "deployed",
        mode: "mock",
        note: "Set BMO_SKILL_CATALOG_URL or BMO_SKILL_CATALOG_JSON for a configured source."
      })
    },
    200
  );
}
