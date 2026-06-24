import { Link } from "react-router-dom";
import { linkSurfaces } from "./distributionData";
import { usePageMeta } from "./liveShared";

function isExternal(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

export function LinksPage() {
  usePageMeta({
    title: "Source & Links | Prismtek",
    description:
      "Browse the public Prismtek source links, repos, partner surfaces, and reference destinations connected to the current site.",
    path: "/links/"
  });

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Public source and reference links</span>
        <div className="hero-grid">
          <div>
            <h1>Source &amp; links</h1>
            <p className="hero-copy">
              Use this page when you want the public source behind Prismtek, the connected repos,
              or the separate external surfaces that support the broader product story. Private
              admin tools and private enterprise repos are intentionally not listed here.
            </p>
            <div className="hero-actions">
              <a className="button primary" href="https://github.com/codysumpter-cloud/prismtek-site" target="_blank" rel="noreferrer">
                Open prismtek-site
              </a>
              <a className="button secondary" href="https://github.com/codysumpter-cloud/bmo-stack" target="_blank" rel="noreferrer">
                Open bmo-stack
              </a>
              <Link className="button ghost" to="/contact-me/">
                Contact Prismtek
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>What stays off this page</h2>
            <p className="body-copy">
              Private enterprise repos, personal continuity state, and admin-only tools do not
              belong in the public links directory.
            </p>
          </div>
        </div>
      </section>

      <section className="links-grid">
        {linkSurfaces.map((surface) => (
          <article className="info-card" key={surface.title}>
            <h3>{surface.title}</h3>
            <p>{surface.body}</p>
            <code className="operator-meta">{surface.meta}</code>
            <div className="hero-actions">
              {isExternal(surface.href) ? (
                <a className="button primary" href={surface.href} target="_blank" rel="noreferrer">
                  {surface.label}
                </a>
              ) : (
                <Link className="button primary" to={surface.href}>
                  {surface.label}
                </Link>
              )}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
