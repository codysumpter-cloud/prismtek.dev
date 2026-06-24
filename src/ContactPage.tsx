import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchJson, type RuntimeStatus, useDocumentTitle } from "./liveShared";
import { contactLanes, serviceOfferings } from "./siteData";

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
  useDocumentTitle("Contact | Prismtek");
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<string>("Use the form or the direct agentmail addresses below.");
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
        <span className="eyebrow">Business-ready contact</span>
        <div className="hero-grid">
          <div>
            <h1>Talk to Prismtek about serious work.</h1>
            <p className="hero-copy">
              Prismtek and AutoMindLab now have a clean public intake path for OpenClaw enterprise
              delivery, browser-native products, and operator-grade AI systems. Commercial
              inquiries route through Prismtek, and AutoMindLab is credited as the partner venture
              Cody and Taylor are building together. Partner-side planning can start from the same
              intake instead of living in scattered inboxes and dead links, and Prismtek's
              separate home-tech consulting lane stays available for personal projects, families,
              homes, and small local setups that do not belong under AutoMindLab.
            </p>
            <div className="hero-actions">
              <a className="button primary" href={`mailto:${runtimeStatus?.mail?.addresses?.owner || "prismtek@agentmail.to"}`}>
                Email Prismtek
              </a>
              <a className="button secondary" href={`mailto:${runtimeStatus?.mail?.addresses?.bmo || "bmo-tron@agentmail.to"}`}>
                Email BMO
              </a>
              <a className="button ghost" href="https://automindlab.tech/" target="_blank" rel="noreferrer">
                AutoMindLab domain
              </a>
            </div>
          </div>
          <div className="hero-card">
            <h2>Mail and intake state</h2>
            <p className="body-copy">
              Provider: {runtimeStatus?.mail?.provider || "checking"}.
              Mode: {runtimeStatus?.mail?.mode || "checking"}.
              Relay ready: {runtimeStatus?.mail?.relayReady ? "yes" : "not yet"}.
            </p>
            <p className="body-copy">
              Direct addresses: {runtimeStatus?.mail?.addresses?.owner || "prismtek@agentmail.to"} /{" "}
              {runtimeStatus?.mail?.addresses?.bmo || "bmo-tron@agentmail.to"}.
            </p>
            <p className="body-copy">
              Best use: Prismtek for commercial and delivery conversations, BMO for technical
              discovery, the contact form for structured project intake, and Prismtek directly for
              separate home-tech consulting.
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
              <a className="button primary" href={lane.href} target={lane.href.startsWith("http") ? "_blank" : undefined} rel={lane.href.startsWith("http") ? "noreferrer" : undefined}>
                {lane.label}
              </a>
            </div>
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
                <a className="button primary" href={service.primaryHref} target={service.primaryHref.startsWith("http") ? "_blank" : undefined} rel={service.primaryHref.startsWith("http") ? "noreferrer" : undefined}>
                  {service.primaryLabel}
                </a>
              ) : (
                <Link className="button primary" to={service.primaryHref}>
                  {service.primaryLabel}
                </Link>
              )}
            </div>
          </article>
        ))}
      </section>

      <section className="panel">
        <h2 className="section-title">Send a project brief</h2>
        <p className="section-body">
          Use the form for structured intake. It stores the request in the live site runtime and
          relays through AgentMail when provider credentials are configured.
        </p>
        <form className="chat-form" onSubmit={handleSubmit}>
          <label className="chat-label" htmlFor="contact-name">
            Name
          </label>
          <input id="contact-name" className="chat-input short" value={name} onChange={(event) => setName(event.target.value.slice(0, 40))} />

          <label className="chat-label" htmlFor="contact-email">
            Email
          </label>
          <input
            id="contact-email"
            className="chat-input short"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value.slice(0, 120))}
          />

          <label className="chat-label" htmlFor="contact-subject">
            Subject
          </label>
          <input
            id="contact-subject"
            className="chat-input short"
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
            value={message}
            onChange={(event) => setMessage(event.target.value.slice(0, 2400))}
          />

          <div className="chat-form-meta">
            <span>{message.length}/2400</span>
            <button className="button primary" type="submit" disabled={sending || !name.trim() || !email.trim() || !message.trim()}>
              {sending ? "Sending..." : "Send brief"}
            </button>
          </div>
        </form>
        <div className="status-banner secondary">{status}</div>
        <div className="hero-actions">
          <Link className="button ghost" to="/projects/">
            Review active projects
          </Link>
          <Link className="button ghost" to="/prism-agent/">
            Start with BMO
          </Link>
        </div>
      </section>
    </div>
  );
}
