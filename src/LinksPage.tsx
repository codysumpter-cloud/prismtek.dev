import { Link } from "react-router-dom";
import { linkSurfaces } from "./distributionData";
import { useDocumentTitle } from "./liveShared";

function isExternal(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

export function LinksPage() {
  useDocumentTitle("Links | Prismtek");

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">GitHub and public routes</span>
        <div className="hero-grid">
          <div>
            <h1>Links</h1>
            <p className="hero-copy">
              This directory now points directly at the real GitHub and public-web owner paths:
              the public BMO stack, the OpenClaw runtime repo, the AutoMindLab org, the live HTML
              app, and the enterprise contact lane. AutoMindLab is the shared venture Cody and
              Taylor are building together. Private repos and operator-only surfaces are
              intentionally not linked here.
            </p>
            <div className="hero-actions">
              <a className="button primary" href="https://github.com/codysumpter-cloud/bmo-stack" target="_blank" rel="noreferrer">
                Open bmo-stack
              </a>
              <a className="button secondary" href="https://github.com/codysumpter-cloud/openclaw" target="_blank" rel="noreferrer">
                Open openclaw
              </a>
              <Link className="button ghost" to="/contact-me/">
                Contact Prismtek
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>What stays off this page</h2>
            <p className="body-copy">
              Private enterprise repos, personal continuity state, Mission Control internals, and
              admin-only Builder Studio surfaces do not belong in the public links directory.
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
