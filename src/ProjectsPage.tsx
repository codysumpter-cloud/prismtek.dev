import { Link } from "react-router-dom";
import {
  currentProjectLanes,
  platformProjectLanes,
  shippedFeatureHighlights,
  type CurrentProjectLane
} from "./currentProjectData";
import { usePageMeta } from "./liveShared";
import { useWebsiteContent } from "./websiteContent";

function isExternal(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

function ProjectAction({ href, label, variant }: { href: string; label: string; variant: "primary" | "secondary" | "ghost" }) {
  const className = `button ${variant}`;

  if (isExternal(href)) {
    return (
      <a className={className} href={href} target="_blank" rel="noreferrer">
        {label}
      </a>
    );
  }

  return (
    <Link className={className} to={href}>
      {label}
    </Link>
  );
}

function CurrentProjectCard({ project }: { project: CurrentProjectLane }) {
  return (
    <article className="panel compact span-6">
      <div className="capability-head">
        <span className="eyebrow">{project.eyebrow}</span>
        <span className="status-chip muted">{project.status}</span>
      </div>
      <h2 className="section-title">{project.title}</h2>
      <p className="section-body">{project.summary}</p>
      <ul className="bullet-list">
        {project.bullets.map((bullet) => (
          <li key={bullet}>{bullet}</li>
        ))}
      </ul>
      <div className="hero-actions">
        <ProjectAction href={project.actionHref} label={project.actionLabel} variant="primary" />
        {project.secondaryHref && project.secondaryLabel ? (
          <ProjectAction href={project.secondaryHref} label={project.secondaryLabel} variant="ghost" />
        ) : null}
      </div>
    </article>
  );
}

export function ProjectsPage() {
  const websiteContent = useWebsiteContent();
  const projectShowcase = websiteContent.projectShowcase;
  const proofHighlights = websiteContent.proofHighlights;

  usePageMeta({
    title: "Projects | Prismtek",
    description:
      "See the main Prismtek projects, including Buddy Chat, Pixel Studio, Prismtek Apps, current games, BeMore, and the arcade platform.",
    path: "/projects/"
  });

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Current project map</span>
        <div className="hero-grid">
          <div>
            <h1>What Prismtek is building now</h1>
            <p className="hero-copy">
              Prismtek now has a clearer product story: Buddy Chat for help, Pixel Studio for
              creation, Prismtek Apps for runnable products, and a growing arcade/game platform
              with honest platform-readiness status.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/prism-agent/">
                Chat with Buddy
              </Link>
              <Link className="button secondary" to="/arcade-games/">
                Browse the arcade
              </Link>
              <Link className="button ghost" to="/downloads/">
                View resources
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>How to read this page</h2>
            <p className="body-copy">
              This page keeps the visual shell intact and updates the facts. It shows what is live,
              what is playable, what has source or packaging paths, and what still needs real release
              artifacts before the site claims it is downloadable.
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

      <section className="home-grid" aria-label="Current Prismtek projects">
        {currentProjectLanes.map((project) => (
          <CurrentProjectCard key={project.id} project={project} />
        ))}
      </section>

      <section className="home-grid" aria-label="Platform and migration lanes">
        {platformProjectLanes.map((project) => (
          <CurrentProjectCard key={project.id} project={project} />
        ))}
      </section>

      <section className="highlights-grid">
        {proofHighlights.map((item) => (
          <article className="highlight-card" key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </article>
        ))}
      </section>

      <section className="home-grid">
        {projectShowcase.map((project) => (
          <article className="panel compact span-6" key={project.title}>
            <span className="eyebrow">{project.eyebrow}</span>
            <h2 className="section-title">{project.title}</h2>
            <p className="section-body">{project.body}</p>
            <ul className="bullet-list">
              {project.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
            <div className="hero-actions">
              {isExternal(project.primaryHref) ? (
                <a className="button primary" href={project.primaryHref} target="_blank" rel="noreferrer">
                  {project.primaryLabel}
                </a>
              ) : (
                <Link className="button primary" to={project.primaryHref}>
                  {project.primaryLabel}
                </Link>
              )}
              {project.secondaryHref && project.secondaryLabel ? (
                isExternal(project.secondaryHref) ? (
                  <a className="button ghost" href={project.secondaryHref} target="_blank" rel="noreferrer">
                    {project.secondaryLabel}
                  </a>
                ) : (
                  <Link className="button ghost" to={project.secondaryHref}>
                    {project.secondaryLabel}
                  </Link>
                )
              ) : null}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
