import { useState } from "react";
import { Link } from "react-router-dom";
import { installSurfaces, publicBoundaryBullets } from "./distributionData";
import { usePageMeta } from "./liveShared";

function isExternal(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

function InstallCommandButton({ command }: { command: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(command);
      setStatus("copied");
      window.setTimeout(() => setStatus("idle"), 1800);
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="install-command-shell">
      <code className="operator-meta">{command}</code>
      <button className="button compact ghost" type="button" onClick={() => void copyCommand()}>
        {status === "copied" ? "Copied" : status === "error" ? "Copy failed" : "Copy command"}
      </button>
    </div>
  );
}

export function DownloadsPage() {
  usePageMeta({
    title: "Resources & Downloads | Prismtek",
    description:
      "Download public Prismtek resources, starter files, source repos, and optional local tooling without losing the browser-first path into Pixel Studio and the arcade.",
    path: "/downloads/"
  });

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Resources, downloads, and source</span>
        <div className="hero-grid">
          <div>
            <h1>Resources &amp; Downloads</h1>
            <p className="hero-copy">
              Most visitors should start in the browser with Pixel Studio, the arcade, or BMO.
              This page is for the public files around Prismtek: starter templates, source repos,
              and optional local tooling when you want more than the browser experience.
            </p>
            <div className="hero-actions">
              <a
                className="button primary"
                href="https://codeload.github.com/codysumpter-cloud/bmo-stack/zip/refs/heads/master"
                target="_blank"
                rel="noreferrer"
              >
                Download BMO Stack
              </a>
              <a
                className="button secondary"
                href="https://github.com/codysumpter-cloud/prismtek-site"
                target="_blank"
                rel="noreferrer"
              >
                Open public source
              </a>
              <Link className="button ghost" to="/pixel-studio/">
                Use Prismtek in browser
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>What is public here</h2>
            <p className="body-copy">
              Public downloads stay public and self-serve. Private admin tools, account-only
              surfaces, and enterprise work stay outside the public download flow.
            </p>
            <ul className="bullet-list compact">
              {publicBoundaryBullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="panel compact">
        <h2 className="section-title">Start here by platform</h2>
        <div className="downloads-guide-grid">
          <article className="download-guide-card">
            <h3>Web</h3>
            <p>Fastest path. Open Pixel Studio, the arcade, or BMO and use Prismtek right away.</p>
            <ol className="bullet-list compact">
              <li>Start with Pixel Studio, the arcade, or BMO.</li>
              <li>Create an account if you want saved identity and creator continuity.</li>
              <li>Use downloads only when you want local source or optional workstation tooling.</li>
            </ol>
          </article>
          <article className="download-guide-card">
            <h3>Windows</h3>
            <p>Use the portable workstation bundle if you want a local operator shell instead of staying fully browser-based.</p>
            <ol className="bullet-list compact">
              <li>Download the portable bundle below.</li>
              <li>Unzip it anywhere in your user profile.</li>
              <li>Run <code>install.ps1</code> for shortcuts or <code>launch.ps1</code> for portable mode.</li>
            </ol>
          </article>
          <article className="download-guide-card">
            <h3>macOS / Linux</h3>
            <p>Use the public source repos, then follow the repo docs and validation routines before expecting live runtime behavior.</p>
            <ol className="bullet-list compact">
              <li>Download or clone <code>bmo-stack</code> and <code>openclaw</code>.</li>
              <li>Configure your model/runtime keys.</li>
              <li>Run the included validation paths before using the stack live.</li>
            </ol>
          </article>
        </div>
      </section>

      <section className="downloads-grid">
        {installSurfaces.map((surface) => (
          <article className="panel compact download-card" key={surface.id}>
            <span className="eyebrow">{surface.eyebrow}</span>
            <h2 className="section-title">{surface.title}</h2>
            <p className="section-body">{surface.description}</p>
            <div className="download-card-meta">
              <div>
                <strong>Best for</strong>
                <p>{surface.audience}</p>
              </div>
              <div>
                <strong>Privacy boundary</strong>
                <p>{surface.privacy}</p>
              </div>
            </div>
            <div className="hero-actions">
              {surface.actions.map((action) =>
                isExternal(action.href) ? (
                  <a
                    key={`${surface.id}-${action.label}`}
                    className={`button ${action.variant ?? "secondary"}`}
                    href={action.href}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {action.label}
                  </a>
                ) : (
                  <Link
                    key={`${surface.id}-${action.label}`}
                    className={`button ${action.variant ?? "secondary"}`}
                    to={action.href}
                  >
                    {action.label}
                  </Link>
                )
              )}
            </div>
            {surface.installCommand ? <InstallCommandButton command={surface.installCommand} /> : null}
            <div className="download-steps">
              <strong>How to install</strong>
              <ol className="bullet-list compact">
                {surface.installSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
            <ul className="bullet-list">
              {surface.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>
    </div>
  );
}
