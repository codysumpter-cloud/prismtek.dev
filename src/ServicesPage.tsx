import { Link } from "react-router-dom";
import { proofHighlights, serviceOfferings } from "./siteData";
import { useDocumentTitle } from "./liveShared";

function isExternal(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

export function ServicesPage() {
  useDocumentTitle("Services | Prismtek");

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Services and delivery</span>
        <div className="hero-grid">
          <div>
            <h1>Operator-grade AI systems, not AI theatre.</h1>
            <p className="hero-copy">
              Prismtek and AutoMindLab focus on durable delivery: OpenClaw enterprise systems,
              browser-native products, and admin/operator surfaces that are secure, reviewable, and
              maintainable after launch. AutoMindLab is the partner venture Cody and Taylor are
              building together, and it is credited that way throughout the enterprise lane.
              Prismtek also keeps a separate professional home-tech consulting lane for personal
              and local service work. The goal is not to look impressive in a demo. The goal is to
              keep working when teams, households, and real operators depend on it.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/contact-me/">
                Start a conversation
              </Link>
              <a className="button secondary" href="https://automindlab.tech/" target="_blank" rel="noreferrer">
                AutoMindLab domain
              </a>
              <Link className="button ghost" to="/projects/">
                See the work
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>What "best in the business" means here</h2>
            <p className="body-copy">
              Clear owner paths, contract-backed systems, admin-only operator surfaces, continuity
              across repos and runtimes, and a product experience that is actually pleasant to use.
            </p>
            <p className="body-copy">
              That is the standard the stack is being built toward, and these services map directly
              to the public repos, private delivery lanes, and live runtime surfaces that already
              exist.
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
        {serviceOfferings.map((service) => (
          <article className="panel compact span-6" key={service.title}>
            <span className="eyebrow">{service.eyebrow}</span>
            <h2 className="section-title">{service.title}</h2>
            <p className="section-body">{service.body}</p>
            <ul className="bullet-list">
              {service.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
            <div className="hero-actions">
              {isExternal(service.primaryHref) ? (
                <a className="button primary" href={service.primaryHref} target="_blank" rel="noreferrer">
                  {service.primaryLabel}
                </a>
              ) : (
                <Link className="button primary" to={service.primaryHref}>
                  {service.primaryLabel}
                </Link>
              )}
              {service.secondaryHref && service.secondaryLabel ? (
                isExternal(service.secondaryHref) ? (
                  <a className="button ghost" href={service.secondaryHref} target="_blank" rel="noreferrer">
                    {service.secondaryLabel}
                  </a>
                ) : (
                  <Link className="button ghost" to={service.secondaryHref}>
                    {service.secondaryLabel}
                  </Link>
                )
              ) : null}
            </div>
          </article>
        ))}
      </section>

      <section className="panel">
        <h2 className="section-title">Delivery model</h2>
        <div className="section-body">
          <p>
            Discovery starts with a real repo and runtime audit, not a pitch deck. From there we
            define owner paths, harden the automation surface, establish admin/operator boundaries,
            and move into product delivery with proof-backed validation gates.
          </p>
          <p>
            That is how Prismtek bridges the gap from "cool AI concept" to a system businesses can
            trust to operate.
          </p>
        </div>
        <div className="hero-actions">
          <Link className="button primary" to="/contact-me/">
            Book enterprise intake
          </Link>
          <Link className="button ghost" to="/my-account/">
            Open My Account
          </Link>
        </div>
      </section>
    </div>
  );
}
