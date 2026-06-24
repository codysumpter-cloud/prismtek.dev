import { json } from "../lib/legacy-origin.js";
import { resolveOpenClawBridgeUrl } from "../lib/openclaw-bridge.js";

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

function normalizeExecutionEntry(entry, index, timestamp) {
  const idSource = entry?.id || `${entry?.skill || entry?.component || "skill"}-${entry?.log_file || index}`;
  const title =
    entry?.title ||
    (typeof entry?.skill === "string" && entry.skill.trim()
      ? entry.skill
          .trim()
          .split(/[-_]/)
          .filter(Boolean)
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(" ")
      : String(entry?.component || "Skill activity"));
  const executedAt = entry?.executedAt || entry?.last_executed || timestamp || null;
  const summaryParts = [
    typeof entry?.summary === "string" ? entry.summary : "",
    typeof entry?.component === "string" && entry.component ? `component ${entry.component}` : "",
    typeof entry?.status === "string" && entry.status ? `status ${entry.status}` : "",
    typeof entry?.log_file === "string" && entry.log_file ? `log ${entry.log_file}` : "",
    executedAt ? `seen ${executedAt}` : ""
  ].filter(Boolean);

  return {
    id: String(idSource),
    title: String(title),
    summary: summaryParts.join(" · ") || "Recent skill execution activity.",
    status: typeof entry?.status === "string" ? entry.status : null,
    executedAt
  };
}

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
  if (payload && typeof payload === "object" && Array.isArray(payload.data)) {
    const skills = payload.data
      .filter((entry) => entry?.skill !== "summary")
      .map((entry, index) => normalizeExecutionEntry(entry, index, payload.timestamp));

    return {
      skills,
      count: skills.length,
      mode: "execution-log",
      note: "Recent skill execution activity from the OpenClaw bridge."
    };
  }

  if (Array.isArray(payload)) {
    return {
      skills: payload.map((entry, index) => normalizeExecutionEntry(entry, index, null)),
      count: payload.length,
      mode: "execution-log",
      note: "Recent skill execution activity from the OpenClaw bridge."
    };
  }

  if (payload && typeof payload === "object" && Array.isArray(payload.skills)) {
    return {
      skills: payload.skills.map((entry, index) => normalizeExecutionEntry(entry, index, payload.timestamp)),
      count: payload.skills.length,
      mode: payload.mode || "execution-log",
      note: payload.note || "Recent skill execution activity from the OpenClaw bridge."
    };
  }

  return FIXTURE;
}

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const sourceUrl = context.env?.BMO_SKILL_CATALOG_URL || resolveOpenClawBridgeUrl(context.env, "/skills") || "";
  const sourceJson = context.env?.BMO_SKILL_CATALOG_JSON || "";
  const sourceLabel = context.env?.BMO_SKILL_CATALOG_URL ? "Configured skill execution source" : "OpenClaw skill execution bridge";
  const sourceEnvironment = context.env?.BMO_SKILL_CATALOG_URL ? "configured" : "derived";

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
            sourceLabel,
            lastUpdated: checkedAt,
            fetchStatus: "success",
            fallback: false,
            sourcePath: sourceUrl,
            environment: sourceEnvironment,
            mode: "live",
            note: data.note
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
            sourceLabel: "Environment skill execution payload",
            lastUpdated: checkedAt,
            fetchStatus: "success",
            fallback: false,
            sourcePath: "BMO_SKILL_CATALOG_JSON",
            environment: "configured",
            mode: "live",
            note: data.note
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
