import type { ContinuitySnapshot, RuntimeStatus } from "./liveShared";

export function MissionControlDashboard({ runtimeStatus, continuitySnapshots }: { runtimeStatus: RuntimeStatus | null; continuitySnapshots: ContinuitySnapshot[] }) {
  const runtime = runtimeStatus?.healthy ? "healthy" : "checking";
  const builder = runtimeStatus?.builder?.healthy ? runtimeStatus.builder.mode : "not ready";
  const mail = runtimeStatus?.mail?.mode || "checking";
  return (
    <section className="panel">
      <div className="game-platform-card-top"><div><h2 className="section-title">Mission Control dashboard</h2><p className="section-body">MVP control room for runs, tasks, approvals, schedules, memory, and usage.</p></div></div>
      <div className="mission-control-activity-grid">
        <article className="leaderboard-card"><h3>Runs</h3><ul className="bullet-list"><li><strong>Prismtek public runtime</strong><div className="meta-pill-row"><span className="status-chip secondary">{runtime}</span></div></li><li><strong>Builder parity review</strong><div className="meta-pill-row"><span className="status-chip muted">{builder}</span></div></li><li><strong>AgentMail routing</strong><div className="meta-pill-row"><span className="status-chip muted">{mail}</span></div></li></ul></article>
        <article className="leaderboard-card"><h3>Tasks</h3><ul className="bullet-list"><li><strong>Keep runtime doctor green</strong></li><li><strong>Refresh continuity snapshots</strong></li><li><strong>Review builder release readiness</strong></li></ul></article>
        <article className="leaderboard-card"><h3>Approvals</h3><ul className="bullet-list"><li><strong>Full runtime claim</strong></li><li><strong>External communications</strong></li><li><strong>Builder release state</strong></li></ul></article>
        <article className="leaderboard-card"><h3>Schedules</h3><ul className="bullet-list"><li><strong>Runtime doctor</strong></li><li><strong>Docs build</strong></li><li><strong>Mail routing review</strong></li></ul></article>
        <article className="leaderboard-card"><h3>Memory</h3><ul className="bullet-list"><li><strong>Runtime boundary</strong></li><li><strong>Continuity snapshots</strong></li><li><strong>Communications proof</strong></li></ul></article>
        <article className="leaderboard-card"><h3>Usage</h3><ul className="bullet-list"><li><strong>Continuity surfaces</strong> — {continuitySnapshots.length}</li><li><strong>Mail mode</strong> — {mail}</li></ul></article>
      </div>
    </section>
  );
}
