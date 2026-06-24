import type { ContinuitySnapshot, RuntimeStatus, SessionPayload } from "./liveShared";

export type CouncilAgentId =
  | "prismo"
  | "princess-bubblegum"
  | "finn"
  | "jake"
  | "marceline"
  | "peppermint-butler"
  | "simon"
  | "neptr";

export type CouncilWorkerProfile = "router" | "builder" | "mail" | "ops";

type RunSnapshot = {
  id: string;
  title: string;
  owner: string;
  profile: string;
  status: "queued" | "running" | "blocked" | "done" | "canceled";
  updatedAt: string;
};

export type CouncilAgent = {
  id: CouncilAgentId;
  displayName: string;
  job: string;
  department: string;
  authority: string;
  profile: CouncilWorkerProfile;
  status: "ready" | "active" | "attention" | "idle";
  currentAssignment: string;
  lastHeartbeatAt: string;
  evidenceBoundary: string;
  focus: string[];
};

export type CouncilApproval = {
  id: string;
  title: string;
  state: "required" | "approved" | "watch";
  owner: string;
  detail: string;
};

export type CouncilBudget = {
  id: string;
  label: string;
  spent: number;
  budget: number;
  status: "healthy" | "warning" | "blocked";
};

type CouncilTemplate = Omit<CouncilAgent, "status" | "currentAssignment" | "lastHeartbeatAt" | "evidenceBoundary">;

const COUNCIL_TEMPLATES: CouncilTemplate[] = [
  {
    id: "prismo",
    displayName: "Prismo",
    job: "Council Orchestrator",
    department: "Command",
    authority: "Routes work, resolves conflicts, and keeps the council aligned.",
    profile: "router",
    focus: ["delegation", "routing", "priority", "budget posture"]
  },
  {
    id: "princess-bubblegum",
    displayName: "Princess Bubblegum",
    job: "Architecture and Runtime Lead",
    department: "Platform",
    authority: "Owns architecture, runtime behavior, and release-readiness review.",
    profile: "builder",
    focus: ["architecture", "runtime health", "release safety", "maintainability"]
  },
  {
    id: "finn",
    displayName: "Finn",
    job: "Implementation Lead",
    department: "Delivery",
    authority: "Turns approved work into shippable implementation tasks.",
    profile: "builder",
    focus: ["implementation", "execution", "task completion", "delivery"]
  },
  {
    id: "jake",
    displayName: "Jake",
    job: "Simplification and Recovery",
    department: "Operator UX",
    authority: "Finds the simpler path and removes brittle workflow steps.",
    profile: "ops",
    focus: ["simplification", "workflow cleanup", "operator ergonomics"]
  },
  {
    id: "marceline",
    displayName: "Marceline",
    job: "Docs and Presentation",
    department: "Comms",
    authority: "Improves naming, operator copy, docs, and surfaced outputs.",
    profile: "mail",
    focus: ["docs", "naming", "presentation", "handoff clarity"]
  },
  {
    id: "peppermint-butler",
    displayName: "Peppermint Butler",
    job: "Security and Privacy Review",
    department: "Security",
    authority: "Reviews secrets, access boundaries, and risky operator actions.",
    profile: "ops",
    focus: ["security", "privacy", "secrets", "risky actions"]
  },
  {
    id: "simon",
    displayName: "Simon",
    job: "Context and Continuity",
    department: "Operations",
    authority: "Reconstructs missing context and keeps continuity surfaces aligned.",
    profile: "ops",
    focus: ["context recovery", "continuity", "state reconstruction"]
  },
  {
    id: "neptr",
    displayName: "NEPTR",
    job: "Verifier and Evidence",
    department: "Verification",
    authority: "Checks outputs before completion and records evidence.",
    profile: "ops",
    focus: ["verification", "evidence capture", "final checks"]
  }
];

export function getCouncilTemplate(agentId: CouncilAgentId): CouncilTemplate {
  return COUNCIL_TEMPLATES.find((agent) => agent.id === agentId) ?? COUNCIL_TEMPLATES[0];
}

export function buildCouncilAgents(
  runtimeStatus: RuntimeStatus | null,
  session: SessionPayload | null,
  continuitySnapshots: ContinuitySnapshot[],
  runs: RunSnapshot[]
): CouncilAgent[] {
  const now = new Date().toISOString();
  const continuityHealthy = !continuitySnapshots.some((entry) => entry.status === "error");
  const runtimeHealthy = runtimeStatus?.healthy === true;
  const mailReady = runtimeStatus?.mail?.relayReady === true;
  const sessionReady = session?.loggedIn === true;

  return COUNCIL_TEMPLATES.map((template) => {
    const currentRun =
      runs.find(
        (run) =>
          run.owner === template.displayName &&
          (run.status === "running" || run.status === "queued" || run.status === "blocked")
      ) ?? null;

    let status: CouncilAgent["status"] = currentRun ? "active" : "ready";
    let evidenceBoundary = "Live site state and local Mission Control run records are visible.";

    if (template.id === "princess-bubblegum" && !runtimeHealthy) {
      status = "attention";
      evidenceBoundary = "Runtime proof is degraded, so architecture and release claims must stay bounded.";
    }

    if (template.id === "simon" && !continuityHealthy) {
      status = "attention";
      evidenceBoundary = "Continuity surfaces are warning or error, so context reconstruction is partial.";
    }

    if (template.id === "marceline" && !mailReady) {
      status = "attention";
      evidenceBoundary = "Outbound comms relay is not ready, so polished send claims must stay draft-only.";
    }

    if (template.id === "peppermint-butler" && !sessionReady) {
      status = "attention";
      evidenceBoundary = "No confirmed admin session is present, so privileged actions should be treated as blocked.";
    }

    if (template.id === "neptr" && runs.some((run) => run.status === "done")) {
      status = currentRun ? "active" : "ready";
      evidenceBoundary = "Verifier evidence exists only where the run log or completion note records it.";
    }

    if (template.id === "jake" && !currentRun && runtimeHealthy) {
      status = "idle";
    }

    if (template.id === "finn" && !currentRun) {
      status = runs.some((run) => run.profile === "builder" && run.status !== "done" && run.status !== "canceled")
        ? "ready"
        : "idle";
    }

    if (template.id === "prismo" && !currentRun) {
      status = runtimeHealthy ? "ready" : "attention";
    }

    const currentAssignment = currentRun?.title ?? `No active assignment. Primary watch: ${template.focus[0]}.`;
    const lastHeartbeatAt = currentRun?.updatedAt ?? now;

    return {
      ...template,
      status,
      currentAssignment,
      lastHeartbeatAt,
      evidenceBoundary
    };
  });
}

export function buildCouncilApprovals(
  runtimeStatus: RuntimeStatus | null,
  continuitySnapshots: ContinuitySnapshot[],
  runs: RunSnapshot[]
): CouncilApproval[] {
  const continuityHealthy = !continuitySnapshots.some((entry) => entry.status === "error");
  const runtimeHealthy = runtimeStatus?.healthy === true;
  const mailReady = runtimeStatus?.mail?.relayReady === true;
  const builderReady = runtimeStatus?.builder?.healthy === true;
  const hasBlockedRuns = runs.some((run) => run.status === "blocked");

  return [
    {
      id: "approval-runtime-claim",
      title: "Full runtime claim",
      state: runtimeHealthy ? "approved" : "required",
      owner: "Princess Bubblegum",
      detail: runtimeHealthy
        ? "Runtime surfaces are healthy enough for operator confidence."
        : "Keep claims bounded until degraded runtime surfaces are repaired."
    },
    {
      id: "approval-external-comms",
      title: "External communications",
      state: mailReady ? "approved" : "required",
      owner: "Marceline",
      detail: mailReady
        ? "Relay is configured, so outbound comms can move with operator review."
        : "AgentMail relay still needs proof before any live send language."
    },
    {
      id: "approval-builder-release",
      title: "Builder release posture",
      state: builderReady ? "approved" : "watch",
      owner: "Finn",
      detail: builderReady
        ? "Builder surface is reachable and can support release prep."
        : "Builder proof is missing or degraded, so keep release posture under watch."
    },
    {
      id: "approval-blocked-runs",
      title: "Blocked run intervention",
      state: hasBlockedRuns ? "required" : "approved",
      owner: "Prismo",
      detail: hasBlockedRuns
        ? "At least one run is blocked and needs operator or council intervention."
        : "No blocked runs are currently waiting on operator action."
    },
    {
      id: "approval-continuity-merge",
      title: "Continuity merge confidence",
      state: continuityHealthy ? "approved" : "required",
      owner: "Simon",
      detail: continuityHealthy
        ? "Continuity surfaces are aligned enough for merge confidence."
        : "Continuity warnings remain, so context-sensitive work should stay bounded."
    }
  ];
}

export function buildCouncilBudgets(runs: RunSnapshot[]): CouncilBudget[] {
  const activeRuns = runs.filter((run) => run.status === "running").length;
  const blockedRuns = runs.filter((run) => run.status === "blocked").length;
  const completedRuns = runs.filter((run) => run.status === "done").length;

  const budgets: Omit<CouncilBudget, "status">[] = [
    {
      id: "budget-runtime-ops",
      label: "Runtime ops",
      spent: 22 + activeRuns * 9,
      budget: 80
    },
    {
      id: "budget-verification",
      label: "Verification",
      spent: 12 + completedRuns * 7,
      budget: 48
    },
    {
      id: "budget-recovery",
      label: "Recovery and unblock",
      spent: blockedRuns * 18,
      budget: 36
    }
  ];

  return budgets.map((budget) => {
    const ratio = budget.budget === 0 ? 0 : budget.spent / budget.budget;
    let status: CouncilBudget["status"] = "healthy";
    if (ratio >= 1) {
      status = "blocked";
    } else if (ratio >= 0.75) {
      status = "warning";
    }

    return {
      ...budget,
      status
    };
  });
}
