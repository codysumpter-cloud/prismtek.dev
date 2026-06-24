import type { ContinuitySnapshot, RuntimeStatus, SessionPayload } from "./liveShared";

export type CouncilAgentId =
  | "bmo"
  | "prismo"
  | "princess-bubblegum"
  | "finn"
  | "jake"
  | "marceline"
  | "peppermint-butler"
  | "simon"
  | "neptr"
  | "lady-rainicorn"
  | "lemongrab"
  | "flame-princess";

export type CouncilWorkerProfile =
  | "captain"
  | "router"
  | "verifier"
  | "builder"
  | "ops"
  | "comms"
  | "continuity"
  | "security"
  | "translator"
  | "audit"
  | "performance";

export type CouncilSpawnSurface = "host" | "worker" | "github";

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
  spawnable: boolean;
  spawnSurface: CouncilSpawnSurface;
  spawnProfile: string;
  hostImpact: string;
  throughputNote: string;
  spawnStrategy: string;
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

type CouncilTemplate = Omit<
  CouncilAgent,
  "status" | "currentAssignment" | "lastHeartbeatAt" | "evidenceBoundary"
>;

const COUNCIL_TEMPLATES: CouncilTemplate[] = [
  {
    id: "bmo",
    displayName: "BMO",
    job: "Runtime Captain",
    department: "Command",
    authority: "Owns the front-facing runtime loop, operator surface, and final synthesis handoff.",
    profile: "captain",
    focus: ["runtime loop", "front-facing control", "final synthesis", "operator confidence"],
    spawnable: true,
    spawnSurface: "host",
    spawnProfile: "captain-host",
    hostImpact: "Reserved host seat. Keep interactive and lightweight.",
    throughputNote: "Keep BMO on host for fast operator feedback and final answer assembly.",
    spawnStrategy: "Stay resident on host. Do not offload the captain loop to long-lived workers."
  },
  {
    id: "prismo",
    displayName: "Prismo",
    job: "Council Orchestrator",
    department: "Command",
    authority: "Routes work, resolves conflicts, and keeps the council aligned on priority and risk.",
    profile: "router",
    focus: ["delegation", "routing", "priority", "tie-breaks"],
    spawnable: true,
    spawnSurface: "host",
    spawnProfile: "orchestrator-host",
    hostImpact: "Reserved host seat. Keep orchestration local and bounded.",
    throughputNote: "Host orchestration is cheap and keeps routing latency low for the operator.",
    spawnStrategy: "Stay on host with BMO. Fan out bounded specialist work instead of expanding host load."
  },
  {
    id: "princess-bubblegum",
    displayName: "Princess Bubblegum",
    job: "Architecture and Runtime Lead",
    department: "Platform",
    authority: "Owns architecture, runtime behavior, release safety, and maintainability review.",
    profile: "builder",
    focus: ["architecture", "runtime health", "release safety", "maintainability"],
    spawnable: true,
    spawnSurface: "worker",
    spawnProfile: "primary-specialist",
    hostImpact: "Bounded worker only. Avoid long-lived local sessions.",
    throughputNote: "Best used as the primary specialist when architecture or runtime risk is highest.",
    spawnStrategy: "Spawn as a bounded worker for architecture passes. Prefer remote work for deeper audits."
  },
  {
    id: "finn",
    displayName: "Finn",
    job: "Implementation Lead",
    department: "Delivery",
    authority: "Turns approved work into shippable implementation tasks and drives delivery momentum.",
    profile: "builder",
    focus: ["implementation", "execution", "task completion", "delivery"],
    spawnable: true,
    spawnSurface: "worker",
    spawnProfile: "primary-specialist",
    hostImpact: "Bounded worker only. Fine for active implementation bursts.",
    throughputNote: "Primary build worker for the next concrete wedge. Keep runs short and outcome-focused.",
    spawnStrategy: "Spawn for implementation bursts, then tear down. Hand expensive autonomous work to GitHub when possible."
  },
  {
    id: "jake",
    displayName: "Jake",
    job: "Simplification and Recovery",
    department: "Operator UX",
    authority: "Finds the simpler path, removes brittle workflow steps, and stabilizes recovery loops.",
    profile: "ops",
    focus: ["simplification", "workflow cleanup", "recovery", "operator ergonomics"],
    spawnable: true,
    spawnSurface: "worker",
    spawnProfile: "secondary-specialist",
    hostImpact: "Low-impact bounded worker. Good secondary seat.",
    throughputNote: "Useful as the secondary specialist when the plan is correct but the path is overcomplicated.",
    spawnStrategy: "Spawn on demand as a recovery helper. Avoid keeping Jake live when no unblock is needed."
  },
  {
    id: "marceline",
    displayName: "Marceline",
    job: "Docs, Voice, and Presentation",
    department: "Comms",
    authority: "Improves naming, clarity, docs, operator copy, and final presentation quality.",
    profile: "comms",
    focus: ["docs", "naming", "presentation", "handoff clarity"],
    spawnable: true,
    spawnSurface: "worker",
    spawnProfile: "secondary-specialist",
    hostImpact: "Low-impact bounded worker or GitHub-doc pass.",
    throughputNote: "Great late in the loop for polish after structure and evidence are already sound.",
    spawnStrategy: "Prefer bounded worker passes. Use GitHub for async docs-only follow-through."
  },
  {
    id: "peppermint-butler",
    displayName: "Peppermint Butler",
    job: "Security and Risk Review",
    department: "Security",
    authority: "Reviews secrets, auth, privacy boundaries, and risky operator actions before execution.",
    profile: "security",
    focus: ["security", "privacy", "secrets", "risky actions"],
    spawnable: true,
    spawnSurface: "worker",
    spawnProfile: "secondary-specialist",
    hostImpact: "Short, bounded review worker only.",
    throughputNote: "Run late and bounded so security review does not block normal exploration loops.",
    spawnStrategy: "Spawn only when a change crosses auth, secrets, or privilege boundaries."
  },
  {
    id: "simon",
    displayName: "Simon",
    job: "Context and Continuity",
    department: "Operations",
    authority: "Reconstructs missing context, prior decisions, and continuity across repo and runtime surfaces.",
    profile: "continuity",
    focus: ["context recovery", "continuity", "state reconstruction", "missing decisions"],
    spawnable: true,
    spawnSurface: "worker",
    spawnProfile: "secondary-specialist",
    hostImpact: "Bounded worker. Avoid idle residency.",
    throughputNote: "Best when continuity is degraded or when a recovery pass needs prior state restored quickly.",
    spawnStrategy: "Spawn when continuity surfaces warn or when the operator needs prior decisions recovered."
  },
  {
    id: "neptr",
    displayName: "NEPTR",
    job: "Verifier and Evidence Gate",
    department: "Verification",
    authority: "Verifies output before completion and records the evidence boundary for finished work.",
    profile: "verifier",
    focus: ["verification", "evidence capture", "final checks", "completion gate"],
    spawnable: true,
    spawnSurface: "worker",
    spawnProfile: "verifier-late",
    hostImpact: "Very low impact if kept short and late.",
    throughputNote: "Run bounded and near the end so verification improves trust without dragging the whole loop.",
    spawnStrategy: "Spawn late, verify against actual evidence, then shut down. Never run as a long-lived heavy worker."
  },
  {
    id: "lady-rainicorn",
    displayName: "Lady Rainicorn",
    job: "Cross-Platform Translation",
    department: "Interfaces",
    authority: "Bridges runtimes, environments, and interface boundaries when work crosses systems.",
    profile: "translator",
    focus: ["cross-platform alignment", "environment translation", "interface bridges", "handoff fit"],
    spawnable: true,
    spawnSurface: "worker",
    spawnProfile: "secondary-specialist",
    hostImpact: "Low-impact worker. Prefer remote execution for broad environment sweeps.",
    throughputNote: "Useful when the same change has to land cleanly across site, runtime, and deployment surfaces.",
    spawnStrategy: "Spawn for bounded compatibility passes. Prefer GitHub or remote automation for multi-surface sweeps."
  },
  {
    id: "lemongrab",
    displayName: "Lemongrab",
    job: "Compliance and Contradiction Audit",
    department: "Governance",
    authority: "Checks constraints, contradictions, and contract drift before work is declared complete.",
    profile: "audit",
    focus: ["constraint checking", "contradiction detection", "task contract", "policy drift"],
    spawnable: true,
    spawnSurface: "worker",
    spawnProfile: "secondary-specialist",
    hostImpact: "Low-impact, bounded audit worker.",
    throughputNote: "Best for acceptance checks and PR contract review after the implementation shape is mostly settled.",
    spawnStrategy: "Spawn late for contradiction and contract passes. Keep audits narrow and time-boxed."
  },
  {
    id: "flame-princess",
    displayName: "Flame Princess",
    job: "Performance and Stress Analysis",
    department: "Performance",
    authority: "Assesses throughput, load, instability, and hot-path risk without overheating the host.",
    profile: "performance",
    focus: ["throughput", "load", "instability", "hot paths"],
    spawnable: true,
    spawnSurface: "worker",
    spawnProfile: "secondary-specialist",
    hostImpact: "Use bounded workers and remote surfaces for anything heavy.",
    throughputNote: "Treat as a stress-analysis burst, not a resident seat, especially on the 2018 MacBook Pro.",
    spawnStrategy: "Prefer remote or GitHub-backed analysis for expensive profiling. Keep local stress checks minimal."
  }
];

function hasOpenRunFor(agent: CouncilTemplate, runs: RunSnapshot[]) {
  return runs.find(
    (run) =>
      run.owner === agent.displayName &&
      (run.status === "running" || run.status === "queued" || run.status === "blocked")
  ) ?? null;
}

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
  const hasBlockedRuns = runs.some((run) => run.status === "blocked");
  const activeRuns = runs.filter((run) => run.status === "running").length;
  const approvalPressure = hasBlockedRuns || !continuityHealthy || !runtimeHealthy;

  return COUNCIL_TEMPLATES.map((template) => {
    const currentRun = hasOpenRunFor(template, runs);

    let status: CouncilAgent["status"] = currentRun ? "active" : "ready";
    let evidenceBoundary = "Visible Mission Control state, run records, and operator-approved runtime surfaces only.";

    if (template.id === "bmo" && !runtimeHealthy) {
      status = "attention";
      evidenceBoundary = "Runtime proof is degraded, so final synthesis must stay bounded to visible evidence.";
    }

    if (template.id === "prismo" && (!runtimeHealthy || hasBlockedRuns)) {
      status = currentRun ? "active" : "attention";
      evidenceBoundary = "Routing can continue, but orchestration claims must respect degraded runtime or blocked runs.";
    }

    if (template.id === "princess-bubblegum" && !runtimeHealthy) {
      status = "attention";
      evidenceBoundary = "Architecture and runtime claims must stay bounded while public runtime proof is degraded.";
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

    if (template.id === "neptr" && !currentRun) {
      status = runs.some((run) => run.status === "done") ? "ready" : "idle";
      evidenceBoundary = "Verifier evidence exists only where a run log or completion note records it.";
    }

    if (template.id === "jake" && !currentRun) {
      status = hasBlockedRuns ? "ready" : "idle";
    }

    if (template.id === "finn" && !currentRun) {
      status = runs.some(
        (run) => run.profile === "builder" && run.status !== "done" && run.status !== "canceled"
      )
        ? "ready"
        : "idle";
    }

    if (template.id === "lady-rainicorn" && !currentRun) {
      status = approvalPressure ? "ready" : "idle";
    }

    if (template.id === "lemongrab" && !currentRun) {
      status = approvalPressure ? "ready" : "idle";
    }

    if (template.id === "flame-princess" && !currentRun) {
      status = activeRuns > 1 ? "ready" : "idle";
    }

    const currentAssignment =
      currentRun?.title ??
      `No active assignment. Primary watch: ${template.focus[0]}.`;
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
  const localPrimarySpecialists = runs.filter(
    (run) =>
      run.status === "running" &&
      (run.owner === "Princess Bubblegum" || run.owner === "Finn")
  ).length;
  const localSecondarySpecialists = runs.filter(
    (run) =>
      run.status === "running" &&
      [
        "Jake",
        "Marceline",
        "Simon",
        "Peppermint Butler",
        "NEPTR",
        "Lady Rainicorn",
        "Lemongrab",
        "Flame Princess"
      ].includes(run.owner)
  ).length;
  const localSpawnGuardrailOk = localPrimarySpecialists <= 1 && localSecondarySpecialists <= 1;
  const stressWatch = runs.filter((run) => run.status === "running").length > 2;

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
    },
    {
      id: "approval-local-spawn-guardrail",
      title: "Local spawn guardrail",
      state: localSpawnGuardrailOk ? "approved" : "required",
      owner: "Lemongrab",
      detail: localSpawnGuardrailOk
        ? "Local specialist count stays within one primary and one secondary worker."
        : "Local specialist concurrency exceeded the MacBook guardrail. Shed or remote the extra work."
    },
    {
      id: "approval-stress-posture",
      title: "Stress posture",
      state: stressWatch ? "watch" : "approved",
      owner: "Flame Princess",
      detail: stressWatch
        ? "Several runs are active at once. Prefer remote or GitHub surfaces for any additional expensive work."
        : "Current run pressure is low enough to keep the host cool and responsive."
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
