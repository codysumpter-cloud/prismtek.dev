import { Link } from "react-router-dom";
import { usePageMeta } from "./liveShared";
import { useWebsiteContent } from "./websiteContent";

function isExternal(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

export function ServicesPage() {
  const websiteContent = useWebsiteContent();
  const proofHighlights = websiteContent.proofHighlights;
  const serviceOfferings = websiteContent.serviceOfferings;

  usePageMeta({
    title: "Services | Prismtek",
    description:
      "Prismtek offers browser-product work, Pixel Studio and site improvements, practical home-tech help, and a clear handoff into AutoMindLab for separate enterprise delivery.",
    path: "/services/"
  });

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Services and delivery</span>
        <div className="hero-grid">
          <div>
            <h1>Practical product, creative, and consulting work.</h1>
            <p className="hero-copy">
              Prismtek focuses on useful browser experiences, creative tools, and practical support
              that can keep improving after launch. When the work moves into a bigger enterprise
              engagement, AutoMindLab is the separate partner-facing lane for that scope.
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
            <h2>What to expect</h2>
            <p className="body-copy">
              Clear communication, maintainable implementation choices, and public-facing work that
              says only what the product can actually support today.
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
            Discovery starts with the real product, site, or workflow problem instead of a vague
            promise. From there the work narrows to the smallest changes that make the experience
            clearer, more trustworthy, and easier to maintain.
          </p>
          <p>
            If the request grows beyond the public Prismtek lane, we will say that clearly and hand
            it off into the separate AutoMindLab enterprise path.
          </p>
        </div>
        <div className="hero-actions">
          <Link className="button primary" to="/contact-me/">
            Contact Prismtek
          </Link>
          <Link className="button ghost" to="/my-account/">
            Open My Account
          </Link>
        </div>
      </section>
    </div>
  );
}
