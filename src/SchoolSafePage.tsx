import { startTransition, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { fetchJson, usePageMeta } from "./liveShared";
import {
  catalogCategories,
  filterCatalogGames,
  getGameRoute,
  type CatalogApiPayload
} from "./gamePlatform";

export function SchoolSafePage() {
  usePageMeta({
    title: "School Safe | Prismtek",
    description:
      "Find school-safe Prismtek games that work in the browser, load quickly on Chromebooks, and link clearly to family and student safety guidance.",
    path: "/school-safe/"
  });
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
          setError(nextError instanceof Error ? nextError.message : "School-safe catalog could not load.");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const safeGames = useMemo(
    () =>
      filterCatalogGames(catalog?.schoolSafe ?? [], {
        search: deferredSearch,
        category,
        schoolSafeOnly: true
      }).filter((game) => game.compatibility.chromebook),
    [catalog?.schoolSafe, category, deferredSearch]
  );

  const categories = catalog?.categories ?? catalogCategories;

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">School-safe browser arcade</span>
        <div className="hero-grid">
          <div>
            <h1>School Safe</h1>
            <p className="hero-copy">
              This section is built for browser-only play on low-spec laptops and Chromebooks where
              it is legitimately allowed. No installs, no plugins, clean categories, fast startup,
              touch and keyboard support, and content that stays school-appropriate.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/arcade-games/">
                Open full arcade
              </Link>
              <Link className="button secondary" to="/student-safety/">
                Safety guidance
              </Link>
              <Link className="button ghost" to="/community-center/">
                Community Center
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>Compatibility defaults</h2>
            <ul className="bullet-list compact">
              <li>Browser-only play with no install flow</li>
              <li>Chromebook-friendly and low-memory defaults</li>
              <li>Touch plus keyboard support where supported</li>
              <li>Searchable, category-driven, minimal-clutter browsing</li>
            </ul>
            {error ? <p className="chat-error">{error}</p> : null}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="catalog-toolbar">
          <input
            className="chat-input short"
            placeholder="Search school-safe games"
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
          {safeGames.map((game) => (
            <article className="game-platform-card" key={game.slug}>
              <div className="game-platform-card-top">
                <div>
                  <span className="game-tag">{game.tag}</span>
                  <h3>{game.name}</h3>
                </div>
                <span className="status-chip ok">Chromebook ready</span>
              </div>
              <p>{game.summary}</p>
              <div className="meta-pill-row">
                {game.categories.slice(0, 3).map((item) => (
                  <span className="status-chip muted" key={item}>
                    {item}
                  </span>
                ))}
                <span className="status-chip muted">{game.competition.metricLabel}</span>
              </div>
              <div className="card-actions">
                <Link className="button primary" to={getGameRoute(game.slug)}>
                  Open game hub
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
