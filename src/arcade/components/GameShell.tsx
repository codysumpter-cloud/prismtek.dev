import type { ActivityEntry, GameDefinition, LeaderboardEntry, LeaderboardPeriod } from "../shared";
import { LeaderboardPanel } from "./LeaderboardPanel";
import { RecentActivityFeed } from "./RecentActivityFeed";

export function GameShell({
  game,
  personalBest,
  challengeLabel,
  leaderboard,
  recentActivity,
  children
}: {
  game: GameDefinition;
  personalBest: number | null;
  challengeLabel: string;
  leaderboard: Record<LeaderboardPeriod, LeaderboardEntry[]>;
  recentActivity: ActivityEntry[];
  children: React.ReactNode;
}) {
  return (
    <div className="arcade-shell-grid">
      <section className="arcade-shell-main">
        <article className="panel arcade-surface-card">
          <div className="arcade-shell-badges">
            <span className="status-chip muted">
              {game.modes.find((mode) => mode.id === game.defaultMode)?.label ?? game.defaultMode}
            </span>
            <span className="status-chip ok">{challengeLabel}</span>
            {personalBest !== null ? <span className="status-chip warn">PB {personalBest.toLocaleString()}</span> : null}
          </div>
          <h2 className="section-title">{game.name}</h2>
          <p className="section-body">{game.longPitch}</p>
          {children}
        </article>

        <article className="panel compact arcade-surface-card">
          <h2 className="section-title">Controls</h2>
          <div className="downloads-guide-grid">
            {game.controls.map((control) => (
              <div className="download-guide-card" key={control}>
                <p>{control}</p>
              </div>
            ))}
          </div>
        </article>
      </section>

      <aside className="arcade-shell-sidebar">
        <LeaderboardPanel
          title="World board"
          description="Daily, weekly, and all-time standings update after every verified run."
          leaderboards={leaderboard}
        />
        <RecentActivityFeed
          title="Recent runs"
          description="The latest accepted score drops for this cabinet."
          entries={recentActivity}
        />
      </aside>
    </div>
  );
}
