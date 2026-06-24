import { startTransition, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { fetchJson, usePageMeta } from "./liveShared";
import {
  buildCabinetBadges,
  catalogCategories,
  featuredGameCatalog,
  filterCatalogGames,
  getCabinetGuide,
  getCabinetSummary,
  getDeviceLabels,
  getGameRoute,
  getSupportedInputLabels,
  type CabinetBadge,
  type CatalogApiPayload,
  type GameCatalogEntry,
  type LeaderboardEntry
} from "./gamePlatform";

type ScoresApiPayload = {
  ok: boolean;
  entries: LeaderboardEntry[];
  leaderboards: Record<string, LeaderboardEntry[]>;
};

function ToneChip({ badge }: { badge: CabinetBadge }) {
  return <span className={`tone-chip ${badge.tone}`}>{badge.label}</span>;
}

function CabinetChampion({
  champion,
  game
}: {
  champion: LeaderboardEntry | null;
  game: GameCatalogEntry;
}) {
  if (!champion) {
    return (
      <div className="cabinet-champion muted">
        <span>Top player</span>
        <strong>Open</strong>
        <span>Be the first score on the wall</span>
      </div>
    );
  }

  return (
    <div className="cabinet-champion">
      <span>Top player</span>
      <strong>{champion.playerName}</strong>
      <span>
        {champion.score} {game.competition.metricLabel}
        {champion.mode ? ` | ${champion.mode}` : ""}
      </span>
    </div>
  );
}

function PlatformGameCard({
  game,
  champion
}: {
  game: GameCatalogEntry;
  champion: LeaderboardEntry | null;
}) {
  const inputs = getSupportedInputLabels(game).slice(0, 4);
  const devices = getDeviceLabels(game).slice(0, 3);
  const badges = buildCabinetBadges(game);
  const guide = getCabinetGuide(game);

  return (
    <article className="cabinet-card">
      <div className="cabinet-card-top">
        <div>
          <span className="game-tag">{game.tag}</span>
          <h3>{game.name}</h3>
          <p className="cabinet-card-summary">{game.summary}</p>
        </div>
        <div className="cabinet-chip-stack">
          {badges.slice(0, 3).map((badge) => (
            <ToneChip badge={badge} key={`${game.slug}-${badge.label}`} />
          ))}
        </div>
      </div>

      <CabinetChampion champion={champion} game={game} />

      <div className="cabinet-briefing">
        <strong>Quick feel</strong>
        <p>{guide.objective}</p>
      </div>

      <div className="cabinet-fact-row">
        <span>{getCabinetSummary(game)}</span>
        <span>{game.competition.metricLabel}</span>
      </div>

      <div className="cabinet-input-row">
        {inputs.map((input) => (
          <span className="status-chip muted" key={`${game.slug}-${input}`}>
            {input}
          </span>
        ))}
        {devices.map((device) => (
          <span className="status-chip muted" key={`${game.slug}-${device}`}>
            {device}
          </span>
        ))}
      </div>

      <div className="card-actions">
        <Link className="button primary" to={getGameRoute(game.slug)}>
          Open game
        </Link>
      </div>
    </article>
  );
}

export function ArcadeGamesPage() {
  usePageMeta({
    title: "Arcade Games | Prismtek",
    description:
      "Browse Prismtek's browser arcade, compare live scoreboards, and jump into short-session games built for desktop and mobile.",
    path: "/arcade-games/"
  });

  const [catalog, setCatalog] = useState<CatalogApiPayload | null>(null);
  const [leaderboards, setLeaderboards] = useState<Record<string, LeaderboardEntry[]>>({});
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [schoolSafeOnly, setSchoolSafeOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [catalogPayload, scorePayload] = await Promise.all([
          fetchJson<CatalogApiPayload>("/wp-json/prismtek/v1/catalog"),
          fetchJson<ScoresApiPayload>("/wp-json/prismtek/v1/scores?limit=3")
        ]);

        if (!cancelled) {
          setCatalog(catalogPayload);
          setLeaderboards(scorePayload.leaderboards || {});
          setError(null);
        }
      } catch (nextError) {
        if (!cancelled) {
          setError(nextError instanceof Error ? nextError.message : "Arcade catalog could not load.");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const games = catalog?.games ?? featuredGameCatalog;
  const filteredGames = useMemo(
    () =>
      filterCatalogGames(games, {
        search: deferredSearch,
        category,
        schoolSafeOnly
      }),
    [category, deferredSearch, games, schoolSafeOnly]
  );
  const categories = catalog?.categories ?? catalogCategories;
  const featured = catalog?.featured ?? featuredGameCatalog;
  const schoolSafeCount = (catalog?.schoolSafe ?? featuredGameCatalog.filter((game) => game.schoolSafe)).length;
  const quickCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const game of games) {
      for (const item of game.categories) {
        counts.set(item, Number(counts.get(item) || 0) + 1);
      }
    }

    return [...counts.entries()]
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
      .slice(0, 7)
      .map(([item]) => item);
  }, [games]);

  const liveWall = useMemo(
    () =>
      games
        .map((game) => ({
          game,
          champion: leaderboards[game.slug]?.[0] ?? null
        }))
        .filter((entry) => entry.champion)
        .sort((left, right) => {
          if (left.game.featured !== right.game.featured) {
            return left.game.featured ? -1 : 1;
          }
          return left.game.name.localeCompare(right.game.name);
        })
        .slice(0, 8),
    [games, leaderboards]
  );

  return (
    <div className="route-stack arcade-route">
      <section className="hero arcade-hero arcade-hero--venue">
        <div className="hero-grid">
          <div className="arcade-marquee">
            <span className="eyebrow">Prismtek arcade</span>
            <h1>Walk the floor. Pick a game. Chase the wall.</h1>
            <p className="hero-copy">
              This is the live Prismtek arcade floor. Every game uses the same shared
              competition layer, but the page should still feel like a real arcade: easy to scan,
              easy to launch, and easy to understand.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/play/flappy-pixel/">
                Start playing
              </Link>
              <Link className="button secondary" to="#arcade-floor">
                Browse games
              </Link>
            </div>
            <div className="arcade-metric-row">
              <span className="status-chip muted">{games.length} games</span>
              <span className="status-chip muted">{schoolSafeCount} school-safe picks</span>
              <span className="status-chip muted">Live boards + async duels on every game</span>
            </div>
          </div>

          <div className="arcade-venue-card">
            <h2>How to use the floor</h2>
            <ol className="arcade-how-list">
              <li>Open a game page for the clean play view, quick start tips, and live rankings.</li>
              <li>Use fullscreen when you want a bigger play area, or stay in the page.</li>
              <li>Scores, arcade tags, and async duels ride the same shared platform everywhere.</li>
            </ol>
            {error ? <p className="chat-error">{error}</p> : null}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="arcade-floor-layout">
          <div>
            <div className="game-grid-top">
              <div>
                <h2 className="section-title">Current arcade leaders</h2>
                <p className="section-body">
                  Live snapshots from across the floor so you can see where people are actually
                  hanging out and competing.
                </p>
              </div>
            </div>

            <div className="arcade-wall-grid">
              {liveWall.length ? (
                liveWall.slice(0, 6).map(({ game, champion }) => (
                  <article className="arcade-wall-card" key={`${game.slug}-leader`}>
                    <div>
                      <span className="game-tag">{game.tag}</span>
                      <h3>{game.name}</h3>
                    </div>
                    <CabinetChampion champion={champion} game={game} />
                    <div className="card-actions">
                      <Link className="button secondary" to={getGameRoute(game.slug)}>
                        Open game
                      </Link>
                    </div>
                  </article>
                ))
              ) : (
                <article className="arcade-wall-card">
                  <h3>Boards are warming up</h3>
                  <p className="section-body">Open a game and put the first score on the wall.</p>
                </article>
              )}
            </div>
          </div>

          <aside className="arcade-side-notes">
            <article className="arcade-venue-card">
              <h2>What carries across every game</h2>
              <ul className="bullet-list compact">
                <li>Clear game-hub route with start guidance.</li>
                <li>Same arcade tag everywhere.</li>
                <li>Shared leaderboards and async duel flow.</li>
                <li>Fullscreen play without extra route clutter.</li>
              </ul>
            </article>
            <article className="arcade-venue-card">
              <h2>Best first stops</h2>
              <div className="card-actions">
                <Link className="button ghost compact" to="/play/flappy-pixel/">
                  Flappy Pixel
                </Link>
                <Link className="button ghost compact" to="/play/pixel-snake/">
                  Pixel Snake
                </Link>
                <Link className="button ghost compact" to="/play/prism-puck-arena/">
                  Prism Puck Arena
                </Link>
              </div>
            </article>
          </aside>
        </div>
      </section>

      <section className="panel">
        <div className="game-grid-top">
          <div>
            <h2 className="section-title">Tonight&apos;s featured games</h2>
            <p className="section-body">
              Featured games are the cleanest way into the arcade. They still use the shared
              boards and duel flow, but each one has its own play feel.
            </p>
          </div>
        </div>

        <div className="arcade-spotlight-grid">
          {featured.slice(0, 6).map((game) => (
            <PlatformGameCard
              game={game}
              key={game.slug}
              champion={leaderboards[game.slug]?.[0] ?? null}
            />
          ))}
        </div>
      </section>

      <section className="panel" id="arcade-floor">
        <div className="game-grid-top">
          <div>
            <h2 className="section-title">Browse the floor</h2>
            <p className="section-body">
              Search by feel, not by file tree. Every game page uses the same shared play-first
              layout, leaderboard context, and duel access.
            </p>
          </div>
        </div>

        <div className="category-pill-row">
          <button
            className={`status-chip ${category === "all" ? "ok" : "muted"}`}
            type="button"
            onClick={() => {
              startTransition(() => setCategory("all"));
            }}
          >
            All games
          </button>
          {quickCategories.map((item) => (
            <button
              className={`status-chip ${category === item ? "ok" : "muted"}`}
              key={item}
              type="button"
              onClick={() => {
                startTransition(() => setCategory(item));
              }}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="catalog-toolbar arcade-floor-toolbar">
          <input
            className="chat-input short"
            placeholder="Search by name, genre, mood, or mechanic"
            value={search}
            onChange={(event) => {
              const nextValue = event.target.value;
              startTransition(() => setSearch(nextValue));
            }}
          />
          <select
            className="catalog-select"
            value={category}
            onChange={(event) => {
              const nextValue = event.target.value;
              startTransition(() => setCategory(nextValue));
            }}
          >
            <option value="all">All categories</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <button
            className={`status-chip ${schoolSafeOnly ? "ok" : "muted"}`}
            type="button"
            onClick={() => {
              startTransition(() => setSchoolSafeOnly((current) => !current));
            }}
          >
            {schoolSafeOnly ? "School-safe only" : "Show all ages"}
          </button>
        </div>

        <div className="catalog-toolbar-meta">
          <span className="status-chip muted">
            Showing {filteredGames.length} of {games.length}
          </span>
          <span className="status-chip muted">Every game supports the shared competition layer</span>
        </div>

        <div className="games-grid platform-grid">
          {filteredGames.map((game) => (
            <PlatformGameCard
              game={game}
              key={game.slug}
              champion={leaderboards[game.slug]?.[0] ?? null}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
