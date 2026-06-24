import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchJson, formatDate, type SessionPayload, type WallPost, usePageMeta } from "./liveShared";

export function MemoryWallPage() {
  usePageMeta({
    title: "Memory Wall | Prismtek",
    description:
      "Explore Memory Wall, Prismtek's public gallery for Pixel Studio uploads, arcade shout-outs, and community art.",
    path: "/memory-wall/"
  });
  const [posts, setPosts] = useState<WallPost[]>([]);
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadPosts() {
    try {
      setLoading(true);
      const [payload, sessionPayload] = await Promise.all([
        fetchJson<{ posts: WallPost[] }>("/wp-json/prismtek/v1/pixel-wall?limit=18"),
        fetchJson<SessionPayload>("/wp-json/prismtek/v1/account/me")
      ]);
      setPosts(payload.posts);
      setSession(sessionPayload);
      setError(null);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Memory Wall could not load.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPosts();
  }, []);

  async function handleDelete(postId: string) {
    try {
      setDeletingId(postId);
      await fetchJson<{ ok: boolean }>("/wp-json/prismtek/v1/pixel-wall/" + postId, {
        method: "DELETE"
      });
      await loadPosts();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Wall post could not be removed.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Public gallery</span>
        <div className="hero-grid">
          <div>
            <h1>Memory Wall</h1>
            <p className="hero-copy">
              The Memory Wall is the live gallery for Pixel Studio art, arcade shout-outs, and
              browser-native uploads. It now runs on the site-owned API, explains itself clearly,
              and lets admins or the original poster clean up their own posts.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/pixel-studio/">
                Create a new upload
              </Link>
              <button className="button secondary" type="button" onClick={() => void loadPosts()}>
                Refresh wall
              </button>
              <Link className="button ghost" to="/community-center/">
                Open community
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>Wall status</h2>
            <p className="body-copy">
              {loading ? "Loading the latest wall posts..." : `${posts.length} recent uploads available.`}
            </p>
            <p className="body-copy">
              Signed in as: {session?.profile?.displayName || "Guest"}.
              Delete rights: {session?.account?.isAdmin ? "admin access" : "your own posts only"}.
            </p>
            {error ? <p className="chat-error">{error}</p> : null}
          </div>
        </div>
      </section>

      <section className="panel compact">
        <h2 className="section-title">How the wall works</h2>
        <div className="downloads-guide-grid">
          <article className="download-guide-card">
            <h3>Post from Pixel Studio</h3>
            <p>Upload a frame or sprite sheet directly from Pixel Studio and it lands here immediately.</p>
          </article>
          <article className="download-guide-card">
            <h3>Keep it readable</h3>
            <p>Use a short title and note so the grid stays scannable on desktop and mobile.</p>
          </article>
          <article className="download-guide-card">
            <h3>Clean up safely</h3>
            <p>Admins and the original posting account can remove posts that no longer belong on the wall.</p>
          </article>
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Latest uploads</h2>
        {posts.length ? (
          <div className="wall-grid">
            {posts.map((post) => (
              <article className="wall-card" key={post.id}>
                <img src={post.imageDataUrl} alt={post.title} />
                <div className="wall-card-body">
                  <h3>{post.title}</h3>
                  <p>{post.note || "Pixel Studio upload"}</p>
                  <div className="wall-card-meta">
                    <span>{post.author}</span>
                    <span>{formatDate(post.createdAt)}</span>
                  </div>
                  {post.canDelete ? (
                    <div className="hero-actions">
                      <button
                        className="button ghost compact"
                        type="button"
                        onClick={() => void handleDelete(post.id)}
                        disabled={deletingId === post.id}
                      >
                        {deletingId === post.id ? "Removing..." : "Remove post"}
                      </button>
                    </div>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="status-banner secondary">
            {loading ? "Loading gallery..." : "The wall is ready for the first new upload."}
          </div>
        )}
      </section>
    </div>
  );
}
