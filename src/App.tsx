import { useEffect, useMemo, useState } from "react";
import {
  BrowserRouter,
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useSearchParams
} from "react-router-dom";
import { gameLibrary, type Action, type Highlight, type Section } from "./siteData";
import { currentProjectLanes, shippedFeatureHighlights } from "./currentProjectData";
import { CommunityCenterPage } from "./CommunityCenterPage";
import { ArcadeGamesPage } from "./ArcadeGamesPage"; // TODO: consider renaming component to PrismcadeGamesPage in follow-up
import { BuilderStudioPage } from "./BuilderStudioPage";
import { BuilderStudioOperatorPanel } from "./BuilderStudioOperatorPanel";
import { ContactPage } from "./ContactPage";
import { DownloadsPage } from "./DownloadsPage";
import { MemoryWallPage } from "./MemoryWallPage";
import { MissionControlPage } from "./MissionControlPage";
import { MyAccountPage } from "./MyAccountPage";
import { PixelStudioPage } from "./PixelStudioPage";
import { PlayGamePage } from "./PlayGamePage";
import { BuddyChatPage } from "./BuddyChatPage";
import { ProjectsPage } from "./ProjectsPage";
import { SchoolSafePage } from "./SchoolSafePage";
import { ServicesPage } from "./ServicesPage";
import { ArcadeProvider } from "./arcade/context";
import { getGameRoute } from "./gamePlatform";
import {
  createSiteBuilderCssVars,
  getDefaultSiteBuilderDraft,
  normalizeSiteBuilderDraft,
  SITE_BUILDER_API_PATH,
  type SiteBuilderApiPayload,
  type SiteBuilderDraft
} from "./siteBuilder";
import { usePageMeta } from "./liveShared";
import { useWebsiteContent } from "./websiteContent";
import "./styles.css";

const logoPath = "/wp-content/uploads/2026/03/prismtek-logo-alpha-1.webp";

const DEFAULT_HOME_HERO = {
  eyebrow: "Prismtek current build",
  title: "Buddy Chat, Pixel Studio, Prismtek Apps, and playable game projects.",
  description:
    "Prismtek is the public home for Buddy Chat with BMO, Pixel Studio, the browser arcade, Prismtek Apps, and the current game/platform work. The look stays familiar; the information now reflects what is actually built.",
  primaryLabel: "Open Buddy Chat",
  primaryHref: "/prism-agent/",
  secondaryLabel: "Open Pixel Studio",
  secondaryHref: "/pixel-studio/",
  ghostLabel: "See current projects",
  ghostHref: "/projects/"
};

const DEFAULT_HOME_SECTIONS = {
  featuredGamesTitle: "Current Prismtek work",
  featuredGamesBody:
    "Start with the live Buddy Chat and Pixel Studio routes, then jump into Prismtek Apps and the playable game lanes that are being packaged across platforms.",
  missionControlTitle: "Accounts, community, downloads, and release receipts",
  missionControlBody:
    "The site now separates live public features, playable prototypes, source-backed work, package-pending games, and operator-only tools so visitors can trust what they are seeing."
};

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

function normalizeHomeHero(draft: SiteBuilderDraft["hero"]) {
  const combined = `${draft.eyebrow} ${draft.title} ${draft.description}`.toLowerCase();
  const looksLegacy =
    combined.includes("automindlab") ||
    combined.includes("operator-grade ai") ||
    !combined.includes("buddy");

  return looksLegacy
    ? {
        ...draft,
        ...DEFAULT_HOME_HERO
      }
    : draft;
}

function normalizeHomeSections(draft: SiteBuilderDraft["sections"]) {
  const missionCombined = `${draft.missionControlTitle} ${draft.missionControlBody}`.toLowerCase();
  const missionLooksLegacy =
    missionCombined.includes("mission control") || missionCombined.includes("builder studio");

  return {
    featuredGamesTitle: draft.featuredGamesTitle || DEFAULT_HOME_SECTIONS.featuredGamesTitle,
    featuredGamesBody: draft.featuredGamesBody || DEFAULT_HOME_SECTIONS.featuredGamesBody,
    missionControlTitle: missionLooksLegacy
      ? DEFAULT_HOME_SECTIONS.missionControlTitle
      : draft.missionControlTitle || DEFAULT_HOME_SECTIONS.missionControlTitle,
    missionControlBody: missionLooksLegacy
      ? DEFAULT_HOME_SECTIONS.missionControlBody
      : draft.missionControlBody || DEFAULT_HOME_SECTIONS.missionControlBody
  };
}

function HomePage({ builderDraft }: { builderDraft: SiteBuilderDraft }) {
  usePageMeta({
    title: "Prismtek | Buddy Chat, Pixel Studio, games, and creative tools",
    description:
      "Prismtek is the home for Buddy Chat with BMO, Pixel Studio, Prismtek Apps, browser arcade games, community spaces, and current game/platform projects.",
    path: "/"
  });
  const hero = normalizeHomeHero(builderDraft.hero);
  const sections = normalizeHomeSections(builderDraft.sections);
  const featuredProjects = currentProjectLanes.slice(0, 6);

  return (
    <div className="route-stack">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="eyebrow">{hero.eyebrow}</span>
            <h1>{hero.title}</h1>
            <p className="hero-copy">{hero.description}</p>
            <div className="hero-actions">
              <ActionLink action={{ label: hero.primaryLabel, href: hero.primaryHref, variant: "primary" }} />
              <ActionLink action={{ label: hero.secondaryLabel, href: hero.secondaryHref, variant: "secondary" }} />
              <ActionLink action={{ label: hero.ghostLabel, href: hero.ghostHref, variant: "ghost" }} />
            </div>
            <div className="status-chip-row">
              <span className="status-chip muted">Buddy Chat</span>
              <span className="status-chip muted">Pixel Studio</span>
              <span className="status-chip muted">Prismtek Apps</span>
              <span className="status-chip muted">Playable game lanes</span>
            </div>
          </div>
          <div className="hero-card">
            <h2>Start here</h2>
            <div className="quick-links">
              <Link className="pill-link" to="/prism-agent/">
                Open Buddy Chat
              </Link>
              <Link className="pill-link" to="/pixel-studio/">
                Open Pixel Studio
              </Link>
              <Link className="pill-link" to="/prismcade-games/">
                Play Prismcade
              </Link>
              <Link className="pill-link" to="/projects/">
                Current Projects
              </Link>
              <Link className="pill-link" to="/downloads/">
                Downloads
              </Link>
              <Link className="pill-link" to="/school-safe/">
                Safety & Schools
              </Link>
            </div>
            <p className="body-copy">
              Buddy Chat is the public assistant lane. BMO is the visible companion voice inside that chat.
            </p>
            <p className="body-copy">
              Pixel Studio, Memory Wall, the arcade, and Prismtek Apps now share one current-project story.
            </p>
            <p className="body-copy">{builderDraft.contact.cta}</p>
          </div>
        </div>
      </section>

      <section className="panel compact">
        <div className="game-grid-top">
          <div>
            <h2 className="section-title">{sections.featuredGamesTitle}</h2>
            <p className="section-body">{sections.featuredGamesBody}</p>
          </div>
          <Link className="button ghost compact" to="/projects/">
            See every lane
          </Link>
        </div>
        <div className="downloads-guide-grid">
          {featuredProjects.map((project) => (
            <article className="download-guide-card" key={project.id}>
              <span className="eyebrow">{project.eyebrow}</span>
              <h3>{project.title}</h3>
              <p>{project.summary}</p>
              <div className="status-chip-row">
                <span className="status-chip muted">{project.status}</span>
              </div>
              <ul className="bullet-list compact">
                {project.bullets.slice(0, 3).map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
              <div className="hero-actions">
                <ActionLink action={{ label: project.actionLabel, href: project.actionHref, variant: "primary" }} />
                {project.secondaryHref && project.secondaryLabel ? (
                  <ActionLink action={{ label: project.secondaryLabel, href: project.secondaryHref, variant: "ghost" }} />
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="home-grid">
        <article className="panel compact span-6">
          <h2 className="section-title">Shipped features worth showing off</h2>
          <p className="section-body">
            The site should lead with the features already built instead of hiding them behind old project wording.
          </p>
          <ul className="bullet-list">
            {shippedFeatureHighlights.map((item) => (
              <li key={item.title}>
                <strong>{item.title}</strong> — {item.body}
              </li>
            ))}
          </ul>
        </article>

        <article className="panel compact span-6">
          <h2 className="section-title">{sections.missionControlTitle}</h2>
          <p className="section-body">{sections.missionControlBody}</p>
          <div className="action-row">
            <ActionLink action={{ label: "Open Buddy Chat", href: "/prism-agent/", variant: "primary" }} />
            <ActionLink action={{ label: "Read updates", href: "/build-log/", variant: "secondary" }} />
            <ActionLink action={{ label: "Contact Prismtek", href: "/contact-me/", variant: "ghost" }} />
          </div>
        </article>
      </section>
    </div>
  );
}

function GenericRoutePage({ routeKey }: { routeKey: string }) {
  const websiteContent = useWebsiteContent();
  const content = websiteContent.routeContent[routeKey];
  usePageMeta({
    title: content ? `${content.title} | Prismtek` : "Prismtek",
    description: content?.description,
    path: routeKey
  });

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
            <h2>What you&apos;ll find here</h2>
            <p className="body-copy">
              This page is part of the public Prismtek site. It explains the feature, shows the useful next step, and keeps scope clear.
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
  const match = useMemo(() => gameLibrary.find((game) => game.slug === gameSlug) ?? null, [gameSlug]);

  return <Navigate replace to={match ? getGameRoute(match.slug) : "/arcade-games/"} />;
}

function NotFoundPage() {
  usePageMeta({
    title: "Not Found | Prismtek",
    description: "The page you requested is not available on Prismtek.",
    path: "/404",
    robots: "noindex, nofollow"
  });

  return (
    <section className="hero not-found">
      <span className="eyebrow">Route not found</span>
      <h1>That page is not here.</h1>
      <p className="hero-copy">
        Try one of the main Prismtek paths below for Buddy Chat, Pixel Studio, the arcade, or the current project overview.
      </p>
      <div className="hero-actions">
        <Link className="button primary" to="/">
          Back home
        </Link>
        <Link className="button secondary" to="/projects/">
          View projects
        </Link>
        <Link className="button ghost" to="/prism-agent/">
          Open Buddy Chat
        </Link>
      </div>
    </section>
  );
}

function ScrollToTop() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [location.pathname]);

  return null;
}

function Layout({ children }: { children: React.ReactNode }) {
  const websiteContent = useWebsiteContent();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/">
            <img src={logoPath} alt="Prismtek logo" />
            <div>
              <span className="brand-name">Prismtek</span>
              <span className="brand-subtitle">Buddy Chat, Pixel Studio, games, and browser-based creative tools.</span>
            </div>
          </Link>

          <button
            className="mobile-nav-toggle"
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-controls="site-nav"
            aria-label="Toggle navigation"
          >
            MENU
          </button>

          <div className="nav-wrap">
            <nav className="nav" id="site-nav" data-open={mobileOpen} aria-label="Primary">
              {websiteContent.navItems.map((item) => (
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
              Buddy Chat
            </Link>
          </div>
        </div>
      </header>

      <main className="site-main page" id="main-content">
        {children}
      </main>

      <div className="footer-spacer" />

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="footer-title">Prismtek</div>
          <div>
            Prismtek is the public home for Buddy Chat with BMO, Pixel Studio, browser arcade games, community spaces,
            and current Prismtek Apps work. PixelLab / pixellab.ai is separate, and AutoMindLab remains the enterprise lane.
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
          <Route path="/prismcade-games" element={<ArcadeGamesPage />} />
          <Route path="/pixel-studio" element={<PixelStudioPage />} />
          <Route path="/community-center" element={<CommunityCenterPage />} />
          <Route path="/memory-wall" element={<MemoryWallPage />} />
          <Route path="/mission-control-web" element={<MissionControlPage />} />
          <Route path="/builder-studio" element={<><BuilderStudioOperatorPanel /><BuilderStudioPage /></>} />
          <Route path="/prism-creatures" element={<GenericRoutePage routeKey="/prism-creatures" />} />
          <Route path="/my-account" element={<MyAccountPage />} />
          <Route path="/school-safe" element={<SchoolSafePage />} />
          <Route path="/student-safety" element={<GenericRoutePage routeKey="/student-safety" />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/downloads" element={<DownloadsPage />} />
          <Route path="/links" element={<Navigate replace to="/downloads/" />} />
          <Route path="/contact-me" element={<ContactPage />} />
          <Route path="/build-log" element={<GenericRoutePage routeKey="/build-log" />} />
          <Route path="/prism-agent" element={<BuddyChatPage />} />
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
      <ArcadeProvider>
        <RoutedApp builderDraft={builderDraft} />
      </ArcadeProvider>
    </BrowserRouter>
  );
}
