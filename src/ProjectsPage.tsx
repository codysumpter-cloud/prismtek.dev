import { Link } from "react-router-dom";
import { projectShowcase, proofHighlights } from "./siteData";
import { useDocumentTitle } from "./liveShared";

function isExternal(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

export function ProjectsPage() {
  useDocumentTitle("Projects | Prismtek");

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Projects with real owner paths</span>
        <div className="hero-grid">
          <div>
            <h1>Prismtek and AutoMindLab projects</h1>
            <p className="hero-copy">
              These are the active lanes behind the public site: the Prismtek consumer experience,
              the BMO operator stack, the AutoMindLab enterprise runtime, and the FLOWCOMMANDER
              vertical platform. They live in different repos and domains on purpose because each
              one owns a different part of the system, and Prismtek's personal consulting lane
              stays separate from the partner-facing AutoMindLab enterprise lane that Cody and
              Taylor are building together.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/services/">
                See services
              </Link>
              <a className="button secondary" href="https://automindlab.tech/" target="_blank" rel="noreferrer">
                AutoMindLab domain
              </a>
              <Link className="button ghost" to="/contact-me/">
                Contact Prismtek
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>Why this matters</h2>
            <p className="body-copy">
              Serious product and enterprise work breaks when nobody knows which repo owns what.
              Prismtek now tells the truth: public UX, local operator tooling, and enterprise
              runtime contracts all have explicit homes, and the partner domain is visible without
              exposing private implementation repos or erasing Taylor's role in AutoMindLab.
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
