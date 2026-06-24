import { Link } from "react-router-dom";
import { currentProjectLanes, platformProjectLanes, shippedFeatureHighlights } from "./currentProjectData";
import { usePageMeta } from "./liveShared";

function projectTone(status: string) {
  const normalized = status.toLowerCase();
  if (normalized.includes("live") || normalized.includes("public")) return "ok";
  if (normalized.includes("pending") || normalized.includes("research")) return "warn";
  return "muted";
}

export function ProjectsPage() {
  usePageMeta({
    title: "Projects | Prismtek",
    description:
      "See the current Prismtek projects, including Buddy Chat, Pixel Studio, Prismtek Apps, playable games, platform research, and source-backed architecture lanes.",
    path: "/projects/"
  });

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Current Prismtek work</span>
        <div className="hero-grid">
          <div>
            <h1>What Prismtek is building now.</h1>
            <p className="hero-copy">
              This page is the current-state map for Buddy Chat, Pixel Studio, Prismtek Apps, the playable game lanes,
              platform packaging work, and the source-backed architecture behind the Buddy ecosystem.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/prism-agent/">
                Open Buddy Chat
              </Link>
              <Link className="button secondary" to="/pixel-studio/">
                Open Pixel Studio
              </Link>
              <Link className="button ghost" to="/downloads/">
                View downloads
              </Link>
            </div>
            <div className="status-chip-row">
              <span className="status-chip muted">Live</span>
              <span className="status-chip muted">Playable</span>
              <span className="status-chip muted">Source-backed</span>
              <span className="status-chip muted">Package pending</span>
            </div>
          </div>
          <div className="hero-card">
            <h2>Status honesty</h2>
            <p className="body-copy">
              The site separates live features, playable prototypes, migration work, source-backed architecture,
              and release artifacts so visitors can tell what is usable today.
            </p>
            <p className="body-copy">
              Buddy Chat is the public assistant lane. BMO is the visible companion voice inside that route.
            </p>
          </div>
        </div>
      </section>

      <section className="highlights-grid">
        {shippedFeatureHighlights.map((item) => (
          <article className="highlight-card" key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </article>
        ))}
      </section>

      <section className="panel compact">
        <div className="game-grid-top">
          <div>
            <h2 className="section-title">Current lanes</h2>
            <p className="section-body">
              These are the active Prismtek workstreams visitors should understand first.
            </p>
          </div>
        </div>
        <div className="downloads-guide-grid">
          {currentProjectLanes.map((project) => (
            <article className="download-guide-card" key={project.id}>
              <span className="eyebrow">{project.eyebrow}</span>
              <h3>{project.title}</h3>
              <p>{project.summary}</p>
              <div className="status-chip-row">
                <span className={`status-chip ${projectTone(project.status)}`}>{project.status}</span>
              </div>
              <ul className="bullet-list compact">
                {project.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
              <div className="hero-actions">
                <Link className="button primary" to={project.actionHref}>
                  {project.actionLabel}
                </Link>
                {project.secondaryHref && project.secondaryLabel ? (
                  <Link className="button ghost" to={project.secondaryHref}>
                    {project.secondaryLabel}
                  </Link>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel compact">
        <h2 className="section-title">Browser arcade and preserved games</h2>
        <p className="section-body">
          The public arcade remains the browser-first play surface. Larger game projects in Prismtek Apps are tracked separately
          until their downloadable release receipts are available.
        </p>
        <div className="downloads-guide-grid">
          {platformProjectLanes.map((project) => (
            <article className="download-guide-card" key={project.id}>
              <span className="eyebrow">{project.eyebrow}</span>
              <h3>{project.title}</h3>
              <p>{project.summary}</p>
              <span className="status-chip muted">{project.status}</span>
              <ul className="bullet-list compact">
                {project.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
              <div className="hero-actions">
                <Link className="button secondary" to={project.actionHref}>
                  {project.actionLabel}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
