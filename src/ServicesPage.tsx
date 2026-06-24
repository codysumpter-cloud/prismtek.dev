import { Link } from "react-router-dom";
import { shippedFeatureHighlights } from "./currentProjectData";
import { usePageMeta } from "./liveShared";

type ServiceLane = {
  eyebrow: string;
  title: string;
  body: string;
  bullets: string[];
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel?: string;
  secondaryHref?: string;
};

const serviceLanes: ServiceLane[] = [
  {
    eyebrow: "Product and web apps",
    title: "Browser-native product work",
    body:
      "React, Cloudflare Pages/Functions, account-aware routes, public product shells, and practical UI cleanup rooted in real usage.",
    bullets: [
      "Website revamps that preserve visual identity while fixing information architecture",
      "Route, metadata, and content systems that stay maintainable",
      "Cloudflare/API-backed features with clear degraded-state messaging"
    ],
    primaryLabel: "Start a product conversation",
    primaryHref: "/contact-me/"
  },
  {
    eyebrow: "Games and creative tools",
    title: "Game, arcade, and Pixel Studio support",
    body:
      "Prismtek can help shape browser-first games, pixel-art tools, creator workflows, platform-readiness pages, and release-status receipts.",
    bullets: [
      "Pixel Studio style workflows, imports, exports, and publishing loops",
      "Arcade/game hub UX, controls, leaderboards, and platform labels",
      "Download/readiness documentation for web, desktop, handheld, and package targets"
    ],
    primaryLabel: "Talk about games",
    primaryHref: "/contact-me/",
    secondaryLabel: "See current projects",
    secondaryHref: "/projects/"
  },
  {
    eyebrow: "Buddy workflows",
    title: "Buddy Chat workflow design",
    body:
      "The public Buddy Chat route proves the direction: practical chat UX, clear public/private boundaries, starter prompts, and support lanes that explain themselves.",
    bullets: [
      "Buddy/BMO positioning and profile docs",
      "Operator vs public route boundaries",
      "Project instructions, handoffs, and repo-aware workflow design"
    ],
    primaryLabel: "Open Buddy Chat",
    primaryHref: "/prism-agent/",
    secondaryLabel: "Contact Prismtek",
    secondaryHref: "/contact-me/"
  },
  {
    eyebrow: "Separate local lane",
    title: "Home technology consulting",
    body:
      "Practical setup and troubleshooting for homes, creators, and small teams that need useful technology help without a large enterprise process.",
    bullets: [
      "PC/Mac setup, cleanup, and everyday troubleshooting",
      "Home Wi-Fi, peripherals, printers, and smart-home support",
      "Practical guidance for local tools and family-safe device use"
    ],
    primaryLabel: "Ask about local support",
    primaryHref: "/contact-me/"
  }
];

export function ServicesPage() {
  usePageMeta({
    title: "Services | Prismtek",
    description:
      "Prismtek offers browser-product work, game and creative-tool support, Buddy workflow design, practical home-tech help, and a clear handoff into AutoMindLab for enterprise work.",
    path: "/services/"
  });

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Services and delivery</span>
        <div className="hero-grid">
          <div>
            <h1>Build from the things Prismtek already proves.</h1>
            <p className="hero-copy">
              Prismtek focuses on browser products, creative tools, games, Buddy workflows, and practical technology help.
              If the work grows into a larger enterprise engagement, AutoMindLab stays the separate partner-facing lane.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/contact-me/">
                Start a conversation
              </Link>
              <Link className="button secondary" to="/projects/">
                See current projects
              </Link>
              <a className="button ghost" href="https://automindlab.tech/" target="_blank" rel="noreferrer">
                AutoMindLab domain
              </a>
            </div>
          </div>
          <div className="hero-card">
            <h2>What to expect</h2>
            <p className="body-copy">
              Clear communication, maintainable implementation choices, and public-facing work that says what the product can actually support today.
            </p>
            <p className="body-copy">
              Buddy Chat, Pixel Studio, the arcade, Projects, Downloads, and Community pages are now the proof surface.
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

      <section className="home-grid">
        {serviceLanes.map((service) => (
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
              <Link className="button primary" to={service.primaryHref}>
                {service.primaryLabel}
              </Link>
              {service.secondaryHref && service.secondaryLabel ? (
                <Link className="button ghost" to={service.secondaryHref}>
                  {service.secondaryLabel}
                </Link>
              ) : null}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
