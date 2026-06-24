# BMO-Stack AI Operating System Playbook

This guide explains how to make your `BMO-stack` feel as powerful and reliable as Codex/Claude-style assistants while still being safe, repeatable, and easy to launch from:

- Windows and macOS desktop apps
- your site (`prismtek.dev`)
- local dev and cloud environments

## What makes Codex/Claude-style systems feel powerful

At a high level, they combine **seven layers**:

1. **Strong model routing** (pick best model for coding/planning/reasoning).
2. **Tool use with permissions** (shell, git, browser, deploy actions).
3. **Structured memory** (short-term context + long-term project memory).
4. **Deterministic workflows** (plans, runbooks, checklists).
5. **Guardrails** (policy checks, secret handling, sandboxing).
6. **Observability** (logs, traces, success/failure analytics).
7. **Distribution** (same capability exposed in CLI, desktop app, and web).

If any one layer is missing, capability feels weaker.

## Target architecture for BMO-stack

## 1) Control Plane

Own a single orchestration service ("BMO Orchestrator") that handles:

- session lifecycle
- tool routing
- policy enforcement
- job queue + retries
- audit logging

Treat this as the "brain stem" for every surface (desktop, web, API).

## 2) Capability Plane (tools)

Define tools as versioned contracts:

- `repo.read`, `repo.edit`, `repo.commit`
- `ci.run`, `deploy.preview`, `deploy.prod`
- `browser.test`, `screenshot.capture`
- `knowledge.search`, `docs.write`

Each tool should declare:

- required inputs (JSON schema)
- side effects (read-only vs write)
- risk level (low/medium/high)
- required approvals

## 3) Memory Plane

Use three memory tiers:

- **Session memory**: current conversation + active plan.
- **Project memory**: architecture docs, runbooks, conventions.
- **User memory**: preferences and recurring tasks.

Store project/user memory in a durable store (Postgres + vector index or equivalent).

## 4) Policy Plane

Enforce policies before tool execution:

- secret redaction
- restricted command allow/deny lists
- environment boundaries (dev/stage/prod)
- human approval for high-risk actions

## 5) Experience Plane

Expose one backend through multiple frontends:

- web app at `prismtek.dev`
- macOS app (Tauri/Electron)
- Windows app (same codebase via Tauri/Electron)
- CLI for power users

All frontends call the same orchestration APIs so behavior stays consistent.

## Make it easily repeatable

### A. Define "golden paths"

Codify repeatable flows as named recipes:

- `feature_start`
- `bugfix_validate`
- `release_candidate`
- `incident_triage`

Each recipe should be machine-runnable and human-readable.

### B. Ship a task graph, not ad-hoc prompts

Represent workflows as DAG/state-machine steps:

1. plan
2. edit
3. test
4. validate policy
5. commit
6. open PR

That makes behavior predictable, resumable, and auditable.

### C. Add idempotency keys

Any external side effect (deploy, billing, email, PR creation) should accept an idempotency key to prevent accidental duplicates.

## Make it safe by default

1. **Least privilege credentials** per tool.
2. **Ephemeral tokens** for short-lived sessions.
3. **Sandbox tool execution** where possible.
4. **Two-person approval** for production writes.
5. **Tamper-evident audit log** for every action.
6. **Automated policy tests** in CI.

## Make it easy to launch everywhere

## Desktop (Windows + macOS)

- Use Tauri (recommended for lighter footprint) or Electron.
- Bundle a thin UI shell that authenticates to BMO Orchestrator.
- Support deep links to open sessions/tasks from browser notifications.

## Web (`prismtek.dev`)

- Host chat + task board + runbook launcher.
- Add role-based views (operator, engineer, admin).
- Expose real-time job state via SSE/WebSocket.

## CLI

- Provide parity commands for recipes, e.g.:
  - `bmo run feature_start`
  - `bmo run release_candidate --env stage`

## Suggested implementation roadmap (practical)

### Phase 1 (2-4 weeks)

- Build orchestration API + tool registry.
- Implement 5-10 high-value tools.
- Add policy middleware and audit logs.
- Ship CLI first (fastest feedback loop).

### Phase 2 (2-4 weeks)

- Add project memory + vector retrieval.
- Implement recipe/DAG runtime.
- Add CI gates for policy + regression checks.

### Phase 3 (3-6 weeks)

- Launch web Mission Control at `prismtek.dev`.
- Package desktop app via Tauri for macOS/Windows.
- Add approval center for high-risk actions.

### Phase 4 (ongoing)

- Model routing optimization by task type.
- Cost/latency optimization.
- Auto-evals and scorecards per workflow.

## Success metrics to track

- task success rate (fully completed without manual recovery)
- median time-to-merge for code tasks
- rollback/incident rate after automated deploys
- policy violation catch rate before execution
- user-rated confidence and trust

## Minimal stack recommendation

- Orchestrator API: Python (FastAPI) or TypeScript (Nest/Fastify)
- Queue: Redis + worker runtime
- DB: Postgres
- Vector index: pgvector or managed equivalent
- Auth: OIDC + RBAC
- Desktop: Tauri
- Web: existing Prismtek React site + serverless APIs
- Observability: OpenTelemetry + centralized logs

## One-line operating principle

"Same brain, many surfaces": keep orchestration, policies, and memory centralized; keep UIs thin.
