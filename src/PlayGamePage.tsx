import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { fetchJson, useDocumentTitle } from "./liveShared";
import {
  buildCabinetBadges,
  formatModeLabel,
  formatWindowLabel,
  getCabinetGuide,
  getCabinetSummary,
  getDeviceLabels,
  getGameCatalogEntry,
  getLegacyGamePath,
  getQuickStartSteps,
  getSupportedInputLabels,
  type ChallengeEntry,
  type ChallengesApiPayload,
  type LeaderboardEntry,
  type LeaderboardsApiPayload,
  type LeaderboardWindow,
  type PlayerProfile,
  type ProfileApiPayload
} from "./gamePlatform";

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
  useDocumentTitle(game ? `${game.name} | Prismtek` : "Arcade Game | Prismtek");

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
  const cabinetRef = useRef<HTMLDivElement | null>(null);
  const cabinetFrameRef = useRef<HTMLIFrameElement | null>(null);
  const [cabinetFocused, setCabinetFocused] = useState(false);
  const [expandedView, setExpandedView] = useState(false);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [sidebarPanel, setSidebarPanel] = useState<"start" | "boards" | "duels" | "tag">(
    activeChallengeId ? "duels" : "start"
  );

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
          setError(nextError instanceof Error ? nextError.message : "Game page could not load.");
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

  const inputs = useMemo(() => (game ? getSupportedInputLabels(game) : []), [game]);
  const devices = useMemo(() => (game ? getDeviceLabels(game) : []), [game]);
  const steps = useMemo(() => (game ? getQuickStartSteps(game) : []), [game]);
  const badges = useMemo(() => (game ? buildCabinetBadges(game) : []), [game]);
  const guide = useMemo(() => (game ? getCabinetGuide(game) : null), [game]);
  const heroBoard = leaderboards["all-time"][0] ?? null;
  const activeBoardEntries = leaderboards[windowKey] || [];

  useEffect(() => {
    if (activeChallengeId) {
      setSidebarPanel("duels");
    }
  }, [activeChallengeId]);

  useEffect(() => {
    function syncFullscreenState() {
      const documentWithWebkit = document as Document & { webkitFullscreenElement?: Element | null };
      setNativeFullscreen(Boolean(document.fullscreenElement || documentWithWebkit.webkitFullscreenElement));
    }

    syncFullscreenState();
    document.addEventListener("fullscreenchange", syncFullscreenState);
    document.addEventListener("webkitfullscreenchange", syncFullscreenState as EventListener);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreenState);
      document.removeEventListener("webkitfullscreenchange", syncFullscreenState as EventListener);
    };
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    document.body.classList.toggle("arcade-immersive-mode", expandedView);
    return () => {
      document.body.classList.remove("arcade-immersive-mode");
    };
  }, [expandedView]);

  async function refreshCompetition() {
    if (!game || !session) {
      return;
    }

    const [daily, weekly, allTime, challengePayload] = await Promise.all([
      fetchJson<LeaderboardsApiPayload>(`/wp-json/prismtek/v1/leaderboards?game=${game.slug}&window=daily&limit=8`),
      fetchJson<LeaderboardsApiPayload>(`/wp-json/prismtek/v1/leaderboards?game=${game.slug}&window=weekly&limit=8`),
      fetchJson<LeaderboardsApiPayload>(`/wp-json/prismtek/v1/leaderboards?game=${game.slug}&window=all-time&limit=8`),
      fetchJson<ChallengesApiPayload>(
        `/wp-json/prismtek/v1/challenges?game=${game.slug}&limit=12&playerKey=${session.playerKey}`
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

    try {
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

      setChallengeStatus("Arcade tag updated.");
    } catch (nextError) {
      setChallengeStatus(nextError instanceof Error ? nextError.message : "Could not save name.");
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

    try {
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
    } catch (nextError) {
      setChallengeStatus(nextError instanceof Error ? nextError.message : "Could not create challenge.");
    }
  }

  async function handleClaimChallenge(challengeId: string) {
    try {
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
    } catch (nextError) {
      setChallengeStatus(nextError instanceof Error ? nextError.message : "Could not check challenge.");
    }
  }

  async function handleEnterFullscreen() {
    const shell = cabinetRef.current;
    const documentWithWebkit = document as Document & {
      webkitExitFullscreen?: (() => Promise<void>) | (() => void);
      webkitFullscreenElement?: Element | null;
    };
    const shellWithWebkit = shell as (HTMLDivElement & {
      webkitRequestFullscreen?: (() => Promise<void>) | (() => void);
    }) | null;
    const alreadyFullscreen = Boolean(document.fullscreenElement || documentWithWebkit.webkitFullscreenElement);

    if (alreadyFullscreen) {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (documentWithWebkit.webkitExitFullscreen) {
        await documentWithWebkit.webkitExitFullscreen();
      }
      return;
    }

    if (expandedView) {
      setExpandedView(false);
      return;
    }

    setCabinetFocused(true);
    requestAnimationFrame(() => cabinetFrameRef.current?.focus?.());

    try {
      if (shell?.requestFullscreen) {
        await shell.requestFullscreen();
        return;
      }

      if (shellWithWebkit?.webkitRequestFullscreen) {
        await shellWithWebkit.webkitRequestFullscreen();
        return;
      }
    } catch {
      // Safari iOS and restricted browsers can reject fullscreen requests.
    }

    setExpandedView(true);
  }

  function handleTakeControl() {
    setCabinetFocused(true);
    cabinetFrameRef.current?.focus?.();
  }

  const isExpanded = expandedView || nativeFullscreen;

  function handleOpenWindow() {
    if (typeof window === "undefined" || !game) {
      return;
    }

    window.open(getLegacyGamePath(game.slug), "_blank", "noopener,noreferrer");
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
    <div className="route-stack cabinet-route">
      <section className="hero cabinet-hero">
        <div className="hero-grid">
          <div>
            <span className="eyebrow">Arcade game</span>
            <h1>{game.name}</h1>
            <p className="hero-copy">{game.description}</p>
            <div className="hero-actions">
              <button className="button primary" type="button" onClick={() => void handleEnterFullscreen()}>
                {isExpanded ? "Close expanded view" : "Expand game"}
              </button>
              <button className="button secondary" type="button" onClick={handleOpenWindow}>
                Open in window
              </button>
              <Link className="button ghost" to="/arcade-games/">
                Back to arcade
              </Link>
            </div>
            <div className="arcade-metric-row">
              {badges.map((badge) => (
                <span className={`tone-chip ${badge.tone}`} key={`${game.slug}-${badge.label}`}>
                  {badge.label}
                </span>
              ))}
            </div>
          </div>

          <div className="arcade-venue-card">
            <h2>How this game works</h2>
            <ol className="arcade-how-list">
              {steps.slice(0, 3).map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <div className="cabinet-input-row">
              {inputs.map((input) => (
                <span className="status-chip muted" key={`${game.slug}-${input}`}>
                  {input}
                </span>
              ))}
              {devices.map((device) => (
                <span className="status-chip muted" key={`${game.slug}-${device}`}>
                  {device}
                </span>
              ))}
            </div>
            <p className="section-body">{getCabinetSummary(game)}</p>
          </div>
        </div>
      </section>

      <section className="play-shell play-shell--arcade">
        <div className="play-surface panel">
          <div className="play-surface-top">
            <div>
              <h2 className="section-title">Live game</h2>
              <p className="section-body">
                Start playing, post a clean run, and let the shared arcade layer handle the wall,
                challenges, and your arcade tag without burying the playfield in menus.
              </p>
            </div>
            <div className="card-actions cabinet-actions">
              <button className="button ghost compact" type="button" onClick={() => void refreshCompetition()}>
                Refresh boards
              </button>
              <button className="button ghost compact" type="button" onClick={() => void handleEnterFullscreen()}>
                {isExpanded ? "Close expanded view" : "Expand game"}
              </button>
            </div>
          </div>

          <div className="cabinet-quickstrip">
            <span className="status-chip ok">1. Start the game</span>
            <span className="status-chip muted">
              2. Post {game.competition.metricLabel} automatically
            </span>
            <span className="status-chip muted">3. Open a challenge when you want the rematch</span>
          </div>

          {activeChallenge ? (
            <div className="status-banner">
              Challenge active: beat {activeChallenge.scoreToBeat} {game.competition.metricLabel}.
            </div>
          ) : null}

          <div className={`cabinet-frame-shell${expandedView ? " is-immersive" : ""}`} ref={cabinetRef}>
            <div className="cabinet-frame-header">
              <div>
                <strong>{game.name}</strong>
                <span>{game.competition.metricLabel}</span>
              </div>
              <div>
                {heroBoard ? (
                  <span>
                    Top player: {heroBoard.playerName} - {heroBoard.score}
                  </span>
                ) : (
                    <span>First score wins the wall.</span>
                )}
              </div>
            </div>
            {!cabinetFocused ? (
              <div className="cabinet-focus-overlay">
                <div className="cabinet-focus-card">
                  <span className="eyebrow">Ready player one</span>
                  <h3>Start playing</h3>
                  <p>{guide?.startPrompt ?? "Tap into the game and start playing."}</p>
                  <p className="cabinet-focus-meta">
                    Leaderboards and challenges stay outside the game so the playfield stays readable on mobile
                    and desktop.
                  </p>
                  <button className="button primary" type="button" onClick={handleTakeControl}>
                    Start game
                  </button>
                </div>
              </div>
            ) : null}
            <iframe
              allowFullScreen
              className="legacy-game-frame"
              ref={cabinetFrameRef}
              src={getLegacyGamePath(game.slug)}
              tabIndex={-1}
              title={`${game.name} live game`}
              loading="lazy"
            />
          </div>
          {error ? <p className="chat-error">{error}</p> : null}
        </div>

        <aside className="play-sidebar cabinet-sidebar">
          <section className="panel cabinet-sidebar-shell">
            <div className="cabinet-sidebar-tabs">
              {[
                ["start", "Start here"],
                ["boards", "Leaderboards"],
                ["duels", "Duels"],
                ["tag", "Arcade tag"]
              ].map(([value, label]) => (
                <button
                  className={`button ${sidebarPanel === value ? "primary" : "ghost"} compact`}
                  key={value}
                  type="button"
                  onClick={() => setSidebarPanel(value as "start" | "boards" | "duels" | "tag")}
                >
                  {label}
                </button>
              ))}
            </div>

            {sidebarPanel === "start" ? (
              <div className="cabinet-sidebar-stage">
                <h2 className="section-title">Start here</h2>
                <div className="coach-grid">
                  <div className="status">
                    <strong>Win condition</strong>
                    <p>{guide?.objective ?? `Push the best ${game.competition.metricLabel} run you can.`}</p>
                  </div>
                  <div className="status">
                    <strong>Mastery note</strong>
                    <p>{guide?.masteryPrompt ?? "Read ahead and keep your resets calm."}</p>
                  </div>
                  <div className="status">
                    <strong>Leaderboard rules</strong>
                    <p>{guide?.leaderboardPrompt ?? `This game ranks by ${game.competition.metricLabel}.`}</p>
                  </div>
                  <div className="status">
                    <strong>Input support</strong>
                    <p>
                      {inputs.length ? inputs.join(", ") : "Browser controls"}
                      {devices.length ? ` | ${devices.join(", ")}` : ""}
                    </p>
                  </div>
                </div>
                <ol className="arcade-how-list arcade-how-list--compact">
                  {steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
            ) : null}

            {sidebarPanel === "boards" ? (
              <div className="cabinet-sidebar-stage">
                <div className="cabinet-sidebar-heading">
                  <h2 className="section-title">Leaderboards</h2>
                  <span className="status-chip muted">{game.competition.metricLabel}</span>
                </div>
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
                <ol className="leaderboard-list leaderboard-list--cabinet">
                  {activeBoardEntries.length ? (
                    activeBoardEntries.map((entry) => (
                      <li key={entry.id}>
                        <span>
                          {entry.playerName}
                          <small>{formatModeLabel(entry.mode)}</small>
                        </span>
                        <strong>{entry.score}</strong>
                      </li>
                    ))
                  ) : (
                    <li>
                      <span>No scores yet</span>
                      <strong>Open</strong>
                    </li>
                  )}
                </ol>
              </div>
            ) : null}

            {sidebarPanel === "duels" ? (
              <div className="cabinet-sidebar-stage">
                <h2 className="section-title">Challenge booth</h2>
                <p className="section-body">
                  Async duels let every game feel social without forcing real-time matchmaking.
                </p>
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
                  {challenges.length ? (
                    challenges.map((challenge) => (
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
                          <button
                            className="button secondary compact"
                            type="button"
                            onClick={() => void handleClaimChallenge(challenge.id)}
                          >
                            Check result
                          </button>
                        </div>
                      </article>
                    ))
                  ) : (
                    <p className="section-body">No open challenges yet for this game.</p>
                  )}
                </div>
              </div>
            ) : null}

            {sidebarPanel === "tag" ? (
              <div className="cabinet-sidebar-stage arcade-profile-card">
                <h2 className="section-title">Arcade tag</h2>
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
              </div>
            ) : null}
          </section>
        </aside>
      </section>
    </div>
  );
}
