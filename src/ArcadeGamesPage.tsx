import { startTransition, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { fetchJson, useDocumentTitle } from "./liveShared";
import {
  catalogCategories,
  featuredGameCatalog,
  filterCatalogGames,
  getGameRoute,
  getLegacyGamePath,
  type CatalogApiPayload,
  type GameCatalogEntry
} from "./gamePlatform";

function GameMetaPill({ children }: { children: React.ReactNode }) {
  return <span className="status-chip muted">{children}</span>;
}

function PlatformGameCard({
  game,
  metricLabel
}: {
  game: GameCatalogEntry;
  metricLabel?: string;
}) {
  return (
    <article className="game-platform-card">
      <div className="game-platform-card-top">
        <div>
          <span className="game-tag">{game.tag}</span>
          <h3>{game.name}</h3>
        </div>
        {game.schoolSafe ? <span className="status-chip ok">School safe</span> : null}
      </div>
      <p>{game.summary}</p>
      <div className="meta-pill-row">
        {game.categories.slice(0, 3).map((category) => (
          <GameMetaPill key={category}>{category}</GameMetaPill>
        ))}
        <GameMetaPill>{game.compatibility.chromebook ? "Chromebook-ready" : "Desktop-first"}</GameMetaPill>
        {metricLabel ? <GameMetaPill>{metricLabel}</GameMetaPill> : null}
      </div>
      <div className="card-actions">
        <Link className="button primary" to={getGameRoute(game.slug)}>
          Open game hub
        </Link>
        <a className="button ghost" href={getLegacyGamePath(game.slug)}>
          Legacy build
        </a>
      </div>
    </article>
  );
}

export function ArcadeGamesPage() {
  useDocumentTitle("Arcade Games | Prismtek");
  const [catalog, setCatalog] = useState<CatalogApiPayload | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const payload = await fetchJson<CatalogApiPayload>("/wp-json/prismtek/v1/catalog");
        if (!cancelled) {
          setCatalog(payload);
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
    () => filterCatalogGames(games, { search: deferredSearch, category }),
    [category, deferredSearch, games]
  );
  const categories = catalog?.categories ?? catalogCategories;
  const featured = catalog?.featured ?? featuredGameCatalog;
  const popular = catalog?.popular ?? featuredGameCatalog.slice(0, 6);

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Game platform</span>
        <div className="hero-grid">
          <div>
            <h1>Arcade Games</h1>
            <p className="hero-copy">
              Prismtek is now organized like a real browser-game platform: shared leaderboards,
              async challenge duels, device metadata, school-safe filtering, and fast launch paths
              for every listed game.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/school-safe/">
                Browse school-safe catalog
              </Link>
              <Link className="button secondary" to="/community-center/">
                Community Center
              </Link>
              <Link className="button ghost" to="/pixel-studio/">
                Pixel Studio
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>Platform guarantees</h2>
            <p className="body-copy">
              Every listed game gets the shared competition layer: persistent scoreboards,
              challenge creation, profile identity, and a game hub route that works on phones,
              laptops, and Chromebooks where the game itself supports it.
            </p>
            {error ? <p className="chat-error">{error}</p> : null}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="game-grid-top">
          <div>
            <h2 className="section-title">Discover games</h2>
            <p className="section-body">
              Search by name, category, or feel. The wrapper route gives every game the same
              leaderboard and async challenge surface even when the gameplay runtime is still a
              preserved legacy build.
            </p>
          </div>
        </div>
        <div className="catalog-toolbar">
          <input
            className="chat-input short"
            placeholder="Search games, categories, or vibes"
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
        </div>
        <div className="games-grid platform-grid">
          {filteredGames.map((game) => (
            <PlatformGameCard game={game} key={game.slug} metricLabel={game.competition.metricLabel} />
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Featured today</h2>
        <div className="games-grid platform-grid compact">
          {featured.slice(0, 4).map((game) => (
            <PlatformGameCard game={game} key={game.slug} />
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Popular challenge lanes</h2>
        <div className="games-grid platform-grid compact">
          {popular.slice(0, 4).map((game) => (
            <PlatformGameCard game={game} key={game.slug} />
          ))}
        </div>
      </section>
    </div>
  );
}
