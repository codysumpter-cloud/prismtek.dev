import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchJson, usePageMeta } from "./liveShared";

type BmoProfile = {
  id: string;
  name: string;
  style: string;
  summary: string;
  updatedAt: string;
};

type BmoEntry = {
  id: string;
  role: string;
  body: string;
  createdAt: string;
};

type BmoPayload = {
  ok: boolean;
  loggedIn: boolean;
  bmo: BmoProfile | null;
  entries: BmoEntry[];
};

const styles = ["builder", "artist", "coach", "protector"] as const;

function bmoApi(path: string) {
  return `/wp-json/prismtek/v1/bmo/${path}`;
}

function formatWhen(value: string) {
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

export function BmoWebUIPage() {
  usePageMeta({
    title: "BMO WebUI | Prismtek",
    description: "Create and use your account-backed BMO from Prismtek.",
    path: "/buddy-webui/",
    robots: "noindex, nofollow"
  });

  const [payload, setPayload] = useState<BmoPayload | null>(null);
  const [status, setStatus] = useState("Loading BMO WebUI...");
  const [name, setName] = useState("BMO");
  const [style, setStyle] = useState<(typeof styles)[number]>("builder");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const signedIn = payload?.loggedIn === true;
  const bmo = payload?.bmo ?? null;
  const entries = payload?.entries ?? [];

  async function load() {
    try {
      const next = await fetchJson<BmoPayload>(bmoApi("me"));
      setPayload(next);
      setStatus(next.bmo ? `Loaded ${next.bmo.name}.` : "Create your BMO to begin.");
    } catch (error) {
      setPayload({ ok: false, loggedIn: false, bmo: null, entries: [] });
      setStatus(error instanceof Error ? error.message : "BMO WebUI is unavailable.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createBmo() {
    try {
      setBusy(true);
      const next = await fetchJson<BmoPayload>(bmoApi("create"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, style })
      });
      setPayload(next);
      setStatus(next.bmo ? `${next.bmo.name} is ready.` : "BMO created.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not create BMO.");
    } finally {
      setBusy(false);
    }
  }

  async function appendEntry() {
    if (!bmo || !text.trim()) return;
    const body = text.trim();
    try {
      setBusy(true);
      setText("");
      const next = await fetchJson<BmoPayload>(bmoApi("append"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bmoId: bmo.id, text: body })
      });
      setPayload(next);
      setStatus("BMO updated.");
    } catch (error) {
      setText(body);
      setStatus(error instanceof Error ? error.message : "Could not update BMO.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">BMO WebUI</span>
        <div className="hero-grid">
          <div>
            <h1>Your account-backed BMO on Prismtek.</h1>
            <p className="hero-copy">
              Hermes-style web agent patterns are converted here into a Prismtek BMO surface: sign in,
              create your BMO, and keep the experience tied to account services.
            </p>
            <div className="hero-actions">
              <button className="button primary" type="button" onClick={() => void load()} disabled={busy}>Refresh</button>
              <Link className="button secondary" to="/my-account/">Account</Link>
              <Link className="button ghost" to="/prism-agent/">Public BMO lane</Link>
            </div>
            <div className="status-banner secondary" aria-live="polite">{status}</div>
          </div>
          <div className="hero-card">
            <h2>Account boundary</h2>
            <p className="body-copy">
              BMO profiles and entries are served through Prismtek account APIs. Browser-only fallback storage is not used for this surface.
            </p>
          </div>
        </div>
      </section>

      <section className="home-grid">
        {!signedIn ? (
          <article className="panel compact span-12">
            <h2 className="section-title">Sign in first</h2>
            <p className="section-body">Create or sign in to your Prismtek account before creating a BMO.</p>
            <Link className="button primary" to="/my-account/">Create or sign in</Link>
          </article>
        ) : bmo ? (
          <>
            <article className="panel compact span-4">
              <h2 className="section-title">{bmo.name}</h2>
              <p className="section-body">{bmo.summary}</p>
              <p className="section-body">Style: {bmo.style}. Updated {formatWhen(bmo.updatedAt)}.</p>
            </article>
            <article className="panel compact span-8">
              <h2 className="section-title">BMO entries</h2>
              <div className="buddy-message-list">
                {entries.length ? entries.map((entry) => (
                  <article className={`buddy-message ${entry.role}`} key={entry.id}>
                    <strong>{entry.role === "user" ? "You" : bmo.name}</strong>
                    <p>{entry.body}</p>
                    <span>{formatWhen(entry.createdAt)}</span>
                  </article>
                )) : <p className="section-body">No entries yet.</p>}
              </div>
              <label className="chat-label" htmlFor="bmo-entry">Add an entry</label>
              <textarea id="bmo-entry" className="chat-input buddy-composer" value={text} onChange={(event) => setText(event.target.value.slice(0, 4000))} />
              <div className="action-row">
                <button className="button primary" type="button" onClick={() => void appendEntry()} disabled={busy || !text.trim()}>Send</button>
              </div>
            </article>
          </>
        ) : (
          <>
            <article className="panel compact span-5">
              <h2 className="section-title">Create your BMO</h2>
              <label className="chat-label" htmlFor="bmo-name">Name</label>
              <input id="bmo-name" className="chat-input short" value={name} onChange={(event) => setName(event.target.value.slice(0, 48))} />
              <button className="button primary" type="button" onClick={() => void createBmo()} disabled={busy}>Create BMO</button>
            </article>
            <article className="panel compact span-7">
              <h2 className="section-title">Choose a style</h2>
              <div className="buddy-archetype-grid">
                {styles.map((item) => (
                  <button className={`buddy-archetype-card ${style === item ? "active" : ""}`} type="button" key={item} onClick={() => setStyle(item)}>
                    <strong>{item}</strong>
                    <span>Start {item} mode for this account.</span>
                  </button>
                ))}
              </div>
            </article>
          </>
        )}
      </section>
    </div>
  );
}
