import { Link } from "react-router-dom";

import { RecentActivityFeed } from "./arcade/components/RecentActivityFeed";
import { useArcade } from "./arcade/context";
import { ACTIVE_ARCADE_GAME_ORDER, getActiveArcadeGamePath } from "./arcade/shared";
import { usePageMeta } from "./liveShared";

function formatGameLabel(value: string) {
  return value
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function renderSummaryCount(value: number, label: string) {
  if (value <= 0) {
    return `No ${label} yet`;
  }

  if (value === 1) {
    return `1 ${label}`;
  }

  return `${value} ${label}s`;
}

export function ArcadeGamesPage() {
  usePageMeta({
    title: "Arcade Games | Prismtek",
    description:
      "Play Prismtek's native arcade cabinets, follow the live score wall, and jump between featured challenges, recent runs, and world boards.",
    path: "/arcade-games/"
  });

  const { bootstrap, loading, error, localState } = useArcade();
  const fallbackGame = ACTIVE_ARCADE_GAME_ORDER[0];
  const featuredChallenge = bootstrap?.featuredChallenge ?? null;
  const featuredGameId = featuredChallenge?.gameId ?? fallbackGame.id;
  const featuredGame =
    ACTIVE_ARCADE_GAME_ORDER.find((game) => game.id === featuredGameId) ?? fallbackGame;
  const featuredGameSummary = bootstrap?.gameSummaries[featuredGame.id];
  const featuredPath = getActiveArcadeGamePath(featuredGame.id);
  const featuredStatus = error
    ? "Live challenge data is taking a break, but every cabinet still opens normally."
    : featuredChallenge
      ? `Shared seed ${featuredChallenge.seed}`
      : featuredGameSummary?.topDaily
        ? `Daily top ${featuredGameSummary.topDaily.score.toLocaleString()}`
        : "Fresh runs will light up the daily board.";
  const featuredDescription = featuredChallenge?.description ?? featuredGame.shortPitch;
  const recentlyPlayedLabel = localState.recentlyPlayed.length
    ? localState.recentlyPlayed.map(formatGameLabel).join(", ")
    : "Start a cabinet and it will show up here.";

  return (
    <div className="route-stack arcade-lobby-route">
      <section className="panel compact arcade-lobby-hero">
        <div className="arcade-lobby-hero-grid">
          <div className="arcade-lobby-hero-copy">
            <span className="eyebrow">Prismtek arcade</span>
            <h1 className="page-title">Prismtek Arcade</h1>
            <p className="section-body">
              Pick a cabinet, jump straight into play, and let the live boards point you toward the
              next challenge.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to={featuredPath}>
                Play {featuredGame.name}
              </Link>
              <a className="button secondary" href="#arcade-floor">
                Browse cabinets
              </a>
              <Link className="button ghost" to="/community-center/">
                Open community hub
              </Link>
            </div>
            <div className="status-chip-row">
              <span className="status-chip muted">{ACTIVE_ARCADE_GAME_ORDER.length} live cabinets</span>
              <span className="status-chip muted">Auto-submitted score runs</span>
              <span className="status-chip muted">Daily, weekly, and all-time boards</span>
            </div>
          </div>

          <div className="arcade-lobby-callout">
            <div className="studio-tool-callout">
              <div className="studio-tool-callout-top">
                <span className="chat-label">Featured cabinet</span>
                <span className="status-chip muted">{featuredGame.atmosphere}</span>
              </div>
              <p className="studio-helper-copy">
                <strong>{featuredChallenge?.title ?? featuredGame.name}</strong>
              </p>
              <p className="studio-helper-copy studio-helper-copy--muted">{featuredDescription}</p>
              <p className="studio-helper-copy studio-helper-copy--muted">
                {loading && !bootstrap ? "Loading the live arcade board..." : featuredStatus}
              </p>
              <div className="hero-actions">
                <Link className="button ghost compact" to={featuredPath}>
                  Open {featuredGame.name}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="arcade-lobby-floor-layout" id="arcade-floor">
        <section className="panel arcade-lobby-floor-main">
          <div className="game-grid-top">
            <div>
              <h2 className="section-title">Pick a cabinet</h2>
              <p className="section-body">
                Start with the cabinet that matches your mood, then move through the boards and
                recent feed without getting dropped into extra wrapper pages.
              </p>
            </div>
          </div>

          <div className="arcade-lobby-grid">
            {ACTIVE_ARCADE_GAME_ORDER.map((game) => {
              const summary = bootstrap?.gameSummaries[game.id];
              return (
                <article className="arcade-lobby-card" key={game.id}>
                  <div className="arcade-lobby-card-top">
                    <div>
                      <span className="game-tag">Arcade cabinet</span>
                      <h3>{game.name}</h3>
                      <p>{game.shortPitch}</p>
                    </div>
                    <span className="status-chip muted">{game.atmosphere}</span>
                  </div>

                  <div className="arcade-lobby-card-meta">
                    <span className="status-chip ok">
                      {summary?.topDaily
                        ? `Daily top ${summary.topDaily.score.toLocaleString()}`
                        : "Daily board open"}
                    </span>
                    <span className="status-chip muted">
                      {summary?.topAllTime
                        ? `${summary.topAllTime.displayName} leads all-time`
                        : "No all-time leader yet"}
                    </span>
                  </div>

                  <div className="arcade-lobby-card-stats">
                    <div>
                      <strong>{summary?.totalRuns?.toLocaleString() ?? "0"}</strong>
                      <span>{renderSummaryCount(summary?.totalRuns ?? 0, "run")}</span>
                    </div>
                    <div>
                      <strong>{summary?.recentRuns?.toLocaleString() ?? "0"}</strong>
                      <span>{renderSummaryCount(summary?.recentRuns ?? 0, "recent run")}</span>
                    </div>
                    <div>
                      <strong>{(localState.personalBests[game.id] ?? 0).toLocaleString()}</strong>
                      <span>Your best</span>
                    </div>
                  </div>

                  <div className="arcade-lobby-card-actions">
                    <Link className="button primary" to={getActiveArcadeGamePath(game.id)}>
                      Play now
                    </Link>
                    <div className="arcade-lobby-control-list">
                      {game.controls.slice(0, 2).map((control) => (
                        <span className="status-chip muted" key={`${game.id}-${control}`}>
                          {control}
                        </span>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <aside className="arcade-lobby-sideboard">
          <article className="panel compact arcade-lobby-side-card">
            <span className="chat-label">Your arcade tag</span>
            <h2 className="section-title">Your next run is public</h2>
            <p className="section-body">
              {localState.profile.displayName || "Guest"} is the name that lands on your next
              accepted score.
            </p>
            <div className="hero-actions">
              <Link className="button ghost compact" to="/my-account/">
                Manage account
              </Link>
            </div>
          </article>

          <article className="panel compact arcade-lobby-side-card">
            <span className="chat-label">Recently played</span>
            <h2 className="section-title">Jump back in fast</h2>
            <p className="section-body">{recentlyPlayedLabel}</p>
          </article>

          <article className="panel compact arcade-lobby-side-card">
            <span className="chat-label">Score flow</span>
            <h2 className="section-title">Runs post in the background</h2>
            <p className="section-body">
              Cabinets stay replayable while score submission happens behind the scenes, so you can
              retry immediately and still see boards update fast.
            </p>
          </article>

          <RecentActivityFeed
            title="Recent activity"
            description="The live arcade feed updates after every accepted cabinet run."
            entries={bootstrap?.recentActivity ?? []}
          />
        </aside>
      </section>

      <section className="arcade-lobby-bottom-grid">
        <article className="panel arcade-surface-card">
          <h2 className="section-title">Hall of fame</h2>
          <p className="section-body">
            These are the strongest accepted runs across the whole arcade, not one cabinet in
            isolation.
          </p>
          {bootstrap?.topGlobal?.length ? (
            <div className="arcade-feed-list">
              {bootstrap.topGlobal.map((entry) => (
                <article className="arcade-feed-card" key={`${entry.rank}-${entry.playerId}-${entry.gameId}`}>
                  <div className="arcade-rank-chip">#{entry.rank}</div>
                  <div className="arcade-feed-copy">
                    <strong>{entry.displayName}</strong>
                    <span>
                      {formatGameLabel(entry.gameId)} | {entry.detail}
                    </span>
                  </div>
                  <strong>{entry.score.toLocaleString()}</strong>
                </article>
              ))}
            </div>
          ) : (
            <div className="status-banner secondary">Finish a round to start the site-wide wall.</div>
          )}
        </article>

        <article className="panel compact arcade-lobby-side-card">
          <span className="chat-label">Next stop</span>
          <h2 className="section-title">Keep the arcade connected</h2>
          <p className="section-body">
            After a run, head to the community hub, Memory Wall, or your account without leaving the
            same Prismtek flow.
          </p>
          <div className="hero-actions">
            <Link className="button secondary compact" to="/community-center/">
              Open community hub
            </Link>
            <Link className="button ghost compact" to="/memory-wall/">
              Visit Memory Wall
            </Link>
          </div>
        </article>
      </section>
    </div>
  );
}
