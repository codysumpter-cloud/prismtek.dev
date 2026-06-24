export type OperatorSurfaceSection = {
  key: string;
  title: string;
  owner: "shared" | "web" | "local";
  summary: string;
  bullets: string[];
};

export type OperatorShortcut = {
  label: string;
  path: string;
  description: string;
};

export type OperatorValidationAction = {
  label: string;
  command: string;
  description: string;
};

export const OPERATOR_SURFACE_SECTIONS: OperatorSurfaceSection[] = [
  {
    key: "prompt-intake",
    title: "Prompt intake and plan shaping",
    owner: "shared",
    summary:
      "Capture the request once, keep the planning context structured, and preserve the handoff between Builder Studio, Enterprise App Factory, and the local workstation.",
    bullets: [
      "Operator-visible prompt intake",
      "Structured draft or spec state",
      "Clear planning-to-execution handoff"
    ]
  },
  {
    key: "review",
    title: "Council review and verification",
    owner: "web",
    summary:
      "Keep bounded review visible before action so architecture, security, and maintainability checks stay in the loop.",
    bullets: [
      "Bounded review surface",
      "Operator-approved next step",
      "Verification-first recommendations"
    ]
  },
  {
    key: "handoff",
    title: "Generation, docs, and handoff",
    owner: "shared",
    summary:
      "Expose the same docs shortcuts, generated artifacts, and validation stories across every app surface.",
    bullets: [
      "Shared docs shortcuts",
      "Artifacts and handoff notes",
      "Source-of-truth stays in repo files"
    ]
  },
  {
    key: "local-work",
    title: "Local repo work and validation",
    owner: "local",
    summary:
      "Keep repo edits, guarded commands, runtime checks, and recovery flows on the workstation where trust boundaries are clear.",
    bullets: [
      "Repo visibility",
      "Guarded commands",
      "Runtime diagnostics and recovery"
    ]
  }
];

export const DOC_SHORTCUTS: OperatorShortcut[] = [
  {
    label: "Unified operator contract",
    path: "docs/UNIFIED_OPERATOR_APP.md",
    description: "Shared capability map and trust boundaries."
  },
  {
    label: "Enterprise factory bridge",
    path: "docs/ENTERPRISE_APP_FACTORY_BRIDGE.md",
    description: "How the browser planning surface hands off to the local workstation."
  },
  {
    label: "Private donor integration",
    path: "docs/PRIVATE_APP_REPO_INTEGRATION.md",
    description: "How prismtek.dev_mega-app and BMO-app map into Builder Studio and Prism Agent."
  }
];

export const VALIDATION_ACTIONS: OperatorValidationAction[] = [
  {
    label: "Validate operating system",
    command: "node scripts/validate-bmo-operating-system.mjs",
    description: "Verify startup, donor, and checkpoint files."
  },
  {
    label: "Validate routines pack",
    command: "node scripts/bmo-routines.mjs validate",
    description: "Check the routine registry before runtime work."
  },
  {
    label: "Worker status",
    command: "bash ./scripts/bmo-worker-status",
    description: "Confirm gateway, worker, and checkpoint health."
  },
  {
    label: "Runtime doctor",
    command: "make runtime-doctor",
    description: "Validate runtime profile and launch assumptions."
  }
];

function ownerLabel(owner: OperatorSurfaceSection["owner"]) {
  switch (owner) {
    case "web":
      return "browser-first";
    case "local":
      return "workstation-first";
    default:
      return "shared";
  }
}

export function BuilderStudioOperatorPanel() {
  return (
    <section className="panel">
      <div className="hero-grid">
        <div>
          <span className="eyebrow">Unified operator surface</span>
          <h2 className="section-title">Builder Studio now mirrors the same operator capability map</h2>
          <p className="section-body">
            This page still owns the site draft and live preview, but it now spells out the same planning,
            docs, handoff, and validation story used across the Enterprise App Factory and the BMO workstation.
          </p>
        </div>
        <div className="hero-card">
          <h3>Capability ownership</h3>
          <p className="body-copy">
            Browser apps own planning, review, and artifact visibility. The workstation owns repo edits,
            guarded execution, and runtime recovery. The contract stays the same across all three repos.
          </p>
        </div>
      </div>

      <div className="sections-grid">
        {OPERATOR_SURFACE_SECTIONS.map((section) => (
          <article className="panel compact" key={section.key}>
            <div className="capability-head">
              <h3 className="section-title">{section.title}</h3>
              <span className="status-chip muted">{ownerLabel(section.owner)}</span>
            </div>
            <p className="section-body">{section.summary}</p>
            <ul className="bullet-list">
              {section.bullets.map((bullet) => (
                <li key={`${section.key}-${bullet}`}>{bullet}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <div className="sections-grid">
        <article className="panel compact">
          <h3 className="section-title">Docs shortcuts</h3>
          <ul className="bullet-list">
            {DOC_SHORTCUTS.map((shortcut) => (
              <li key={shortcut.label}>
                <strong>{shortcut.label}</strong> — {shortcut.description}
                <div className="status-banner secondary" style={{ marginTop: "0.75rem" }}>
                  {shortcut.path}
                </div>
              </li>
            ))}
          </ul>
        </article>

        <article className="panel compact">
          <h3 className="section-title">Validation actions</h3>
          <ul className="bullet-list">
            {VALIDATION_ACTIONS.map((action) => (
              <li key={action.label}>
                <strong>{action.label}</strong> — {action.description}
                <div className="status-banner secondary" style={{ marginTop: "0.75rem" }}>
                  {action.command}
                </div>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </section>
  );
}
