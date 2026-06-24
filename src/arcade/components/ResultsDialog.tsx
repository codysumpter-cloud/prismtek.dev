import type { SubmissionQueueEntryState } from "../score-queue";
import type { GameRoundResult } from "../types";

export function ResultsDialog({
  open,
  onClose,
  gameName,
  result,
  submissionState,
  personalBest,
  onReplay,
  onNextChallenge
}: {
  open: boolean;
  onClose: () => void;
  gameName: string;
  result: GameRoundResult | null;
  submissionState?: SubmissionQueueEntryState;
  personalBest: number | null;
  onReplay: () => void;
  onNextChallenge: () => void;
}) {
  if (!open || !result) {
    return null;
  }

  const statusCopy =
    submissionState?.status === "accepted" || submissionState?.status === "duplicate"
      ? `Score synced. All-time rank #${submissionState.response?.ranks?.["all-time"] ?? "--"}.`
      : submissionState?.status === "rejected"
        ? submissionState.error || "The run failed validation and did not land."
        : submissionState?.status === "syncing"
          ? "Uploading your run to the live arcade now."
          : "Queued locally. We will retry this submission automatically.";

  const resolvedBest = submissionState?.response?.personalBest ?? personalBest ?? result.score;
  const personalBestDelta =
    submissionState?.response?.personalBestDelta ??
    (personalBest !== null ? Math.max(0, result.score - personalBest) : result.score);

  return (
    <div className="arcade-modal-backdrop" role="presentation" onClick={onClose}>
      <section
        className="arcade-modal panel arcade-surface-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="arcade-results-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="arcade-modal-top">
          <div>
            <h2 className="section-title" id="arcade-results-title">
              {gameName} Results
            </h2>
            <p className="section-body">{result.highlight}</p>
          </div>
          <button className="button ghost compact" type="button" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="arcade-results-grid">
          <div className="arcade-results-stat">
            <span>Score</span>
            <strong>{result.score.toLocaleString()}</strong>
          </div>
          <div className="arcade-results-stat">
            <span>Personal best</span>
            <strong>{resolvedBest.toLocaleString()}</strong>
          </div>
          <div className="arcade-results-stat">
            <span>PB delta</span>
            <strong>+{personalBestDelta.toLocaleString()}</strong>
          </div>
        </div>

        <div className="status-banner secondary">{statusCopy}</div>
        <div className="arcade-results-summary">{result.summary}</div>

        <div className="hero-actions">
          <button className="button primary" type="button" onClick={onReplay}>
            Play again
          </button>
          <button className="button secondary" type="button" onClick={onNextChallenge}>
            Next challenge
          </button>
        </div>
      </section>
    </div>
  );
}
