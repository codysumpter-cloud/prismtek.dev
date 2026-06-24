export type BuilderParityDraft = {
  appName: string;
  audience: string;
  problem: string;
  routes: string;
  dataEntities: string;
  modules: string;
  notes: string;
  savedAt: string | null;
};

export type BuilderParityStatus = "fail" | "warning" | "pass";

export type BuilderParityResult = {
  totalScore: number;
  threshold: number;
  status: BuilderParityStatus;
  proofReady: boolean;
  releaseReady: boolean;
  checks: Array<{
    key: string;
    label: string;
    status: BuilderParityStatus;
    notes: string[];
  }>;
};

function splitLines(value: string): string[] {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function statusFromScore(score: number): BuilderParityStatus {
  if (score >= 85) return "pass";
  if (score >= 70) return "warning";
  return "fail";
}

export function evaluateBuilderParity(draft: BuilderParityDraft): BuilderParityResult {
  const routes = splitLines(draft.routes);
  const entities = splitLines(draft.dataEntities);
  const modules = splitLines(draft.modules);

  const checks: BuilderParityResult["checks"] = [
    {
      key: "app-name",
      label: "App identity",
      status: draft.appName.trim() ? "pass" : "fail",
      notes: draft.appName.trim() ? ["App name is present."] : ["Add an app name before handoff."]
    },
    {
      key: "problem",
      label: "Problem definition",
      status: draft.problem.trim().length >= 20 ? "pass" : draft.problem.trim() ? "warning" : "fail",
      notes:
        draft.problem.trim().length >= 20
          ? ["Problem statement is specific enough for review."]
          : ["Describe the product problem more explicitly."]
    },
    {
      key: "routes",
      label: "Route coverage",
      status: routes.length >= 3 ? "pass" : routes.length >= 1 ? "warning" : "fail",
      notes: [`Routes listed: ${routes.length}`]
    },
    {
      key: "entities",
      label: "Data model coverage",
      status: entities.length >= 2 ? "pass" : entities.length >= 1 ? "warning" : "fail",
      notes: [`Entities listed: ${entities.length}`]
    },
    {
      key: "modules",
      label: "Module coverage",
      status: modules.length >= 3 ? "pass" : modules.length >= 1 ? "warning" : "fail",
      notes: [`Modules listed: ${modules.length}`]
    },
    {
      key: "proof",
      label: "Proof readiness",
      status: draft.savedAt ? "pass" : "warning",
      notes:
        draft.savedAt
          ? ["Draft has a saved timestamp for handoff."]
          : ["Save the draft so parity review has a stable handoff point."]
    }
  ];

  const numericScore = Math.round(
    (checks.reduce((sum, item) => sum + (item.status === "pass" ? 1 : item.status === "warning" ? 0.5 : 0), 0) /
      checks.length) *
      100
  );

  return {
    totalScore: numericScore,
    threshold: 85,
    status: statusFromScore(numericScore),
    proofReady: Boolean(draft.savedAt),
    releaseReady: numericScore >= 85 && Boolean(draft.savedAt),
    checks
  };
}
