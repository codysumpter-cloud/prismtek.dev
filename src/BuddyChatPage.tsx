import { Link } from "react-router-dom";
import { currentProjectLanes, shippedFeatureHighlights } from "./currentProjectData";
import { PrismAgentPage } from "./PrismAgentPage";

const buddyLane = currentProjectLanes.find((project) => project.id === "buddy-chat");

export function BuddyChatPage() {
  return (
    <div className="route-stack">
      <section className="panel compact">
        <span className="eyebrow">Buddy Chat</span>
        <h1>Talk to Buddy on Prismtek</h1>
        <p className="hero-copy">
          {buddyLane?.summary ??
            "The live chat surface is the public Buddy front door, with BMO as the visible helper."}
        </p>
        <div className="status-chip-row">
          {buddyLane?.bullets.map((bullet) => (
            <span className="status-chip muted" key={bullet}>
              {bullet}
            </span>
          ))}
        </div>
        <div className="hero-actions">
          <a className="button primary" href="#bmo-chat">
            Start Buddy Chat
          </a>
          <Link className="button secondary" to="/my-account/">
            Sign in for fuller Buddy
          </Link>
          <Link className="button ghost" to="/projects/">
            See what we built
          </Link>
        </div>
      </section>

      <section className="highlights-grid" aria-label="Buddy feature highlights">
        {shippedFeatureHighlights.map((item) => (
          <article className="highlight-card" key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </article>
        ))}
      </section>

      <PrismAgentPage />
    </div>
  );
}
