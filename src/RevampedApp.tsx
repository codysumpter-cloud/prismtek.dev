import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation, useSearchParams } from "react-router-dom";
import { ArcadeGamesPage } from "./ArcadeGamesPage";
import { BuilderStudioOperatorPanel } from "./BuilderStudioOperatorPanel";
import { BuilderStudioPage } from "./BuilderStudioPage";
import { BuddyChatPage } from "./BuddyChatPage";
import { CommunityCenterPage } from "./CommunityCenterPage";
import { ContactPage } from "./ContactPage";
import { currentProjectLanes, shippedFeatureHighlights } from "./currentProjectData";
import { DownloadsPage } from "./DownloadsPage";
import { getGameRoute } from "./gamePlatform";
import { usePageMeta } from "./liveShared";
import { MemoryWallPage } from "./MemoryWallPage";
import { MissionControlPage } from "./MissionControlPage";
import { MyAccountPage } from "./MyAccountPage";
import { PixelStudioPage } from "./PixelStudioPage";
import { PlayGamePage } from "./PlayGamePage";
import { ProjectsPage } from "./ProjectsPage";
import { SchoolSafePage } from "./SchoolSafePage";
import { ServicesPage } from "./ServicesPage";
import { gameLibrary } from "./siteData";
import { useWebsiteContent } from "./websiteContent";
import { ArcadeProvider } from "./arcade/context";
import "./styles.css";

const logoPath = "/wp-content/uploads/2026/03/prismtek-logo-alpha-1.webp";
const featuredProjectIds = new Set(["buddy-chat", "pixel-studio", "prismtek-apps", "pixel-fruit-arena"]);
const featuredProjects = currentProjectLanes.filter((project) => featuredProjectIds.has(project.id));

function isExternal(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

function ActionLink({ href, label, variant = "secondary" }: { href: string; label: string; variant?: "primary" | "secondary" | "ghost" }) {
  const className = `button ${variant}`;
  if (isExternal(href)) {
    return <a className={className} href={href} target="_blank" rel="noreferrer">{label}</a>;
  }
  return <Link className={className} to={href}>{label}</Link>;
}

function ScrollToTop() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [location.pathname]);
  return null;
}

function Layout({ children }: { children: ReactNode }) {
  const websiteContent = useWebsiteContent();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/">
            <img src={logoPath} alt="Prismtek logo" />
            <div>
              <span className="brand-name">Prismtek</span>
              <span className="brand-subtitle">Buddy Chat, Pixel Studio, arcade games, and browser-based creative tools.</span>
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
                  {item.href === "/prism-agent/" ? "Buddy Chat" : item.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="header-actions">
            <Link className="button ghost" to="/my-account/">My Account</Link>
            <Link className="button primary" to="/prism-agent/">Buddy Chat</Link>
          </div>
        </div>
      </header>
      <main className="site-main page" id="main-content">{children}</main>
      <div className="footer-spacer" />
      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="footer-title">Prismtek</div>
          <div>Prismtek is the public home for Buddy Chat, Pixel Studio, browser arcade games, community spaces, and practical creative help.</div>
          <div>Copyright © 2026 Prismtek.</div>
        </div>
      </footer>
    </div>
  );
}

function HomePage() {
  usePageMeta({
    title: "Prismtek | Buddy Chat, Pixel Studio, games, and creative tools",
    description: "Prismtek is the home for Buddy Chat, Pixel Studio, browser arcade games, current game prototypes, community spaces, and practical creative tools.",
    path: "/"
  });
  return (
    <div className="route-stack">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="eyebrow">Prismtek project hub</span>
            <h1>Build with Buddy, make pixel art, and play Prismtek games.</h1>
            <p className="hero-copy">Prismtek is the public home for Buddy Chat, Pixel Studio, browser arcade games, current game prototypes, Prismtek Apps, and the BeMore handheld/workbench direction.</p>
            <div className="hero-actions">
              <ActionLink href="/prism-agent/" label="Chat with Buddy" variant="primary" />
              <ActionLink href="/projects/" label="See current projects" />
              <ActionLink href="/pixel-studio/" label="Open Pixel Studio" variant="ghost" />
            </div>
            <div className="status-chip-row">
              <span className="status-chip muted">Buddy Chat</span>
              <span className="status-chip muted">Pixel Studio</span>
              <span className="status-chip muted">Prismtek Apps</span>
              <span className="status-chip muted">Playable games</span>
              <span className="status-chip muted">Platform receipts</span>
            </div>
          </div>
          <div className="hero-card">
            <h2>Start here</h2>
            <div className="quick-links">
              <Link className="pill-link" to="/prism-agent/">Buddy Chat</Link>
              <Link className="pill-link" to="/projects/">Current Projects</Link>
              <Link className="pill-link" to="/pixel-studio/">Pixel Studio</Link>
              <Link className="pill-link" to="/arcade-games/">Arcade Games</Link>
              <Link className="pill-link" to="/downloads/">Resources</Link>
            </div>
            <p className="body-copy">The site now leads with the projects and features that are actually being built instead of burying them behind old labels.</p>
          </div>
        </div>
      </section>

      <section className="highlights-grid">
        {shippedFeatureHighlights.map((item) => <article className="highlight-card" key={item.title}><h3>{item.title}</h3><p>{item.body}</p></article>)}
      </section>

      <section className="home-grid">
        {featuredProjects.map((project) => (
          <article className="panel compact span-6" key={project.id}>
            <div className="capability-head"><span className="eyebrow">{project.eyebrow}</span><span className="status-chip muted">{project.status}</span></div>
            <h2 className="section-title">{project.title}</h2>
            <p className="section-body">{project.summary}</p>
            <ul className="bullet-list compact">{project.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>
            <div className="hero-actions"><ActionLink href={project.actionHref} label={project.actionLabel} variant="primary" />{project.secondaryHref && project.secondaryLabel ? <ActionLink href={project.secondaryHref} label={project.secondaryLabel} variant="ghost" /> : null}</div>
          </article>
        ))}
      </section>
    </div>
  );
}

function GenericRoutePage({ routeKey }: { routeKey: string }) {
  const { routeContent } = useWebsiteContent();
  const content = routeContent[routeKey];
  if (!content) return <NotFoundPage />;
  return (
    <div className="route-stack">
      <section className="hero"><span className="eyebrow">{content.eyebrow}</span><h1>{content.title}</h1><p className="hero-copy">{content.description}</p><div className="hero-actions">{content.actions.map((action) => <ActionLink key={action.label} href={action.href} label={action.label} variant={action.variant} />)}</div></section>
      <section className="highlights-grid">{content.highlights.map((item) => <article className="highlight-card" key={item.title}><h3>{item.title}</h3><p>{item.body}</p></article>)}</section>
      <section className="sections-grid">{content.sections.map((section) => <article className="panel" key={section.title}><h3 className="section-title">{section.title}</h3>{section.body.map((paragraph) => <p className="section-body" key={paragraph}>{paragraph}</p>)}{section.bullets ? <ul className="bullet-list">{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul> : null}</article>)}</section>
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
  return <section className="hero not-found"><span className="eyebrow">Route not found</span><h1>That page is not here.</h1><p className="hero-copy">Try Buddy Chat, Pixel Studio, the arcade, or the current project overview.</p><div className="hero-actions"><Link className="button primary" to="/">Back home</Link><Link className="button secondary" to="/projects/">View projects</Link><Link className="button ghost" to="/prism-agent/">Buddy Chat</Link></div></section>;
}

function RoutesView() {
  return (
    <><ScrollToTop /><Layout><Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/arcade-games" element={<ArcadeGamesPage />} />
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
      <Route path="/buddy-chat" element={<Navigate replace to="/prism-agent/" />} />
      <Route path="/pixel-arcade" element={<PixelArcadeAliasPage />} />
      <Route path="/play/:slug" element={<PlayGamePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes></Layout></>
  );
}

export default function RevampedApp() {
  return <BrowserRouter><ArcadeProvider><RoutesView /></ArcadeProvider></BrowserRouter>;
}
