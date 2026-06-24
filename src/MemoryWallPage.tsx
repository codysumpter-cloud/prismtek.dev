import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchJson, formatDate, type WallPost, useDocumentTitle } from "./liveShared";

export function MemoryWallPage() {
  useDocumentTitle("Memory Wall | Prismtek");
  const [posts, setPosts] = useState<WallPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadPosts() {
    try {
      setLoading(true);
      const payload = await fetchJson<{ posts: WallPost[] }>("/wp-json/prismtek/v1/pixel-wall?limit=18");
      setPosts(payload.posts);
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

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Public gallery</span>
        <div className="hero-grid">
          <div>
            <h1>Memory Wall</h1>
            <p className="hero-copy">
              The Memory Wall is back on the site-owned API. Pixel Studio uploads land here, and
              the gallery now lives on the React site instead of depending on WordPress routes that
              no longer exist.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/pixel-studio/">
                Create a new upload
              </Link>
              <button className="button secondary" type="button" onClick={() => void loadPosts()}>
                Refresh wall
              </button>
              <a className="button ghost" href="/memory-wall-react/">
                Open legacy wall app
              </a>
            </div>
          </div>
          <div className="hero-card">
            <h2>Wall status</h2>
            <p className="body-copy">
              {loading ? "Loading the latest wall posts..." : `${posts.length} recent uploads available.`}
            </p>
            {error ? <p className="chat-error">{error}</p> : null}
          </div>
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
