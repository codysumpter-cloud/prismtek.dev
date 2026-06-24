import { json } from "../lib/legacy-origin.js";
import { resolveOpenClawBridgeUrl } from "../lib/openclaw-bridge.js";

const FIXTURE = {
  council: [
    {
      id: "bmo",
      name: "BMO",
      role: "Runtime Captain",
      job: "Runtime Captain",
      department: "Command",
      authority: "Owns the front-facing runtime loop and final synthesis surface.",
      profile: "captain",
      status: "active",
      currentAssignment: "Hold the operator surface and assemble final outputs from verified council work.",
      focus: ["runtime loop", "operator surface", "final synthesis"],
      spawnable: true,
      spawnSurface: "host",
      spawnProfile: "captain-host",
      hostImpact: "Reserved host seat. Keep interactive and lightweight.",
      throughputNote: "Stay on host for low-latency operator feedback.",
      spawnStrategy: "Do not offload the captain loop into long-lived workers.",
      evidenceBoundary: "Only visible Mission Control state and verified run evidence may shape final synthesis.",
      lastHeartbeatAt: "2026-03-31T23:40:00Z",
      lastSeen: "2026-03-31T23:40:00Z",
      lastUpdated: "2026-03-31T23:40:00Z"
    },
    {
      id: "prismo",
      name: "Prismo",
      role: "Council Orchestrator",
      job: "Council Orchestrator",
      department: "Command",
      authority: "Routes work, resolves conflicts, and keeps council priority aligned.",
      profile: "router",
      status: "active",
      currentAssignment: "Coordinate routing, unblock approvals, and keep the queue inside the local spawn guardrail.",
      focus: ["delegation", "routing", "priority", "tie-breaks"],
      spawnable: true,
      spawnSurface: "host",
      spawnProfile: "orchestrator-host",
      hostImpact: "Reserved host seat. Keep orchestration local and bounded.",
      throughputNote: "Local orchestration keeps handoff latency low.",
      spawnStrategy: "Fan out bounded specialists instead of expanding host load.",
      evidenceBoundary: "Routing can continue during degradation, but claims stay bounded to visible runtime proof.",
      lastHeartbeatAt: "2026-03-31T23:40:00Z",
      lastSeen: "2026-03-31T23:40:00Z",
      lastUpdated: "2026-03-31T23:40:00Z"
    },
    {
      id: "neptr",
      name: "NEPTR",
      role: "Verifier and Evidence Gate",
      job: "Verifier and Evidence Gate",
      department: "Verification",
      authority: "Verifies output before completion claims and records the evidence boundary.",
      profile: "verifier",
      status: "ready",
      currentAssignment: "Stand by for late verification passes on runs that present evidence.",
      focus: ["verification", "evidence capture", "final checks"],
      spawnable: true,
      spawnSurface: "worker",
      spawnProfile: "verifier-late",
      hostImpact: "Very low impact if kept short and late.",
      throughputNote: "Verification should improve trust without dragging the main loop.",
      spawnStrategy: "Run bounded and late, then shut down.",
      evidenceBoundary: "Only recorded run evidence and visible logs can justify completion.",
      lastHeartbeatAt: "2026-03-31T23:38:00Z",
      lastSeen: "2026-03-31T23:38:00Z",
      lastUpdated: "2026-03-31T23:38:00Z"
    },
    {
      id: "princess-bubblegum",
      name: "Princess Bubblegum",
      role: "Architecture and Runtime Lead",
      job: "Architecture and Runtime Lead",
      department: "Platform",
      authority: "Owns architecture, runtime behavior, and release safety review.",
      profile: "builder",
      status: "ready",
      currentAssignment: "Review architecture, runtime design, and repo boundaries before risky changes land.",
      focus: ["architecture", "runtime health", "release safety", "repo boundaries"],
      spawnable: true,
      spawnSurface: "worker",
      spawnProfile: "primary-specialist",
      hostImpact: "Bounded worker only. Avoid long-lived local sessions.",
      throughputNote: "Use as the primary specialist when runtime or architecture risk is highest.",
      spawnStrategy: "Spawn for bounded architecture passes. Prefer remote work for deep audits.",
      evidenceBoundary: "Architecture claims stay bounded to current repo and runtime evidence.",
      lastHeartbeatAt: "2026-03-31T23:37:00Z",
      lastSeen: "2026-03-31T23:37:00Z",
      lastUpdated: "2026-03-31T23:37:00Z"
    },
    {
      id: "finn",
      name: "Finn",
      role: "Implementation Lead",
      job: "Implementation Lead",
      department: "Delivery",
      authority: "Turns approved work into shipped implementation tasks.",
      profile: "builder",
      status: "ready",
      currentAssignment: "Take the next approved wedge through implementation and ship-ready cleanup.",
      focus: ["implementation", "execution", "delivery"],
      spawnable: true,
      spawnSurface: "worker",
      spawnProfile: "primary-specialist",
      hostImpact: "Bounded worker only. Fine for active implementation bursts.",
      throughputNote: "Primary build worker for the next concrete wedge.",
      spawnStrategy: "Spawn for implementation bursts, then tear down.",
      evidenceBoundary: "Implementation claims require concrete repo diffs or validated runtime output.",
      lastHeartbeatAt: "2026-03-31T23:36:00Z",
      lastSeen: "2026-03-31T23:36:00Z",
      lastUpdated: "2026-03-31T23:36:00Z"
    },
    {
      id: "jake",
      name: "Jake",
      role: "Simplification and Recovery",
      job: "Simplification and Recovery",
      department: "Operator UX",
      authority: "Finds the simpler path and removes brittle workflow steps.",
      profile: "ops",
      status: "ready",
      currentAssignment: "Reduce friction and cut unnecessary steps from the active operator loop.",
      focus: ["simplification", "recovery", "workflow cleanup"],
      spawnable: true,
      spawnSurface: "worker",
      spawnProfile: "secondary-specialist",
      hostImpact: "Low-impact bounded worker. Good secondary seat.",
      throughputNote: "Best when the plan is correct but the route is overcomplicated.",
      spawnStrategy: "Spawn on demand as a recovery helper.",
      evidenceBoundary: "Simplification claims should map back to visible workflow reductions.",
      lastHeartbeatAt: "2026-03-31T23:35:00Z",
      lastSeen: "2026-03-31T23:35:00Z",
      lastUpdated: "2026-03-31T23:35:00Z"
    },
    {
      id: "marceline",
      name: "Marceline",
      role: "Docs, Voice, and Presentation",
      job: "Docs, Voice, and Presentation",
      department: "Comms",
      authority: "Improves naming, docs, clarity, polish, and output presentation.",
      profile: "comms",
      status: "ready",
      currentAssignment: "Polish naming, docs voice, and operator-facing presentation after structure is sound.",
      focus: ["naming", "docs voice", "presentation", "polish"],
      spawnable: true,
      spawnSurface: "worker",
      spawnProfile: "secondary-specialist",
      hostImpact: "Low-impact bounded worker or GitHub docs pass.",
      throughputNote: "Strong late-loop specialist after structure and evidence are already solid.",
      spawnStrategy: "Prefer bounded worker passes and GitHub for docs-only follow-through.",
      evidenceBoundary: "Presentation claims must stay attached to the actual underlying evidence.",
      lastHeartbeatAt: "2026-03-31T23:34:00Z",
      lastSeen: "2026-03-31T23:34:00Z",
      lastUpdated: "2026-03-31T23:34:00Z"
    },
    {
      id: "simon",
      name: "Simon",
      role: "Context and Continuity",
      job: "Context and Continuity",
      department: "Operations",
      authority: "Reconstructs missing context and prior-work continuity.",
      profile: "continuity",
      status: "ready",
      currentAssignment: "Recover prior decisions and continuity when a task surface is incomplete.",
      focus: ["context recovery", "prior-work reconstruction", "continuity"],
      spawnable: true,
      spawnSurface: "worker",
      spawnProfile: "secondary-specialist",
      hostImpact: "Bounded worker. Avoid idle residency.",
      throughputNote: "Most useful when continuity is degraded or the operator needs earlier context fast.",
      spawnStrategy: "Spawn when continuity surfaces warn or when prior work needs reconstruction.",
      evidenceBoundary: "Recovered context is partial unless backed by visible source records.",
      lastHeartbeatAt: "2026-03-31T23:33:00Z",
      lastSeen: "2026-03-31T23:33:00Z",
      lastUpdated: "2026-03-31T23:33:00Z"
    },
    {
      id: "peppermint-butler",
      name: "Peppermint Butler",
      role: "Security and Risk Review",
      job: "Security and Risk Review",
      department: "Security",
      authority: "Reviews auth, tokens, privacy boundaries, and risky operations.",
      profile: "security",
      status: "ready",
      currentAssignment: "Hold the risk gate for secrets, auth, and privileged actions.",
      focus: ["security", "auth", "tokens", "risky operations"],
      spawnable: true,
      spawnSurface: "worker",
      spawnProfile: "secondary-specialist",
      hostImpact: "Short, bounded review worker only.",
      throughputNote: "Run late and bounded so risk review does not clog exploration.",
      spawnStrategy: "Spawn only when a task crosses privilege or secret boundaries.",
      evidenceBoundary: "Security claims must stay tied to visible auth or secret-handling evidence.",
      lastHeartbeatAt: "2026-03-31T23:32:00Z",
      lastSeen: "2026-03-31T23:32:00Z",
      lastUpdated: "2026-03-31T23:32:00Z"
    },
    {
      id: "lady-rainicorn",
      name: "Lady Rainicorn",
      role: "Cross-Platform Translation",
      job: "Cross-Platform Translation",
      department: "Interfaces",
      authority: "Bridges runtimes, environments, and interface boundaries.",
      profile: "translator",
      status: "ready",
      currentAssignment: "Translate assumptions cleanly across local host, worker, deployment, and interface surfaces.",
      focus: ["cross-platform", "environment translation", "interface bridges"],
      spawnable: true,
      spawnSurface: "worker",
      spawnProfile: "secondary-specialist",
      hostImpact: "Low-impact worker. Prefer remote execution for broad sweeps.",
      throughputNote: "Helpful when a change has to fit multiple environments cleanly.",
      spawnStrategy: "Spawn for bounded compatibility passes.",
      evidenceBoundary: "Translation claims must stay tied to the specific environments actually checked.",
      lastHeartbeatAt: "2026-03-31T23:31:00Z",
      lastSeen: "2026-03-31T23:31:00Z",
      lastUpdated: "2026-03-31T23:31:00Z"
    },
    {
      id: "lemongrab",
      name: "Lemongrab",
      role: "Compliance and Contradiction Audit",
      job: "Compliance and Contradiction Audit",
      department: "Governance",
      authority: "Checks contradictions, constraints, and task-contract drift.",
      profile: "audit",
      status: "ready",
      currentAssignment: "Audit contradiction risk and final contract compliance before completion claims.",
      focus: ["compliance", "contradiction detection", "task contract"],
      spawnable: true,
      spawnSurface: "worker",
      spawnProfile: "secondary-specialist",
      hostImpact: "Low-impact, bounded audit worker.",
      throughputNote: "Best for acceptance checks after implementation shape is mostly settled.",
      spawnStrategy: "Spawn late for contradiction and contract passes.",
      evidenceBoundary: "Audit claims must map directly to the written contract and visible behavior.",
      lastHeartbeatAt: "2026-03-31T23:30:00Z",
      lastSeen: "2026-03-31T23:30:00Z",
      lastUpdated: "2026-03-31T23:30:00Z"
    },
    {
      id: "flame-princess",
      name: "Flame Princess",
      role: "Performance and Stress Analysis",
      job: "Performance and Stress Analysis",
      department: "Performance",
      authority: "Assesses throughput, load, instability, and hot-path risk.",
      profile: "performance",
      status: "ready",
      currentAssignment: "Keep expensive work away from the host and flag instability or hot-path pressure.",
      focus: ["performance", "stress", "instability", "hot paths"],
      spawnable: true,
      spawnSurface: "worker",
      spawnProfile: "secondary-specialist",
      hostImpact: "Use bounded workers and remote surfaces for anything heavy.",
      throughputNote: "Treat as a burst specialist, not a resident seat, on the 2018 MacBook Pro.",
      spawnStrategy: "Prefer remote or GitHub-backed analysis for expensive profiling.",
      evidenceBoundary: "Performance claims must stay attached to the surfaces and load actually inspected.",
      lastHeartbeatAt: "2026-03-31T23:29:00Z",
      lastSeen: "2026-03-31T23:29:00Z",
      lastUpdated: "2026-03-31T23:29:00Z"
    }
  ],
  workers: [
    {
      id: "cosmic-owl",
      label: "Cosmic Owl",
      surface: "github",
      profile: "github-worker",
      status: "active",
      note: "Remote GitHub caretaker for autonomous jobs that should not sit on the local host."
    },
    {
      id: "moe",
      label: "Moe",
      surface: "github",
      profile: "github-worker",
      status: "active",
      note: "Remote repair worker for jobs that are clearer and safer off the MacBook host."
    }
  ],
  spawnPolicy: {
    primaryHostSeats: ["BMO", "Prismo"],
    workerDefaultSurface: "worker",
    localConcurrencyGuardrail: "At most 1 primary specialist plus 1 secondary specialist active locally at once.",
    verifierPolicy: "Run NEPTR bounded and late before completion claims.",
    heavyWorkPolicy: "No long-lived heavy local workers. Prefer worker, remote, or GitHub surfaces for expensive work.",
    preferredExpensiveSurfaces: ["worker", "github"],
    note: "This policy is optimized for throughput without overloading a 2018 MacBook Pro host."
  },
  count: 12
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
      workers: Array.isArray(payload.workers) ? payload.workers : undefined,
      spawnPolicy: payload.spawnPolicy && typeof payload.spawnPolicy === "object" ? payload.spawnPolicy : undefined,
      count: typeof payload.count === "number" ? payload.count : payload.council.length
    };
  }

  return FIXTURE;
}

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const sourceUrl = context.env?.BMO_COUNCIL_URL || resolveOpenClawBridgeUrl(context.env, "/council") || "";
  const sourceJson = context.env?.BMO_COUNCIL_JSON || "";
  const sourceLabel = context.env?.BMO_COUNCIL_URL ? "Configured council source" : "OpenClaw council bridge";
  const sourceEnvironment = context.env?.BMO_COUNCIL_URL ? "configured" : "derived";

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
        note: "Set BMO_COUNCIL_URL or BMO_COUNCIL_JSON for a live source. Fallback still exposes the full 12-seat council and spawn policy."
      })
    },
    200
  );
}
