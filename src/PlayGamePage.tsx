import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { fetchJson, useDocumentTitle } from "./liveShared";
import {
  formatModeLabel,
  formatWindowLabel,
  getGameCatalogEntry,
  getLegacyGamePath,
  type ChallengeEntry,
  type ChallengesApiPayload,
  type LeaderboardEntry,
  type LeaderboardsApiPayload,
  type PlayerProfile,
  type ProfileApiPayload
} from "./gamePlatform";

type LeaderboardWindow = "daily" | "weekly" | "all-time";

type SessionPayload = {
  ok: boolean;
  playerName: string;
  playerKey: string;
  profile: PlayerProfile;
};

export function PlayGamePage() {
  const { slug = "" } = useParams();
  const [searchParams] = useSearchParams();
  const activeChallengeId = searchParams.get("challenge");
  const game = getGameCatalogEntry(slug);
  useDocumentTitle(game ? `${game.name} | Prismtek` : "Game Hub | Prismtek");

  const [session, setSession] = useState<SessionPayload | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [nameDraft, setNameDraft] = useState("Guest");
  const [windowKey, setWindowKey] = useState<LeaderboardWindow>("all-time");
  const [leaderboards, setLeaderboards] = useState<Record<LeaderboardWindow, LeaderboardEntry[]>>({
    daily: [],
    weekly: [],
    "all-time": []
  });
  const [challenges, setChallenges] = useState<ChallengeEntry[]>([]);
  const [challengeScore, setChallengeScore] = useState("25");
  const [challengeStatus, setChallengeStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!game) {
      return;
    }
    const activeGame = game;

    let cancelled = false;

    async function load() {
      try {
        const sessionPayload = await fetchJson<SessionPayload>("/wp-json/prismtek/v1/session");
        const [daily, weekly, allTime, challengePayload] = await Promise.all([
          fetchJson<LeaderboardsApiPayload>(
            `/wp-json/prismtek/v1/leaderboards?game=${activeGame.slug}&window=daily&limit=8`
          ),
          fetchJson<LeaderboardsApiPayload>(
            `/wp-json/prismtek/v1/leaderboards?game=${activeGame.slug}&window=weekly&limit=8`
          ),
          fetchJson<LeaderboardsApiPayload>(
            `/wp-json/prismtek/v1/leaderboards?game=${activeGame.slug}&window=all-time&limit=8`
          ),
          fetchJson<ChallengesApiPayload>(
            `/wp-json/prismtek/v1/challenges?game=${activeGame.slug}&limit=12&playerKey=${sessionPayload.playerKey}`
          )
        ]);

        if (!cancelled) {
          setSession(sessionPayload);
          setProfile(sessionPayload.profile);
          setNameDraft(sessionPayload.profile.displayName);
          setLeaderboards({
            daily: daily.entries,
            weekly: weekly.entries,
            "all-time": allTime.entries
          });
          setChallenges(challengePayload.challenges);
          setError(null);
        }
      } catch (nextError) {
        if (!cancelled) {
          setError(nextError instanceof Error ? nextError.message : "Game hub could not load.");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [game]);

  useEffect(() => {
    if (!session || typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem("pixel_player_name", session.playerName);
    window.localStorage.setItem("pixel_player_key", session.playerKey);
  }, [session]);

  const activeChallenge = useMemo(
    () => challenges.find((challenge) => challenge.id === activeChallengeId) ?? null,
    [activeChallengeId, challenges]
  );

async function refreshCompetition() {
  if (!game || !session) {
    return;
  }
    const activeGame = game;

  const [daily, weekly, allTime, challengePayload] = await Promise.all([
      fetchJson<LeaderboardsApiPayload>(`/wp-json/prismtek/v1/leaderboards?game=${activeGame.slug}&window=daily&limit=8`),
      fetchJson<LeaderboardsApiPayload>(`/wp-json/prismtek/v1/leaderboards?game=${activeGame.slug}&window=weekly&limit=8`),
      fetchJson<LeaderboardsApiPayload>(
        `/wp-json/prismtek/v1/leaderboards?game=${activeGame.slug}&window=all-time&limit=8`
      ),
      fetchJson<ChallengesApiPayload>(
        `/wp-json/prismtek/v1/challenges?game=${activeGame.slug}&limit=12&playerKey=${session.playerKey}`
      )
    ]);
    setLeaderboards({
      daily: daily.entries,
      weekly: weekly.entries,
      "all-time": allTime.entries
    });
    setChallenges(challengePayload.challenges);
  }

  async function handleSaveName() {
    if (!nameDraft.trim()) {
      return;
    }

    const payload = await fetchJson<ProfileApiPayload>("/wp-json/prismtek/v1/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ displayName: nameDraft.trim() })
    });
    setProfile(payload.profile);
    setSession((current) =>
      current
        ? {
            ...current,
            playerName: payload.profile.displayName,
            profile: payload.profile
          }
        : current
    );
    if (typeof window !== "undefined") {
      window.localStorage.setItem("pixel_player_name", payload.profile.displayName);
    }
  }

  async function handleCreateChallenge() {
    if (!game || !challengeScore.trim()) {
      return;
    }

    const scoreToBeat = Number.parseInt(challengeScore, 10);
    if (!Number.isFinite(scoreToBeat) || scoreToBeat <= 0) {
      setChallengeStatus("Enter a real score to beat.");
      return;
    }

    const payload = await fetchJson<{ ok: boolean; challenge: ChallengeEntry }>("/wp-json/prismtek/v1/challenges", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        game: game.slug,
        mode: game.competition.modes[0],
        scoreToBeat
      })
    });
    setChallengeStatus(`Challenge created: ${payload.challenge.id}`);
    await refreshCompetition();
  }

  async function handleClaimChallenge(challengeId: string) {
    const payload = await fetchJson<{ ok: boolean; challenge: ChallengeEntry }>(
      `/wp-json/prismtek/v1/challenges/${challengeId}/claim`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({})
      }
    );
    setChallengeStatus(
      payload.challenge.state === "won"
        ? `Challenge cleared by ${payload.challenge.winnerName}.`
        : "Challenge checked. Post a better score and try again."
    );
    await refreshCompetition();
  }

  if (!game) {
    return (
      <section className="hero not-found">
        <span className="eyebrow">Unknown game</span>
        <h1>This game is not registered yet.</h1>
        <div className="hero-actions">
          <Link className="button primary" to="/arcade-games/">
            Back to arcade games
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Shared competition wrapper</span>
        <div className="hero-grid">
          <div>
            <h1>{game.name}</h1>
            <p className="hero-copy">{game.description}</p>
            <div className="hero-actions">
              <a className="button primary" href={getLegacyGamePath(game.slug)}>
                Open standalone build
              </a>
              <Link className="button secondary" to="/arcade-games/">
                Browse arcade
              </Link>
              <Link className="button ghost" to="/community-center/">
                Community Center
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>Competition layer</h2>
            <p className="body-copy">
              Metric: {game.competition.metricLabel}. Modes:{" "}
              {game.competition.modes.map((mode) => formatModeLabel(mode)).join(", ")}. Async
              challenges: {game.competition.asyncChallenges ? "yes" : "no"}.
            </p>
            <p className="body-copy">
              Device support: {game.compatibility.chromebook ? "Chromebook-ready" : "not optimized"}
              , {game.compatibility.touch ? " touch" : " no touch"}, {game.compatibility.keyboard ? " keyboard" : ""}.
            </p>
            {error ? <p className="chat-error">{error}</p> : null}
          </div>
        </div>
      </section>

      <section className="play-shell">
        <div className="play-surface panel">
          <div className="play-surface-top">
            <div>
              <h2 className="section-title">Game runtime</h2>
              <p className="section-body">
                The game still runs from its preserved browser-first build, while the wrapper here
                owns identity, boards, and async duels.
              </p>
            </div>
            <button className="button ghost" type="button" onClick={() => void refreshCompetition()}>
              Refresh boards
            </button>
          </div>
          {activeChallenge ? (
            <div className="status-banner">
              Challenge active: beat {activeChallenge.scoreToBeat} {game.competition.metricLabel}.
            </div>
          ) : null}
          <div className="legacy-frame-shell">
            <iframe
              className="legacy-game-frame"
              src={getLegacyGamePath(game.slug)}
              title={`${game.name} game runtime`}
              loading="lazy"
            />
          </div>
        </div>

        <aside className="play-sidebar">
          <section className="panel">
            <h2 className="section-title">Player profile</h2>
            <label className="chat-label" htmlFor="gamehub-name">
              Display name
            </label>
            <input
              id="gamehub-name"
              className="chat-input short"
              value={nameDraft}
              onChange={(event) => setNameDraft(event.target.value.slice(0, 40))}
            />
            <div className="card-actions">
              <button className="button secondary" type="button" onClick={() => void handleSaveName()}>
                Save name
              </button>
            </div>
            {profile ? (
              <ul className="bullet-list compact">
                <li>Total runs: {profile.progression.totalRuns}</li>
                <li>Total score: {profile.progression.totalScore}</li>
                <li>Loadouts: {Object.keys(profile.loadouts).length}</li>
              </ul>
            ) : null}
          </section>

          <section className="panel">
            <h2 className="section-title">Leaderboards</h2>
            <div className="meta-pill-row">
              {(["daily", "weekly", "all-time"] as const).map((item) => (
                <button
                  className={`button ${windowKey === item ? "primary" : "ghost"} compact`}
                  key={item}
                  type="button"
                  onClick={() => setWindowKey(item)}
                >
                  {formatWindowLabel(item)}
                </button>
              ))}
            </div>
            <ol className="leaderboard-list">
              {(leaderboards[windowKey] || []).map((entry) => (
                <li key={entry.id}>
                  <span>{entry.playerName}</span>
                  <strong>{entry.score}</strong>
                </li>
              ))}
            </ol>
          </section>

          <section className="panel">
            <h2 className="section-title">Async challenges</h2>
            <label className="chat-label" htmlFor="challenge-score">
              Score to beat
            </label>
            <input
              id="challenge-score"
              className="chat-input short"
              value={challengeScore}
              onChange={(event) => setChallengeScore(event.target.value.replace(/[^\d]/g, "").slice(0, 6))}
            />
            <div className="card-actions">
              <button className="button primary" type="button" onClick={() => void handleCreateChallenge()}>
                Create challenge
              </button>
            </div>
            {challengeStatus ? <div className="status-banner secondary">{challengeStatus}</div> : null}
            <div className="challenge-list">
              {challenges.map((challenge) => (
                <article className="challenge-card" key={challenge.id}>
                  <div className="challenge-card-top">
                    <strong>{challenge.challengerName}</strong>
                    <span className={`status-chip ${challenge.state === "won" ? "ok" : "muted"}`}>
                      {challenge.state}
                    </span>
                  </div>
                  <p>
                    Beat <strong>{challenge.scoreToBeat}</strong> in {formatModeLabel(challenge.mode)}.
                  </p>
                  <div className="card-actions">
                    <Link className="button ghost compact" to={`/play/${game.slug}/?challenge=${challenge.id}`}>
                      Open duel
                    </Link>
                    <button className="button secondary compact" type="button" onClick={() => void handleClaimChallenge(challenge.id)}>
                      Check result
                    </button>
                  </div>
                </article>
              ))}
              {!challenges.length ? <p className="section-body">No open challenges yet for this game.</p> : null}
            </div>
          </section>
        </aside>
      </section>
    </div>
  );
}
