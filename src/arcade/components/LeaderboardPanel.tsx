import { useState } from "react";
import type { LeaderboardEntry, LeaderboardPeriod } from "../shared";

function renderLabel(period: LeaderboardPeriod) {
  if (period === "all-time") {
    return "All time";
  }

  return period[0].toUpperCase() + period.slice(1);
}

export function LeaderboardPanel({
  title,
  description,
  leaderboards
}: {
  title: string;
  description: string;
  leaderboards: Record<LeaderboardPeriod, LeaderboardEntry[]>;
}) {
  const [period, setPeriod] = useState<LeaderboardPeriod>("daily");
  const activeEntries = leaderboards[period] || [];

  return (
    <section className="panel compact arcade-surface-card">
      <h2 className="section-title">{title}</h2>
      <p className="section-body">{description}</p>
      <div className="arcade-tab-row">
        {(["daily", "weekly", "all-time"] as LeaderboardPeriod[]).map((entry) => (
          <button
            key={entry}
            type="button"
            className={`button compact ${period === entry ? "primary" : "ghost"}`}
            onClick={() => setPeriod(entry)}
          >
            {renderLabel(entry)}
          </button>
        ))}
      </div>
      {activeEntries.length === 0 ? (
        <div className="status-banner secondary">No accepted runs yet. Finish a round to light up the board.</div>
      ) : (
        <div className="arcade-feed-list">
          {activeEntries.map((item) => (
            <article className="arcade-feed-card" key={`${period}-${item.rank}-${item.playerId}`}>
              <div className="arcade-rank-chip">#{item.rank}</div>
              <div className="arcade-feed-copy">
                <strong>{item.displayName}</strong>
                <span>{item.detail}</span>
              </div>
              <strong>{item.score.toLocaleString()}</strong>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
