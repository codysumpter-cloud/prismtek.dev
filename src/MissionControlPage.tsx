import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import workstationManifest from "./data/workstation-manifest.json";
import { fetchJson, type RuntimeStatus, type SessionPayload, useDocumentTitle } from "./liveShared";

type WorkstationManifest = typeof workstationManifest;

function PanelCard(props: { title: string; description: string; meta?: string }) {
  return (
    <article className="info-card workstation-card">
      <h3>{props.title}</h3>
      <p>{props.description}</p>
      {props.meta ? <code className="operator-meta">{props.meta}</code> : null}
    </article>
  );
}

export function MissionControlPage() {
  useDocumentTitle("Mission Control | Prismtek");
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const manifest = workstationManifest as WorkstationManifest;

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [runtime, sessionPayload] = await Promise.all([
          fetchJson<RuntimeStatus>("/api/runtime-status"),
          fetchJson<SessionPayload>("/wp-json/prismtek/v1/session")
        ]);

        if (!cancelled) {
          setRuntimeStatus(runtime);
          setSession(sessionPayload);
          setError(null);
        }
      } catch (nextError) {
        if (!cancelled) {
          setError(nextError instanceof Error ? nextError.message : "Mission Control could not load.");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Windows workstation mirrored to the web</span>
        <div className="hero-grid">
          <div>
            <h1>Mission Control</h1>
            <p className="hero-copy">
              This public Mission Control route now reflects the Windows workstation shell from
              `bmo-stack` PR 118. It exposes the same routine map, validation actions, runtime
              profiles, and skill actions in a site-friendly control surface instead of dropping
              you into a dead app origin.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/prism-agent/">
                Chat with BMO
              </Link>
              <Link className="button secondary" to="/pixel-studio/">
                Open Pixel Studio
              </Link>
              <a
                className="button ghost"
                href={runtimeStatus?.legacyConsole?.target || "https://app.prismtek.dev/mission-control/"}
                target="_blank"
                rel="noreferrer"
              >
                Advanced console target
              </a>
            </div>
          </div>
          <div className="hero-card">
            <h2>Site runtime snapshot</h2>
            <p className="body-copy">
              Public chat: {runtimeStatus?.publicChat?.healthy ? "live" : "not configured"}.
              Storage: {runtimeStatus?.storage?.driver || "checking"}.
              Legacy console:{" "}
              {runtimeStatus?.legacyConsole?.healthy
                ? `reachable (${runtimeStatus.legacyConsole.status})`
                : "offline or protected"}.
            </p>
            {session ? (
              <p className="body-copy">
                Public capabilities:{" "}
                {Object.entries(session.capabilities)
                  .filter(([, enabled]) => enabled)
                  .map(([key]) => key)
                  .join(", ")}
              </p>
            ) : null}
            {error ? <p className="chat-error">{error}</p> : null}
          </div>
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Document shortcuts</h2>
        <p className="section-body">
          These are the same operator-facing reference documents the Windows shell exposes.
        </p>
        <div className="links-grid workstation-grid">
          {manifest.documentShortcuts.map((item) => (
            <PanelCard key={item.id} title={item.name} description={item.description} meta={item.path} />
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Validation actions</h2>
        <div className="links-grid workstation-grid">
          {manifest.validationActions.map((item) => (
            <PanelCard key={item.id} title={item.name} description={item.description} meta={item.command} />
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Runtime profiles</h2>
        <div className="links-grid workstation-grid">
          {manifest.runtimeProfiles.map((item) => (
            <PanelCard key={item.id} title={item.name} description={item.description} meta={item.command} />
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Skill actions</h2>
        <div className="links-grid workstation-grid">
          {manifest.skillActions.map((item) => (
            <PanelCard
              key={item.skillId}
              title={item.skillId}
              description={item.description}
              meta={item.command || item.path || "documentation"}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
