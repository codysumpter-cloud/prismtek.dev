import type { ActivityEntry } from "../shared";

function relativeTime(value: string) {
  const seconds = Math.max(1, Math.round((Date.now() - Date.parse(value)) / 1000));
  if (seconds < 60) {
    return `${seconds}s ago`;
  }
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 48) {
    return `${hours}h ago`;
  }
  return `${Math.round(hours / 24)}d ago`;
}

function initialsForName(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function RecentActivityFeed({
  title,
  description,
  entries
}: {
  title: string;
  description: string;
  entries: ActivityEntry[];
}) {
  return (
    <section className="panel compact arcade-surface-card">
      <h2 className="section-title">{title}</h2>
      <p className="section-body">{description}</p>
      {entries.length === 0 ? (
        <div className="status-banner secondary">No recent runs yet. The feed updates after accepted rounds land.</div>
      ) : (
        <div className="arcade-feed-list">
          {entries.map((entry) => (
            <article className="arcade-feed-card arcade-feed-card--activity" key={entry.id}>
              <div className="arcade-avatar">{initialsForName(entry.displayName)}</div>
              <div className="arcade-feed-copy">
                <strong>
                  {entry.displayName} <span>{relativeTime(entry.createdAt)}</span>
                </strong>
                <p>
                  {entry.score.toLocaleString()} in {entry.gameId.replace(/-/g, " ")}
                </p>
                <span>{entry.detail}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
