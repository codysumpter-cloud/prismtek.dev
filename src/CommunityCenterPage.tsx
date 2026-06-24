import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  COMMUNITY_NAME_KEY,
  fetchJson,
  formatDate,
  type ChatroomMessage,
  type ScoreEntry,
  useDocumentTitle
} from "./liveShared";
import { getGameRoute } from "./gamePlatform";

export function CommunityCenterPage() {
  useDocumentTitle("Community Center | Prismtek");
  const [author, setAuthor] = useState(() => {
    if (typeof window === "undefined") {
      return "Guest";
    }
    return window.localStorage.getItem(COMMUNITY_NAME_KEY) || "Guest";
  });
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatroomMessage[]>([]);
  const [leaderboards, setLeaderboards] = useState<Record<string, ScoreEntry[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [isPosting, setIsPosting] = useState(false);

  async function loadCommunityData() {
    try {
      const [chatPayload, scorePayload] = await Promise.all([
        fetchJson<{ messages: ChatroomMessage[] }>("/wp-json/prismtek/v1/chatroom?room=lobby&limit=40"),
        fetchJson<{ leaderboards: Record<string, ScoreEntry[]> }>("/wp-json/prismtek/v1/scores?limit=5")
      ]);
      setMessages(chatPayload.messages);
      setLeaderboards(scorePayload.leaderboards);
      setError(null);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Community Center could not load.");
    }
  }

  useEffect(() => {
    void loadCommunityData();
    const interval = window.setInterval(() => {
      void loadCommunityData();
    }, 10000);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(COMMUNITY_NAME_KEY, author.trim() || "Guest");
    }
  }, [author]);

  async function handlePost(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim() || isPosting) {
      return;
    }

    try {
      setIsPosting(true);
      await fetchJson<{ ok: boolean }>("/wp-json/prismtek/v1/chatroom", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          room: "lobby",
          author,
          message: draft.trim()
        })
      });
      setDraft("");
      await loadCommunityData();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Message could not be posted.");
    } finally {
      setIsPosting(false);
    }
  }

  const featuredLeaderboards = [
    {
      slug: "flappy-pixel",
      title: "Flappy Pixel"
    },
    {
      slug: "crossy-pixel",
      title: "Crossy Pixel"
    }
  ];

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Live public room</span>
        <div className="hero-grid">
          <div>
            <h1>Community Center</h1>
            <p className="hero-copy">
              The live chatroom and game leaderboards now run on the site-owned API. That means
              people can actually talk here and the arcade games can post scores again without the
              old WordPress backend.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/arcade-games/">
                Browse arcade games
              </Link>
              <Link className="button secondary" to={getGameRoute("flappy-pixel")}>
                Play Flappy Pixel
              </Link>
              <Link className="button ghost" to={getGameRoute("crossy-pixel")}>
                Play Crossy Pixel
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>Lobby health</h2>
            <p className="body-copy">
              {messages.length ? `${messages.length} recent messages in the lobby.` : "Lobby is ready for the first message."}
            </p>
            {error ? <p className="chat-error">{error}</p> : null}
          </div>
        </div>
      </section>

      <section className="community-grid">
        <div className="panel">
          <h2 className="section-title">Lobby chat</h2>
          <div className="chat-transcript community-transcript" role="log" aria-live="polite">
            {messages.map((message) => (
              <article className="chat-message assistant" key={message.id}>
                <div className="chat-author">{message.author}</div>
                <p>{message.message}</p>
                <div className="chat-timestamp">{formatDate(message.createdAt)}</div>
              </article>
            ))}
            {!messages.length ? (
              <div className="status-banner secondary">Nobody has talked in the lobby yet. Be the first.</div>
            ) : null}
          </div>

          <form className="chat-form" onSubmit={handlePost}>
            <label className="chat-label" htmlFor="community-author">
              Display name
            </label>
            <input
              id="community-author"
              className="chat-input short"
              value={author}
              onChange={(event) => setAuthor(event.target.value.slice(0, 40))}
            />
            <label className="chat-label" htmlFor="community-draft">
              Message
            </label>
            <textarea
              id="community-draft"
              className="chat-input"
              value={draft}
              rows={4}
              onChange={(event) => setDraft(event.target.value.slice(0, 320))}
              placeholder="Say hi, compare scores, or talk about what you are building."
            />
            <div className="chat-form-meta">
              <span>{draft.length}/320</span>
              <button className="button primary" type="submit" disabled={!draft.trim() || isPosting}>
                {isPosting ? "Posting..." : "Post to lobby"}
              </button>
            </div>
          </form>
        </div>

        <div className="panel">
          <h2 className="section-title">Featured leaderboards</h2>
          <div className="leaderboard-stack">
            {featuredLeaderboards.map((item) => {
              const entries = leaderboards[item.slug] || [];
              return (
                <article className="leaderboard-card" key={item.slug}>
                  <div className="leaderboard-header">
                    <h3>{item.title}</h3>
                    <Link className="button ghost compact" to={getGameRoute(item.slug)}>
                      Play
                    </Link>
                  </div>
                  {entries.length ? (
                    <ol className="leaderboard-list">
                      {entries.map((entry) => (
                        <li key={entry.id}>
                          <span>{entry.playerName}</span>
                          <strong>{entry.score}</strong>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="section-body">No scores posted yet.</p>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
