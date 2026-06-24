import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ACTIVE_ARCADE_GAME_ORDER } from "./arcade/shared";
import {
  COMMUNITY_NAME_KEY,
  fetchJson,
  formatDate,
  type ChatroomMessage,
  type SessionPayload,
  type ScoreEntry,
  type WallPost,
  usePageMeta
} from "./liveShared";
import { getGameRoute } from "./gamePlatform";
import { useArcade } from "./arcade/context";

export function CommunityCenterPage() {
  usePageMeta({
    title: "Community | Prismtek",
    description:
      "Join the Prismtek community lobby, open Memory Wall, compare scores, and move between the chatroom, public art, and arcade spaces.",
    path: "/community-center/"
  });
  const { bootstrap } = useArcade();
  const [author, setAuthor] = useState(() => {
    if (typeof window === "undefined") {
      return "Guest";
    }
    return window.localStorage.getItem(COMMUNITY_NAME_KEY) || "Guest";
  });
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatroomMessage[]>([]);
  const [leaderboards, setLeaderboards] = useState<Record<string, ScoreEntry[]>>({});
  const [wallPosts, setWallPosts] = useState<WallPost[]>([]);
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPosting, setIsPosting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function loadCommunityData() {
    try {
      const [chatPayload, scorePayload, wallPayload, sessionPayload] = await Promise.all([
        fetchJson<{ messages: ChatroomMessage[] }>("/wp-json/prismtek/v1/chatroom?room=lobby&limit=40"),
        fetchJson<{ leaderboards: Record<string, ScoreEntry[]> }>("/wp-json/prismtek/v1/scores?limit=5"),
        fetchJson<{ posts: WallPost[] }>("/wp-json/prismtek/v1/pixel-wall?limit=4"),
        fetchJson<SessionPayload>("/wp-json/prismtek/v1/account/me")
      ]);
      setMessages(chatPayload.messages);
      setLeaderboards(scorePayload.leaderboards);
      setWallPosts(wallPayload.posts);
      setSession(sessionPayload);
      setAuthor((current) => sessionPayload.profile?.displayName || sessionPayload.playerName || current || "Guest");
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

  async function handleDelete(messageId: string) {
    try {
      setDeletingId(messageId);
      await fetchJson<{ ok: boolean }>(`/wp-json/prismtek/v1/chatroom/${messageId}`, {
        method: "DELETE"
      });
      await loadCommunityData();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Message could not be removed.");
    } finally {
      setDeletingId(null);
    }
  }

  const featuredLeaderboards = ACTIVE_ARCADE_GAME_ORDER.slice(0, 4).map((game) => ({
    slug: game.slug,
    title: game.name
  }));
  const liveChampions = useMemo(
    () =>
      featuredLeaderboards
        .map((item) => ({
          ...item,
          entry: (leaderboards[item.slug] || [])[0] || null
        }))
        .filter((item) => item.entry),
    [featuredLeaderboards, leaderboards]
  );

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Live public room</span>
        <div className="hero-grid">
          <div>
            <h1>Community Center</h1>
            <p className="hero-copy">
              The Community Center should feel like Prismtek&apos;s public hub. It brings the lobby,
              Memory Wall, and arcade activity together so people can actually move between them
              without guessing where the social side of the site lives.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/memory-wall/">
                Open Memory Wall
              </Link>
              <Link className="button secondary" to="/arcade-games/">
                Browse arcade games
              </Link>
              <a className="button ghost" href="#lobby-chat">
                Jump to chat
              </a>
            </div>
            <div className="status-chip-row">
              <span className="status-chip muted">{messages.length} lobby messages</span>
              <span className="status-chip muted">{wallPosts.length} fresh wall posts</span>
              <span className="status-chip muted">{liveChampions.length} live leaderboards populated</span>
            </div>
            <div className="hero-actions">
              <Link className="button ghost compact" to={getGameRoute("flappy-pixel")}>
                Play Flappy Pixel
              </Link>
              <Link className="button ghost compact" to={getGameRoute("crossy-pixel")}>
                Play Crossy Pixel
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>Lobby health</h2>
            <p className="body-copy">
              {messages.length ? `${messages.length} recent messages in the lobby.` : "Lobby is ready for the first message."}
            </p>
            <p className="body-copy">
              Speaking as: {session?.profile?.displayName || author || "Guest"}.
              Delete rights: {session?.account?.isAdmin ? "admin access" : "your own messages only"}.
            </p>
            <p className="body-copy">
              Memory Wall is still part of the public community flow. Use it for Pixel Studio art,
              sprite sheets, and arcade-related uploads.
            </p>
            <div className="hero-actions">
              <Link className="button ghost compact" to="/memory-wall/">
                View wall
              </Link>
              <Link className="button ghost compact" to="/pixel-studio/">
                Make an upload
              </Link>
            </div>
            {error ? <p className="chat-error">{error}</p> : null}
          </div>
        </div>
      </section>

      <section className="panel compact">
        <h2 className="section-title">Community spaces</h2>
        <div className="downloads-guide-grid">
          <article className="download-guide-card">
            <h3>Lobby chat</h3>
            <p>Use the public room for conversation, score talk, and quick coordination across the arcade.</p>
            <div className="hero-actions">
              <a className="button ghost compact" href="#lobby-chat">
                Open lobby
              </a>
            </div>
          </article>
          <article className="download-guide-card">
            <h3>Memory Wall</h3>
            <p>Use Memory Wall as the public gallery for Pixel Studio uploads, sprite sheets, and community art.</p>
            <div className="hero-actions">
              <Link className="button secondary compact" to="/memory-wall/">
                Go to Memory Wall
              </Link>
            </div>
          </article>
          <article className="download-guide-card">
            <h3>Game hubs</h3>
            <p>Jump from the lobby into live game pages when you want rankings, duels, and the active play surface.</p>
            <div className="hero-actions">
              <Link className="button ghost compact" to="/arcade-games/">
                Open arcade
              </Link>
            </div>
          </article>
        </div>
      </section>

      <section className="panel compact">
        <h2 className="section-title">Prismcade hall of fame</h2>
        {bootstrap?.topGlobal?.length ? (
          <div className="arcade-feed-list">
            {bootstrap.topGlobal.slice(0, 6).map((entry) => (
              <article className="arcade-feed-card" key={`${entry.rank}-${entry.playerId}-${entry.gameId}`}>
                <div className="arcade-rank-chip">#{entry.rank}</div>
                <div className="arcade-feed-copy">
                  <strong>{entry.displayName}</strong>
                  <span>
                    {entry.gameId.replace(/-/g, " ")} | {entry.detail}
                  </span>
                </div>
                <strong>{entry.score.toLocaleString()}</strong>
              </article>
            ))}
          </div>
        ) : (
          <div className="status-banner secondary">
            The hall of fame will light up as soon as verified arcade runs land.
          </div>
        )}
      </section>

      <section className="panel compact">
        <h2 className="section-title">How the lobby works</h2>
        <div className="downloads-guide-grid">
          <article className="download-guide-card">
            <h3>Pick an identity</h3>
            <p>Signed-in accounts use your saved profile name. Guests can still chat with a temporary display name.</p>
          </article>
          <article className="download-guide-card">
            <h3>Challenge after a good run</h3>
            <p>Play a game, post a score, then throw a duel from the shared competition system.</p>
          </article>
          <article className="download-guide-card">
            <h3>Moderation stays honest</h3>
            <p>Admins and the original posting account can remove messages without exposing private tools publicly.</p>
          </article>
        </div>
      </section>

      <section className="community-grid">
        <div className="panel" id="lobby-chat">
          <h2 className="section-title">Lobby chat</h2>
          <div className="chat-transcript community-transcript" role="log" aria-live="polite">
            {messages.map((message) => (
              <article className="chat-message assistant" key={message.id}>
                <div className="chat-author">{message.author}</div>
                <p>{message.message}</p>
                <div className="chat-timestamp">{formatDate(message.createdAt)}</div>
                {message.canDelete ? (
                  <div className="hero-actions">
                    <button
                      className="button ghost compact"
                      type="button"
                      onClick={() => void handleDelete(message.id)}
                      disabled={deletingId === message.id}
                    >
                      {deletingId === message.id ? "Removing..." : "Remove"}
                    </button>
                  </div>
                ) : null}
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
