import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { fetchJson, type RuntimeStatus, useDocumentTitle } from "./liveShared";
import {
  createSiteBuilderCssVars,
  getDefaultSiteBuilderDraft,
  normalizeSiteBuilderDraft,
  SITE_BUILDER_API_PATH,
  type SiteBuilderApiPayload,
  type SiteBuilderDraft
} from "./siteBuilder";

type AccountPayload = {
  ok: boolean;
  loggedIn: boolean;
  capabilities?: Record<string, boolean>;
  account: null | {
    email: string;
    isAdmin: boolean;
    role: string;
  };
};

function parseBuilderReply(reply: string) {
  try {
    return normalizeSiteBuilderDraft(JSON.parse(reply));
  } catch {
    const first = reply.indexOf("{");
    const last = reply.lastIndexOf("}");
    if (first >= 0 && last > first) {
      try {
        return normalizeSiteBuilderDraft(JSON.parse(reply.slice(first, last + 1)));
      } catch {
        return null;
      }
    }

    return null;
  }
}

export function BuilderStudioPage() {
  useDocumentTitle("Builder Studio | Prismtek");
  const [draft, setDraft] = useState<SiteBuilderDraft>(() => getDefaultSiteBuilderDraft());
  const [account, setAccount] = useState<AccountPayload | null>(null);
  const [accountLoaded, setAccountLoaded] = useState(false);
  const [playerKey, setPlayerKey] = useState<string>("");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("Loading your saved draft...");
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [builderEditable, setBuilderEditable] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiReply, setAiReply] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [accountPayload, runtimePayload, builderPayload] = await Promise.all([
          fetchJson<AccountPayload>("/wp-json/prismtek/v1/account/me"),
          fetchJson<RuntimeStatus>("/api/runtime-status"),
          fetchJson<SiteBuilderApiPayload & { editable?: boolean }>(SITE_BUILDER_API_PATH)
        ]);

        if (cancelled) {
          return;
        }

        setAccount(accountPayload);
        setAccountLoaded(true);
        setRuntimeStatus(runtimePayload);
        setBuilderEditable(Boolean(builderPayload.editable));

        const canEdit = Boolean(
          accountPayload.account?.isAdmin || accountPayload.capabilities?.siteBuilder || builderPayload.editable
        );

        if (!canEdit) {
          setStatus("Builder Studio is restricted to approved admin accounts.");
          return;
        }

        if (cancelled) {
          return;
        }

        setDraft(normalizeSiteBuilderDraft(builderPayload.draft));
        setPlayerKey(builderPayload.playerKey);
        setSavedAt(builderPayload.updatedAt);
        setStatus(builderPayload.updatedAt ? "Published site draft restored from the live site API." : "Draft ready. Nothing published yet.");
      } catch (error) {
        if (!cancelled) {
          setAccountLoaded(true);
          setStatus(error instanceof Error ? error.message : "Builder Studio could not load.");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!accountLoaded) {
    return (
      <div className="route-stack">
        <section className="hero">
          <span className="eyebrow">Checking admin access</span>
          <div className="hero-grid">
            <div>
              <h1>Loading Builder Studio…</h1>
              <p className="hero-copy">
                Prismtek is checking your account and loading the published site draft.
              </p>
            </div>
            <div className="hero-card">
              <h2>Status</h2>
              <p className="body-copy">{status}</p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="route-stack">
        <section className="hero">
          <span className="eyebrow">Access verification failed</span>
          <div className="hero-grid">
            <div>
              <h1>Builder Studio is unavailable.</h1>
              <p className="hero-copy">
                Prismtek could not verify your account access for the site builder. Sign in through
                My Account and try again.
              </p>
              <div className="hero-actions">
                <Link className="button primary" to="/my-account/">
                  Open My Account
                </Link>
                <Link className="button ghost" to="/contact-me/">
                  Contact Prismtek
                </Link>
              </div>
            </div>
            <div className="hero-card">
              <h2>Status</h2>
              <p className="body-copy">{status}</p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (account && !account.account?.isAdmin) {
    const canEdit = Boolean(account.capabilities?.siteBuilder || builderEditable);
    if (canEdit) {
      // fall through into the editor when the live site API confirms this session can edit
    } else {
    return (
      <div className="route-stack">
        <section className="hero">
          <span className="eyebrow">Admin-only publishing lane</span>
          <div className="hero-grid">
            <div>
              <h1>Builder Studio is restricted.</h1>
              <p className="hero-copy">
                The public site can use the published build, but editing and publishing it from the
                browser stays reserved for approved admin accounts. That keeps your personal build
                tools private while the public-facing Prismtek experience stays usable.
              </p>
            <div className="hero-actions">
              <Link className="button primary" to="/my-account/">
                Open My Account
                </Link>
                <Link className="button secondary" to="/prism-agent/">
                  Open BMO
                </Link>
                <Link className="button ghost" to="/contact-me/">
                  Contact Prismtek
                </Link>
              </div>
            </div>
            <div className="hero-card">
              <h2>Current account</h2>
              <p className="body-copy">
                Signed in: {account.loggedIn ? "yes" : "no"}.
                Email: {account.account?.email || "guest"}.
                Role: {account.account?.role || "guest"}.
              </p>
              <p className="body-copy">
                Publishing tools stay admin-only by design.
                API edit access: {builderEditable ? "ready" : "locked"}.
              </p>
            </div>
          </div>
        </section>
      </div>
    );
    }
  }

  async function saveDraft(nextDraft = draft) {
    try {
      setSaveBusy(true);
      const payload = await fetchJson<SiteBuilderApiPayload>(SITE_BUILDER_API_PATH, {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({ draft: nextDraft })
      });
      setSavedAt(payload.updatedAt);
      setStatus("Draft saved to the live site API.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Builder save failed.");
    } finally {
      setSaveBusy(false);
    }
  }

  async function handleAskBmo() {
    if (!aiPrompt.trim() || aiBusy) {
      return;
    }

    try {
      setAiBusy(true);
      const payload = await fetchJson<{ reply: string }>("/api/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          mode: "builder-studio",
          messages: [
            {
              role: "user",
              content: `Current builder draft: ${JSON.stringify(draft)}\n\nTask: ${aiPrompt.trim()}`
            }
          ]
        })
      });
      setAiReply(payload.reply);

      const parsed = parseBuilderReply(payload.reply);
      if (parsed) {
        setDraft(parsed);
        setStatus("BMO generated a builder draft. Review it, then save if it looks right.");
      }
    } catch (error) {
      setAiReply(error instanceof Error ? error.message : "Builder copilot could not respond.");
    } finally {
      setAiBusy(false);
    }
  }

  const previewVars = useMemo(
    () => createSiteBuilderCssVars(draft) as CSSProperties,
    [draft]
  );

  function updateHero<K extends keyof SiteBuilderDraft["hero"]>(key: K, value: SiteBuilderDraft["hero"][K]) {
    setDraft((current) => ({
      ...current,
      hero: {
        ...current.hero,
        [key]: value
      }
    }));
  }

  function updateContact<K extends keyof SiteBuilderDraft["contact"]>(key: K, value: SiteBuilderDraft["contact"][K]) {
    setDraft((current) => ({
      ...current,
      contact: {
        ...current.contact,
        [key]: value
      }
    }));
  }

  function updateSections<K extends keyof SiteBuilderDraft["sections"]>(key: K, value: SiteBuilderDraft["sections"][K]) {
    setDraft((current) => ({
      ...current,
      sections: {
        ...current.sections,
        [key]: value
      }
    }));
  }

  function updateBackground<K extends keyof SiteBuilderDraft["background"]>(
    key: K,
    value: SiteBuilderDraft["background"][K]
  ) {
    setDraft((current) => ({
      ...current,
      background: {
        ...current.background,
        [key]: value
      }
    }));
  }

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Site-native builder</span>
        <div className="hero-grid">
          <div>
            <h1>Builder Studio</h1>
            <p className="hero-copy">
              This is the first real in-website builder surface for Prismtek.dev. It edits a live
              D1-backed site draft, lets BMO generate structured updates, and gives you a web-native
              workflow instead of pretending the browser is a desktop shell.
            </p>
            <div className="hero-actions">
              <button className="button primary" type="button" onClick={() => void saveDraft()} disabled={saveBusy}>
                {saveBusy ? "Saving..." : "Save draft"}
              </button>
              <button
                className="button secondary"
                type="button"
                onClick={() => setDraft(getDefaultSiteBuilderDraft())}
                disabled={saveBusy}
              >
                Reset to site default
              </button>
              <Link className="button ghost" to="/mission-control-web/">
                Mission Control
              </Link>
            </div>
            <div className="status-stack">
              <div className="status-banner secondary">{status}</div>
              <div className="status-banner secondary">
                Player key: {playerKey || "loading"}.
                {savedAt ? ` Last saved ${new Date(savedAt).toLocaleString()}.` : " Save to persist across refreshes."}
              </div>
            </div>
          </div>
          <div className="hero-card">
            <h2>What this controls today</h2>
            <p className="body-copy">
              Hero copy, contact emphasis, Mission Control messaging, and the live pixel zoomquilt
              motion profile. BMO can also generate a structured draft for you from plain language.
            </p>
            <p className="body-copy">
              Runtime: {runtimeStatus?.builder?.healthy ? "builder ready" : "builder not ready"}.
              AI: {runtimeStatus?.builder?.aiReady ? "live" : "offline"}. Mail relay: {runtimeStatus?.mail?.mode || "checking"}.
            </p>
          </div>
        </div>
      </section>

      <section className="panel builder-grid">
        <div className="builder-column">
          <article className="panel compact">
            <h2 className="section-title">Hero copy</h2>
            <label className="chat-label" htmlFor="builder-eyebrow">
              Eyebrow
            </label>
            <input
              id="builder-eyebrow"
              className="chat-input short"
              value={draft.hero.eyebrow}
              onChange={(event) => updateHero("eyebrow", event.target.value)}
            />
            <label className="chat-label" htmlFor="builder-title">
              Headline
            </label>
            <textarea
              id="builder-title"
              className="chat-input"
              rows={3}
              value={draft.hero.title}
              onChange={(event) => updateHero("title", event.target.value)}
            />
            <label className="chat-label" htmlFor="builder-description">
              Description
            </label>
            <textarea
              id="builder-description"
              className="chat-input"
              rows={5}
              value={draft.hero.description}
              onChange={(event) => updateHero("description", event.target.value)}
            />
          </article>

          <article className="panel compact">
            <h2 className="section-title">Actions and contact</h2>
            <div className="builder-form-grid">
              <label className="builder-field">
                <span className="chat-label">Primary CTA label</span>
                <input
                  className="chat-input short"
                  value={draft.hero.primaryLabel}
                  onChange={(event) => updateHero("primaryLabel", event.target.value)}
                />
              </label>
              <label className="builder-field">
                <span className="chat-label">Primary CTA href</span>
                <input
                  className="chat-input short"
                  value={draft.hero.primaryHref}
                  onChange={(event) => updateHero("primaryHref", event.target.value)}
                />
              </label>
              <label className="builder-field">
                <span className="chat-label">Secondary CTA label</span>
                <input
                  className="chat-input short"
                  value={draft.hero.secondaryLabel}
                  onChange={(event) => updateHero("secondaryLabel", event.target.value)}
                />
              </label>
              <label className="builder-field">
                <span className="chat-label">Secondary CTA href</span>
                <input
                  className="chat-input short"
                  value={draft.hero.secondaryHref}
                  onChange={(event) => updateHero("secondaryHref", event.target.value)}
                />
              </label>
              <label className="builder-field">
                <span className="chat-label">Ghost CTA label</span>
                <input
                  className="chat-input short"
                  value={draft.hero.ghostLabel}
                  onChange={(event) => updateHero("ghostLabel", event.target.value)}
                />
              </label>
              <label className="builder-field">
                <span className="chat-label">Ghost CTA href</span>
                <input
                  className="chat-input short"
                  value={draft.hero.ghostHref}
                  onChange={(event) => updateHero("ghostHref", event.target.value)}
                />
              </label>
              <label className="builder-field">
                <span className="chat-label">Owner email</span>
                <input
                  className="chat-input short"
                  value={draft.contact.ownerEmail}
                  onChange={(event) => updateContact("ownerEmail", event.target.value)}
                />
              </label>
              <label className="builder-field">
                <span className="chat-label">BMO email</span>
                <input
                  className="chat-input short"
                  value={draft.contact.bmoEmail}
                  onChange={(event) => updateContact("bmoEmail", event.target.value)}
                />
              </label>
            </div>

            <label className="chat-label" htmlFor="builder-contact-cta">
              Contact helper copy
            </label>
            <textarea
              id="builder-contact-cta"
              className="chat-input"
              rows={3}
              value={draft.contact.cta}
              onChange={(event) => updateContact("cta", event.target.value)}
            />
          </article>

          <article className="panel compact">
            <h2 className="section-title">Background motion</h2>
            <div className="builder-slider-grid">
              <label className="builder-slider">
                <span>Zoom duration</span>
                <input
                  type="range"
                  min="18"
                  max="80"
                  value={draft.background.zoomDurationSeconds}
                  onChange={(event) => updateBackground("zoomDurationSeconds", Number(event.target.value))}
                />
                <strong>{draft.background.zoomDurationSeconds}s</strong>
              </label>
              <label className="builder-slider">
                <span>Zoom scale</span>
                <input
                  type="range"
                  min="1.02"
                  max="1.4"
                  step="0.01"
                  value={draft.background.zoomScale}
                  onChange={(event) => updateBackground("zoomScale", Number(event.target.value))}
                />
                <strong>{draft.background.zoomScale.toFixed(2)}</strong>
              </label>
              <label className="builder-slider">
                <span>Overlay opacity</span>
                <input
                  type="range"
                  min="0.18"
                  max="0.9"
                  step="0.01"
                  value={draft.background.overlayOpacity}
                  onChange={(event) => updateBackground("overlayOpacity", Number(event.target.value))}
                />
                <strong>{draft.background.overlayOpacity.toFixed(2)}</strong>
              </label>
              <label className="builder-slider">
                <span>Haze opacity</span>
                <input
                  type="range"
                  min="0.08"
                  max="0.8"
                  step="0.01"
                  value={draft.background.hazeOpacity}
                  onChange={(event) => updateBackground("hazeOpacity", Number(event.target.value))}
                />
                <strong>{draft.background.hazeOpacity.toFixed(2)}</strong>
              </label>
            </div>
          </article>
        </div>

        <div className="builder-column">
          <article className="panel compact">
            <h2 className="section-title">BMO builder copilot</h2>
            <p className="section-body">
              Describe the site change you want in plain language. BMO will return a structured
              builder draft instead of a vague suggestion blob.
            </p>
            <textarea
              className="chat-input"
              rows={5}
              value={aiPrompt}
              onChange={(event) => setAiPrompt(event.target.value.slice(0, 500))}
              placeholder="Example: Make the home page feel more magical, push Mission Control as the serious operator lane, and make the contact path clearly point to bmo-tron@agentmail.to."
            />
            <div className="chat-form-meta">
              <span>{aiPrompt.length}/500</span>
              <button className="button primary" type="button" onClick={() => void handleAskBmo()} disabled={!aiPrompt.trim() || aiBusy}>
                {aiBusy ? "Thinking..." : "Generate draft with BMO"}
              </button>
            </div>
            {aiReply ? <pre className="diagnostic-console builder-ai-console">{aiReply}</pre> : null}
          </article>

          <article className="panel compact">
            <h2 className="section-title">Live preview</h2>
            <div className="builder-preview" style={previewVars}>
              <div className="builder-preview-backdrop" />
              <div className="builder-preview-card">
                <span className="eyebrow">{draft.hero.eyebrow}</span>
                <h2>{draft.hero.title}</h2>
                <p>{draft.hero.description}</p>
                <div className="hero-actions">
                  <span className="button primary">{draft.hero.primaryLabel}</span>
                  <span className="button secondary">{draft.hero.secondaryLabel}</span>
                  <span className="button ghost">{draft.hero.ghostLabel}</span>
                </div>
                <div className="builder-preview-meta">
                  <strong>{draft.sections.missionControlTitle}</strong>
                  <p>{draft.sections.missionControlBody}</p>
                  <p>
                    Contact: {draft.contact.ownerEmail} / {draft.contact.bmoEmail}
                  </p>
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
