import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchJson, type RuntimeStatus, usePageMeta } from "./liveShared";

const contactLanes = [
  {
    title: "Buddy Chat first",
    body: "Use Buddy Chat when you want quick help choosing a project lane, shaping an idea, checking site features, or asking about Prismtek in plain language.",
    href: "/prism-agent/",
    label: "Open Buddy Chat",
    meta: "prismtek.dev/prism-agent"
  },
  {
    title: "Product, game, and website work",
    body: "Use the form for Prismtek site work, Pixel Studio feedback, game packaging/readiness, project scoping, or collaboration.",
    href: "#contact-form",
    label: "Use the form",
    meta: "Prismtek project intake"
  },
  {
    title: "Direct Prismtek email",
    body: "Use direct email when the message needs a normal inbox thread instead of the live site form.",
    href: "mailto:prismtek@agentmail.to?subject=Prismtek%20project%20inquiry",
    label: "Email Prismtek",
    meta: "prismtek@agentmail.to"
  },
  {
    title: "Enterprise handoff",
    body: "If the work belongs in a larger enterprise delivery lane, AutoMindLab remains the separate partner-facing surface.",
    href: "https://automindlab.tech/",
    label: "Open AutoMindLab",
    meta: "automindlab.tech"
  }
];

type ContactApiPayload = {
  ok: boolean;
  message: {
    id: string;
    delivery?: {
      delivered?: boolean;
      status?: string;
      provider?: string;
    };
  };
};

function isExternal(href: string) {
  return href.startsWith("http://") || href.startsWith("https://") || href.startsWith("mailto:");
}

export function ContactPage() {
  usePageMeta({
    title: "Contact | Prismtek",
    description:
      "Contact Prismtek for Buddy Chat questions, Pixel Studio feedback, game/platform work, website help, home-tech consulting, or a handoff into AutoMindLab enterprise work.",
    path: "/contact-me/"
  });
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<string>("Use Buddy Chat for fast help, or send a structured brief below.");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchJson<RuntimeStatus>("/api/runtime-status")
      .then((payload) => {
        if (!cancelled) {
          setRuntimeStatus(payload);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setSending(true);
      const payload = await fetchJson<ContactApiPayload>("/wp-json/prismtek/v1/contact", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          name,
          email,
          subject,
          message,
          source: "prismtek.dev-contact"
        })
      });

      setStatus(
        payload.message?.delivery?.delivered
          ? `Message stored and relayed through ${payload.message.delivery.provider || "the mail layer"}.`
          : `Message stored in the live site inbox with status: ${payload.message?.delivery?.status || "stored-only"}.`
      );
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Contact request failed.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Questions, support, and project intake</span>
        <div className="hero-grid">
          <div>
            <h1>Contact Prismtek</h1>
            <p className="hero-copy">
              Start with Buddy Chat for quick help, or send a structured brief for website work, games, Pixel Studio,
              platform packaging, local tech support, or a project that needs a clearer handoff.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/prism-agent/">
                Open Buddy Chat
              </Link>
              <a className="button secondary" href={`mailto:${runtimeStatus?.mail?.addresses?.owner || "prismtek@agentmail.to"}`}>
                Email Prismtek
              </a>
              <a className="button ghost" href="https://automindlab.tech/" target="_blank" rel="noreferrer">
                AutoMindLab domain
              </a>
            </div>
          </div>
          <div className="hero-card">
            <h2>Best first contact</h2>
            <p className="body-copy">
              Buddy Chat: fast discovery. Form: structured project brief. Email: normal inbox thread. AutoMindLab: larger enterprise lane.
            </p>
            <p className="body-copy">
              Mail provider: {runtimeStatus?.mail?.provider || "checking"}. Relay ready: {runtimeStatus?.mail?.relayReady ? "yes" : "not yet"}.
            </p>
            <p className="body-copy">
              Direct address: {runtimeStatus?.mail?.addresses?.owner || "prismtek@agentmail.to"}.
            </p>
          </div>
        </div>
      </section>

      <section className="links-grid">
        {contactLanes.map((lane) => (
          <article className="info-card" key={lane.title}>
            <h3>{lane.title}</h3>
            <p>{lane.body}</p>
            <code className="operator-meta">{lane.meta}</code>
            <div className="hero-actions">
              {isExternal(lane.href) ? (
                <a
                  className="button primary"
                  href={lane.href}
                  target={lane.href.startsWith("http") ? "_blank" : undefined}
                  rel={lane.href.startsWith("http") ? "noreferrer" : undefined}
                >
                  {lane.label}
                </a>
              ) : lane.href.startsWith("#") ? (
                <a className="button primary" href={lane.href}>
                  {lane.label}
                </a>
              ) : (
                <Link className="button primary" to={lane.href}>
                  {lane.label}
                </Link>
              )}
            </div>
          </article>
        ))}
      </section>

      <section className="panel" id="contact-form">
        <h2 className="section-title">Send a project brief</h2>
        <p className="section-body">
          Use the form when the request needs context: what you are building, what is broken, what platform matters, and what a good result looks like.
        </p>
        <p className="section-body">Do not send passwords, API keys, or other private secrets through this form.</p>
        <form className="chat-form" onSubmit={handleSubmit}>
          <label className="chat-label" htmlFor="contact-name">
            Name
          </label>
          <input id="contact-name" className="chat-input short" autoComplete="name" required value={name} onChange={(event) => setName(event.target.value.slice(0, 40))} />

          <label className="chat-label" htmlFor="contact-email">
            Email
          </label>
          <input
            id="contact-email"
            className="chat-input short"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value.slice(0, 120))}
          />

          <label className="chat-label" htmlFor="contact-subject">
            Subject
          </label>
          <input
            id="contact-subject"
            className="chat-input short"
            autoComplete="off"
            placeholder="Games, Buddy, Pixel Studio, website, packaging, or local support?"
            value={subject}
            onChange={(event) => setSubject(event.target.value.slice(0, 120))}
          />

          <label className="chat-label" htmlFor="contact-message">
            Message
          </label>
          <textarea
            id="contact-message"
            className="chat-input"
            rows={7}
            required
            value={message}
            onChange={(event) => setMessage(event.target.value.slice(0, 2400))}
            placeholder="Tell Prismtek what you are trying to build, fix, package, publish, or ask."
          />

          <div className="chat-form-meta">
            <span>{message.length}/2400</span>
            <button className="button primary" type="submit" disabled={sending || !name.trim() || !email.trim() || !message.trim()}>
              {sending ? "Sending..." : "Send brief"}
            </button>
          </div>
        </form>
        <div className="status-banner secondary" aria-live="polite">{status}</div>
        <div className="hero-actions">
          <Link className="button ghost" to="/projects/">
            Review active projects
          </Link>
          <Link className="button ghost" to="/prism-agent/">
            Start with Buddy Chat
          </Link>
        </div>
      </section>
    </div>
  );
}
