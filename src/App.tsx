import { useEffect, useMemo, useState } from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useSearchParams
} from "react-router-dom";
import {
  featuredGames,
  gameLibrary,
  homeBuildingBullets,
  homeConsultationBullets,
  navItems,
  routeContent,
  type Action,
  type Game,
  type Highlight,
  type Section
} from "./siteData";
import { CommunityCenterPage } from "./CommunityCenterPage";
import { ArcadeGamesPage } from "./ArcadeGamesPage";
import { BuilderStudioPage } from "./BuilderStudioPage";
import { ContactPage } from "./ContactPage";
import { DownloadsPage } from "./DownloadsPage";
import { LinksPage } from "./LinksPage";
import { MemoryWallPage } from "./MemoryWallPage";
import { MissionControlPage } from "./MissionControlPage";
import { MyAccountPage } from "./MyAccountPage";
import { PixelStudioPage } from "./PixelStudioPage";
import { PlayGamePage } from "./PlayGamePage";
import { PrismAgentPage } from "./PrismAgentPage";
import { ProjectsPage } from "./ProjectsPage";
import { SchoolSafePage } from "./SchoolSafePage";
import { ServicesPage } from "./ServicesPage";
import { getGameRoute } from "./gamePlatform";
import {
  createSiteBuilderCssVars,
  getDefaultSiteBuilderDraft,
  normalizeSiteBuilderDraft,
  SITE_BUILDER_API_PATH,
  type SiteBuilderApiPayload,
  type SiteBuilderDraft
} from "./siteBuilder";
import "./styles.css";

const logoPath = "/wp-content/uploads/2026/03/prismtek-logo-alpha-1.webp";

function isExternalLink(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

function isProductionHost() {
  if (typeof window === "undefined") {
    return false;
  }

  return window.location.hostname === "prismtek.dev" || window.location.hostname === "www.prismtek.dev";
}

function resolveSiteHref(href: string) {
  if (!isProductionHost() && href === "/mission-control/") {
    return "https://prismtek.dev/mission-control/";
  }

  return href;
}

function ActionLink({ action }: { action: Action }) {
  const href = resolveSiteHref(action.href);
  const className = `button ${action.variant ?? "secondary"}`;
  if (isExternalLink(href) || href.endsWith(".zip")) {
    return (
      <a className={className} href={href} target="_blank" rel="noreferrer">
        {action.label}
      </a>
    );
  }

  return (
    <Link className={className} to={href}>
      {action.label}
    </Link>
  );
}

function SectionCard({ title, body, bullets }: Section) {
  return (
    <article className="panel">
      <h3 className="section-title">{title}</h3>
      <div className="section-body">
        {body.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      {bullets ? (
        <ul className="bullet-list">
          {bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

function HighlightGrid({ items }: { items: Highlight[] }) {
  return (
    <section className="highlights-grid">
      {items.map((item) => (
        <article className="highlight-card" key={item.title}>
          <h3>{item.title}</h3>
          <p>{item.body}</p>
        </article>
      ))}
    </section>
  );
}

function HomePage({ builderDraft }: { builderDraft: SiteBuilderDraft }) {
  useDocumentTitle("Prismtek");

  return (
    <div className="route-stack">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="eyebrow">{builderDraft.hero.eyebrow}</span>
            <h1>{builderDraft.hero.title}</h1>
            <p className="hero-copy">{builderDraft.hero.description}</p>
            <div className="hero-actions">
              <ActionLink action={{ label: builderDraft.hero.primaryLabel, href: builderDraft.hero.primaryHref, variant: "primary" }} />
              <ActionLink action={{ label: builderDraft.hero.secondaryLabel, href: builderDraft.hero.secondaryHref, variant: "secondary" }} />
              <ActionLink action={{ label: builderDraft.hero.ghostLabel, href: builderDraft.hero.ghostHref, variant: "ghost" }} />
            </div>
          </div>
          <div className="hero-card">
            <h2>Quick start</h2>
            <div className="quick-links">
              <Link className="pill-link" to="/arcade-games/">
                Open Arcade Games
              </Link>
              <Link className="pill-link" to="/pixel-studio/">
                Open Pixel Studio
              </Link>
              <Link className="pill-link" to="/my-account/">
                Open My Account
              </Link>
              <Link className="pill-link" to="/projects/">
                View Projects
              </Link>
              <Link className="pill-link" to="/downloads/">
                Downloads
              </Link>
            </div>
            <p className="body-copy">
              The site is now intentionally split: public React routes live here, while the
              authenticated runtime still stays behind the existing mission-control and account
              owner paths.
            </p>
            <p className="body-copy">{builderDraft.contact.cta}</p>
          </div>
        </div>
      </section>

      <section className="home-grid">
        <article className="panel compact span-6">
          <h2 className="section-title">{builderDraft.sections.featuredGamesTitle}</h2>
          <p className="section-body">{builderDraft.sections.featuredGamesBody}</p>
          <div className="game-chip-list">
            {featuredGames.map((game) => (
              <Link className="game-chip" to={getGameRoute(game.slug)} key={game.slug}>
                {game.name}
              </Link>
            ))}
          </div>
        </article>

        <article className="panel compact span-6">
          <h2 className="section-title">Services and delivery</h2>
          <p className="section-body">
            Prismtek now uses the public site to explain the real delivery lanes behind the stack:
            home-tech consulting, browser-native products, enterprise OpenClaw systems, and
            maintainable operator tooling.
          </p>
          <ul className="bullet-list">
            {homeConsultationBullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        </article>

        <article className="panel compact span-6">
          <h2 className="section-title">What I'm Building</h2>
          <p className="section-body">
            The goal is still the same: make the web feel playful again while shipping tools people
            can actually use every day, and back them with systems businesses can trust.
          </p>
          <ul className="bullet-list">
            {homeBuildingBullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        </article>

        <article className="panel compact span-6">
          <h2 className="section-title">{builderDraft.sections.missionControlTitle}</h2>
          <p className="section-body">{builderDraft.sections.missionControlBody}</p>
          <div className="action-row">
            <ActionLink action={{ label: "Open My Account", href: "/my-account/", variant: "primary" }} />
            <ActionLink action={{ label: "Prism Agent status", href: "/prism-agent/", variant: "secondary" }} />
            <ActionLink action={{ label: "Contact Prismtek", href: "/contact-me/", variant: "ghost" }} />
          </div>
        </article>
      </section>
    </div>
  );
}

function GenericRoutePage({ routeKey }: { routeKey: string }) {
  const content = routeContent[routeKey];
  useDocumentTitle(content ? `${content.title} | Prismtek` : "Prismtek");

  if (!content) {
    return <NotFoundPage />;
  }

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">{content.eyebrow}</span>
        <div className="hero-grid">
          <div>
            <h1>{content.title}</h1>
            <p className="hero-copy">{content.description}</p>
            <div className="hero-actions">
              {content.actions.map((action) => (
                <ActionLink action={action} key={`${content.title}-${action.label}`} />
              ))}
            </div>
          </div>
          <div className="hero-card">
            <h2>Why this route matters</h2>
            <p className="body-copy">
              This page now belongs to the React site instead of the export archive. The content is
              public, readable, and connected to the real runtime owner paths that still matter.
            </p>
          </div>
        </div>
      </section>

      <HighlightGrid items={content.highlights} />

      <section className="sections-grid">
        {content.sections.map((section) => (
          <SectionCard key={section.title} {...section} />
        ))}
      </section>
    </div>
  );
}

function PixelArcadeAliasPage() {
  const [searchParams] = useSearchParams();
  const gameSlug = searchParams.get("game");
  const match = useMemo(
    () => gameLibrary.find((game) => game.slug === gameSlug) ?? null,
    [gameSlug]
  );

  useEffect(() => {
    if (match) {
      window.location.replace(getGameRoute(match.slug));
    }
  }, [match]);

  useDocumentTitle("Pixel Arcade | Prismtek");

  return (
    <section className="hero">
      <span className="eyebrow">Route alias preserved</span>
      <h1>Pixel Arcade</h1>
      <p className="hero-copy">
        {match
          ? `Redirecting to ${match.name}...`
          : "The old pixel-arcade route now forwards into the preserved legacy game builds when a game slug is supplied."}
      </p>
      <div className="hero-actions">
        {match ? (
          <Link className="button primary" to={getGameRoute(match.slug)}>
            Open {match.name}
          </Link>
        ) : null}
        <Link className="button secondary" to="/downloads/">
          Browse downloads
        </Link>
        <Link className="button ghost" to="/arcade-games/">
          Back to arcade games
        </Link>
      </div>
    </section>
  );
}

function NotFoundPage() {
  useDocumentTitle("Not Found | Prismtek");

  return (
    <section className="hero not-found">
      <span className="eyebrow">Route not found</span>
      <h1>That page is not here.</h1>
      <p className="hero-copy">
        The React migration keeps the important public routes live, but this path does not map to a
        current Prismtek page.
      </p>
      <div className="hero-actions">
        <Link className="button primary" to="/">
          Back home
        </Link>
        <Link className="button secondary" to="/projects/">
          View projects
        </Link>
        <Link className="button ghost" to="/prism-agent/">
          Open Prism Agent
        </Link>
      </div>
    </section>
  );
}

function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}

function ScrollToTop() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [location.pathname]);

  return null;
}

function Layout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/">
            <img src={logoPath} alt="Prismtek logo" />
            <div>
              <span className="brand-name">Prismtek</span>
              <span className="brand-subtitle">Playful systems. Real operator paths.</span>
            </div>
          </Link>

          <button
            className="mobile-nav-toggle"
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-controls="site-nav"
          >
            MENU
          </button>

          <div className="nav-wrap">
            <nav className="nav" id="site-nav" data-open={mobileOpen}>
              {navItems.map((item) => (
                <NavLink className="nav-link" end={item.href === "/"} key={item.href} to={item.href}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="header-actions">
            <Link className="button ghost" to="/my-account/">
              My Account
            </Link>
            <Link className="button primary" to="/prism-agent/">
              Open BMO
            </Link>
          </div>
        </div>
      </header>

      <main className="site-main page">{children}</main>

      <div className="footer-spacer" />

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="footer-title">Prismtek</div>
          <div>
            React front end on Cloudflare Pages with BMO, accounts, and admin-only Mission
            Control. Prismtek handles the public product and personal consulting lanes, while
            AutoMindLab carries the partner-facing enterprise delivery lane Cody and Taylor are
            building together.
          </div>
          <div>Copyright © 2026 Prismtek.</div>
        </div>
      </footer>
    </div>
  );
}

function RoutedApp({ builderDraft }: { builderDraft: SiteBuilderDraft }) {
  return (
    <>
      <ScrollToTop />
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage builderDraft={builderDraft} />} />
          <Route path="/arcade-games" element={<ArcadeGamesPage />} />
          <Route path="/pixel-studio" element={<PixelStudioPage />} />
          <Route path="/community-center" element={<CommunityCenterPage />} />
          <Route path="/memory-wall" element={<MemoryWallPage />} />
          <Route path="/mission-control-web" element={<MissionControlPage />} />
          <Route path="/builder-studio" element={<BuilderStudioPage />} />
          <Route path="/prism-creatures" element={<GenericRoutePage routeKey="/prism-creatures" />} />
          <Route path="/my-account" element={<MyAccountPage />} />
          <Route path="/school-safe" element={<SchoolSafePage />} />
          <Route path="/student-safety" element={<GenericRoutePage routeKey="/student-safety" />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/downloads" element={<DownloadsPage />} />
          <Route path="/links" element={<LinksPage />} />
          <Route path="/contact-me" element={<ContactPage />} />
          <Route path="/build-log" element={<GenericRoutePage routeKey="/build-log" />} />
          <Route path="/prism-agent" element={<PrismAgentPage />} />
          <Route path="/pixel-arcade" element={<PixelArcadeAliasPage />} />
          <Route path="/play/:slug" element={<PlayGamePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Layout>
    </>
  );
}

export default function App() {
  const [builderDraft, setBuilderDraft] = useState<SiteBuilderDraft>(() => getDefaultSiteBuilderDraft());

  useEffect(() => {
    let cancelled = false;

    async function loadBuilderDraft() {
      try {
        const response = await fetch(SITE_BUILDER_API_PATH, {
          headers: {
            accept: "application/json"
          }
        });
        if (!response.ok) {
          throw new Error(`Builder draft request failed with HTTP ${response.status}`);
        }

        const payload = (await response.json()) as SiteBuilderApiPayload;
        if (!cancelled) {
          setBuilderDraft(normalizeSiteBuilderDraft(payload.draft));
        }
      } catch {
        if (!cancelled) {
          setBuilderDraft(getDefaultSiteBuilderDraft());
        }
      }
    }

    void loadBuilderDraft();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    const root = document.documentElement;
    const vars = createSiteBuilderCssVars(builderDraft);
    for (const [key, value] of Object.entries(vars)) {
      root.style.setProperty(key, value);
    }
  }, [builderDraft]);

  return (
    <BrowserRouter>
      <RoutedApp builderDraft={builderDraft} />
    </BrowserRouter>
  );
}

