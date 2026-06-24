import { Link } from "react-router-dom";
import { usePageMeta } from "./liveShared";
import { useWebsiteContent } from "./websiteContent";

function isExternal(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

export function ProjectsPage() {
  const websiteContent = useWebsiteContent();
  const projectShowcase = websiteContent.projectShowcase;
  const proofHighlights = websiteContent.proofHighlights;

  usePageMeta({
    title: "Projects | Prismtek",
    description:
      "See the main Prismtek projects, including Pixel Studio, the arcade, BMO, and the separate AutoMindLab enterprise lane.",
    path: "/projects/"
  });

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Product overview</span>
        <div className="hero-grid">
          <div>
            <h1>What Prismtek includes</h1>
            <p className="hero-copy">
              Prismtek is more than one page, but it should still read like one product story.
              This overview shows the main public surfaces first, then points to the separate
              external lane when a project belongs with AutoMindLab instead.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/pixel-studio/">
                Open Pixel Studio
              </Link>
              <Link className="button secondary" to="/arcade-games/">
                Browse the arcade
              </Link>
              <Link className="button ghost" to="/contact-me/">
                Contact Prismtek
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>How to read this page</h2>
            <p className="body-copy">
              Start with the public Prismtek products and tools. If a project clearly belongs to a
              separate enterprise engagement, the AutoMindLab section calls that out directly so
              the boundary stays clear.
            </p>
          </div>
        </div>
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
