import type { BuilderParityDraft } from "./builderParity";
import { evaluateBuilderParity } from "./builderParity";

export function BuilderStudioParityPanel({ draft }: { draft: BuilderParityDraft }) {
  const result = evaluateBuilderParity(draft);

  return (
    <article className="panel compact">
      <h2 className="section-title">Generated app parity</h2>
      <p className="section-body">
        Builder Studio now shows a parity score against the shared generated-app quality language used across the app-creation products.
      </p>
      <div className="status-banner secondary">
        Score: {result.totalScore}/100. Threshold: {result.threshold}. Status: {result.status}. Proof: {result.proofReady ? "ready" : "not ready"}. Release: {result.releaseReady ? "reviewable" : "not ready"}.
      </div>
      <ul className="bullet-list">
        {result.checks.map((check) => (
          <li key={check.key}>
            <strong>{check.label}</strong> — {check.status}
            <div className="status-banner secondary" style={{ marginTop: "0.5rem" }}>
              {check.notes.join(" ")}
            </div>
          </li>
        ))}
      </ul>
    </article>
  );
}
