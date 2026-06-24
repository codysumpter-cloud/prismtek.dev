import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { fetchArcadeGame } from "./arcade/api";
import { GameShell } from "./arcade/components/GameShell";
import { ResultsDialog } from "./arcade/components/ResultsDialog";
import { useArcade } from "./arcade/context";
import { GAME_COMPONENTS } from "./arcade/game-catalog";
import { getActiveArcadeGame, getActiveArcadeGamePath } from "./arcade/shared";
import type { GameRoundResult } from "./arcade/types";
import {
  buildCabinetBadges,
  getCabinetSummary,
  getDeviceLabels,
  getGameCatalogEntry,
  getGameRuntimePath
} from "./gamePlatform";
import { usePageMeta } from "./liveShared";

function buildLegacyRuntimeSrc(slug: string, restartToken: number) {
  const basePath = getGameRuntimePath(slug, { embed: true });
  const separator = basePath.includes("?") ? "&" : "?";
  return `${basePath}${separator}refresh=${restartToken}`;
}

export function PlayGamePage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [immersive, setImmersive] = useState(false);
  const [restartToken, setRestartToken] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [gameView, setGameView] = useState<Awaited<ReturnType<typeof fetchArcadeGame>> | null>(
    null
  );
  const [latestResult, setLatestResult] = useState<GameRoundResult | null>(null);

  const activeGame = useMemo(() => getActiveArcadeGame(slug), [slug]);
  const legacyGame = useMemo(
    () => (activeGame ? null : getGameCatalogEntry(slug)),
    [activeGame, slug]
  );
  const isExpanded = immersive || nativeFullscreen;

  const {
    bootstrap,
    localState,
    submitRun,
    getSubmissionState,
    playEffect,
    recordPlay
  } = useArcade();

  usePageMeta({
    title: activeGame
      ? `${activeGame.name} | Prismtek Arcade`
      : legacyGame
        ? `${legacyGame.name} | Prismtek Arcade`
        : "Arcade Cabinet | Prismtek",
    description: activeGame
      ? `${activeGame.longPitch} Play it natively on Prismtek with live scoreboards, background score submission, and instant restarts.`
      : legacyGame
        ? `${legacyGame.description} Launch the preserved Prismtek cabinet directly from the Arcade tab.`
        : "This arcade cabinet is not part of the live Prismtek arcade floor.",
    path:
      activeGame != null
        ? getActiveArcadeGamePath(activeGame.id)
        : legacyGame != null
          ? `/play/${legacyGame.slug}/`
          : "/arcade-games/"
  });

  useEffect(() => {
    if (!activeGame) {
      setLoading(false);
      setError(null);
      setGameView(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    recordPlay(activeGame.id);

    fetchArcadeGame(activeGame.id, localState.profile.playerId)
      .then((payload) => {
        if (!cancelled) {
          setGameView(payload);
        }
      })
      .catch((caughtError) => {
        if (!cancelled) {
          setError(
            caughtError instanceof Error ? caughtError.message : "This cabinet failed to load."
          );
          setGameView(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeGame, localState.profile.playerId, recordPlay, restartToken]);

  useEffect(() => {
    function syncFullscreenState() {
      const documentWithWebkit = document as Document & { webkitFullscreenElement?: Element | null };
      setNativeFullscreen(
        Boolean(document.fullscreenElement || documentWithWebkit.webkitFullscreenElement)
      );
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

    document.body.classList.toggle("arcade-immersive-mode", immersive);
    return () => {
      document.body.classList.remove("arcade-immersive-mode");
    };
  }, [immersive]);

  async function toggleFullscreen() {
    const shell = stageRef.current;
    const documentWithWebkit = document as Document & {
      webkitExitFullscreen?: (() => Promise<void>) | (() => void);
      webkitFullscreenElement?: Element | null;
    };
    const shellWithWebkit = shell as
      | (HTMLDivElement & {
          webkitRequestFullscreen?: (() => Promise<void>) | (() => void);
        })
      | null;

    if (nativeFullscreen) {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (documentWithWebkit.webkitExitFullscreen) {
        await documentWithWebkit.webkitExitFullscreen();
      }
      return;
    }

    if (immersive) {
      setImmersive(false);
      return;
    }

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
      // Some mobile browsers reject fullscreen on arbitrary elements.
    }

    setImmersive(true);
  }

  if (!activeGame && !legacyGame) {
    return (
      <section className="hero arcade-route">
        <div className="hero-grid">
          <div>
            <span className="eyebrow">Arcade floor update</span>
            <h1>This cabinet is not on the arcade floor.</h1>
            <p className="hero-copy">
              Use the Arcade page to launch the current native lineup and the preserved Prismtek
              catalog.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/arcade-games/">
                Back to arcade
              </Link>
              <Link className="button ghost" to="/community-center/">
                Open community hub
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <h2>Live lineup</h2>
            <div className="quick-links">
              <Link className="pill-link" to={getActiveArcadeGamePath("flappy-pixel")}>
                Flappy Pixel
              </Link>
              <Link className="pill-link" to={getActiveArcadeGamePath("crossy-pixel")}>
                Crossy Pixel
              </Link>
              <Link className="pill-link" to={getActiveArcadeGamePath("pixel-snake")}>
                Pixel Snake
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!activeGame && legacyGame) {
    const runtimeSrc = buildLegacyRuntimeSrc(legacyGame.slug, restartToken);
    const runtimePath = getGameRuntimePath(legacyGame.slug);
    const badges = buildCabinetBadges(legacyGame);
    const deviceLabels = getDeviceLabels(legacyGame);
    const controlLabels = [
      legacyGame.compatibility.keyboard ? "Keyboard" : null,
      legacyGame.compatibility.mouse ? "Mouse" : null,
      legacyGame.compatibility.touch ? "Touch" : null,
      legacyGame.compatibility.controller ? "Controller" : null
    ].filter((value): value is string => Boolean(value));

    return (
      <div className="route-stack cabinet-route">
        <section className="hero arcade-cabinet-hero">
          <div className="hero-grid">
            <div>
              <span className="eyebrow">Preserved cabinet</span>
              <h1>{legacyGame.name}</h1>
              <p className="hero-copy">{legacyGame.description}</p>
              <div className="hero-actions">
                <button
                  className="button primary"
                  type="button"
                  onClick={() => void toggleFullscreen()}
                >
                  {isExpanded ? "Exit fullscreen" : "Make fullscreen"}
                </button>
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => setRestartToken((value) => value + 1)}
                >
                  Reload cabinet
                </button>
                <Link className="button ghost" to="/arcade-games/">
                  Back to arcade
                </Link>
              </div>
              <div className="status-chip-row">
                {badges.map((badge) => (
                  <span className="status-chip muted" key={`${legacyGame.slug}-${badge.label}`}>
                    {badge.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="hero-card arcade-lobby-callout">
              <h2>Cabinet notes</h2>
              <p className="body-copy">
                This game still ships from the preserved Prismtek runtime, so it stays playable even
                when it is not one of the five native live-floor cabinets.
              </p>
              <p className="body-copy">{getCabinetSummary(legacyGame)}</p>
              <div className="hero-actions">
                <a className="button ghost compact" href={runtimePath} target="_blank" rel="noreferrer">
                  Open direct runtime
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="play-shell play-shell--arcade">
          <section className="play-surface">
            <div
              className={`cabinet-frame-shell${isExpanded ? " is-immersive" : ""}`}
              ref={stageRef}
            >
              <iframe
                key={runtimeSrc}
                className="legacy-game-frame"
                src={runtimeSrc}
                title={legacyGame.name}
                allowFullScreen
              />
            </div>
          </section>

          <aside className="play-sidebar">
            <article className="panel compact challenge-card cabinet-sidebar-shell">
              <div className="cabinet-sidebar-heading">
                <h2 className="section-title">Play profile</h2>
              </div>
              <p className="section-body">{legacyGame.summary}</p>
              <div className="status-chip-row">
                {deviceLabels.map((label) => (
                  <span className="status-chip muted" key={`${legacyGame.slug}-${label}`}>
                    {label}
                  </span>
                ))}
              </div>
              <div className="status-chip-row">
                {controlLabels.map((label) => (
                  <span className="status-chip muted" key={`${legacyGame.slug}-${label}`}>
                    {label}
                  </span>
                ))}
              </div>
            </article>

            <article className="panel compact challenge-card cabinet-sidebar-shell">
              <div className="cabinet-sidebar-heading">
                <h2 className="section-title">Competition</h2>
              </div>
              <p className="section-body">
                Metric: <strong>{legacyGame.competition.metricLabel}</strong>
              </p>
              <ul className="bullet-list compact">
                {legacyGame.competition.modes.map((mode) => (
                  <li key={`${legacyGame.slug}-${mode}`}>{mode}</li>
                ))}
              </ul>
            </article>

            <article className="panel compact challenge-card cabinet-sidebar-shell">
              <div className="cabinet-sidebar-heading">
                <h2 className="section-title">Why this page works now</h2>
              </div>
              <p className="section-body">
                The old route only accepted the native live-floor slugs. This cabinet now loads from
                the preserved game catalog instead of getting bounced as unavailable.
              </p>
            </article>
          </aside>
        </section>
      </div>
    );
  }

  if (!activeGame) {
    return null;
  }

  const currentGame = activeGame;
  const GameComponent = GAME_COMPONENTS[currentGame.id];
  const personalBest = gameView?.personalBest ?? localState.personalBests[currentGame.id] ?? null;
  const submissionState = latestResult ? getSubmissionState(latestResult.runId) : undefined;

  return (
    <div className="route-stack arcade-route">
      <section className="hero arcade-cabinet-hero">
        <div className="hero-grid">
          <div>
            <span className="eyebrow">Arcade cabinet</span>
            <h1>{currentGame.name}</h1>
            <p className="hero-copy">{currentGame.longPitch}</p>
            <div className="hero-actions">
              <button className="button primary" type="button" onClick={() => void toggleFullscreen()}>
                {isExpanded ? "Exit fullscreen" : "Make fullscreen"}
              </button>
              <button
                className="button secondary"
                type="button"
                onClick={() => {
                  setRestartToken((value) => value + 1);
                  setLatestResult(null);
                }}
              >
                Instant restart
              </button>
              <Link className="button ghost" to="/arcade-games/">
                Back to arcade
              </Link>
            </div>
            <div className="status-chip-row">
              <span className="status-chip ok">{currentGame.atmosphere}</span>
              {personalBest !== null ? (
                <span className="status-chip muted">
                  Personal best {personalBest.toLocaleString()}
                </span>
              ) : (
                <span className="status-chip muted">No personal best yet</span>
              )}
              <span className="status-chip muted">
                {gameView?.challenge?.title ?? "Loading today’s challenge"}
              </span>
            </div>
          </div>

          <div className="hero-card arcade-lobby-callout">
            <h2>Cabinet notes</h2>
            <p className="body-copy">
              Scores submit in the background right after each round, so replay never waits on the
              network.
            </p>
            <p className="body-copy">
              Public boards update from verified runs only. Impossible scores do not land.
            </p>
            {error ? <p className="chat-error">{error}</p> : null}
          </div>
        </div>
      </section>

      {loading ? (
        <section className="panel arcade-surface-card">
          <h2 className="section-title">Loading cabinet...</h2>
          <p className="section-body">
            Pulling the latest challenge, public boards, and your personal best.
          </p>
        </section>
      ) : error || !gameView ? (
        <section className="panel arcade-surface-card">
          <h2 className="section-title">The cabinet hit a snag.</h2>
          <p className="section-body">{error ?? "This cabinet could not load right now."}</p>
          <div className="hero-actions">
            <button
              className="button primary"
              type="button"
              onClick={() => {
                setRestartToken((value) => value + 1);
                setLatestResult(null);
              }}
            >
              Retry cabinet
            </button>
            <Link className="button ghost" to="/arcade-games/">
              Back to arcade
            </Link>
          </div>
        </section>
      ) : (
        <>
          <GameShell
            game={currentGame}
            personalBest={personalBest}
            challengeLabel={gameView.challenge.title}
            leaderboard={gameView.leaderboard}
            recentActivity={gameView.recentActivity}
          >
            <div className={`arcade-native-stage${isExpanded ? " is-immersive" : ""}`} ref={stageRef}>
              <div className="arcade-native-stage-top">
                <div className="status-chip-row">
                  <span className="status-chip muted">Challenge seed {gameView.challenge.seed}</span>
                  <span className="status-chip muted">
                    {localState.profile.displayName || bootstrap?.displayName || "Guest"}
                  </span>
                </div>
                <div className="hero-actions">
                  <button className="button ghost compact" type="button" onClick={() => void toggleFullscreen()}>
                    {isExpanded ? "Exit fullscreen" : "Make fullscreen"}
                  </button>
                  <button
                    className="button ghost compact"
                    type="button"
                    onClick={() => {
                      setRestartToken((value) => value + 1);
                      setLatestResult(null);
                    }}
                  >
                    Restart
                  </button>
                </div>
              </div>

              <GameComponent
                challengeId={gameView.challenge.id}
                challengeSeed={gameView.challenge.seed}
                settings={localState.settings}
                personalBest={personalBest}
                restartToken={restartToken}
                playEffect={playEffect}
                onComplete={(result) => {
                  setLatestResult(result);
                  void submitRun({
                    gameId: currentGame.id,
                    runId: result.runId,
                    score: result.score,
                    stats: result.stats,
                    endedAt: result.endedAt,
                    challengeId: result.challengeId,
                    mode: result.mode
                  });
                }}
              />

              <div className="arcade-native-stage-note">
                Runs keep posting in the background after game over. If the network drops, your
                score stays queued locally and retries automatically.
              </div>
            </div>
          </GameShell>

          <ResultsDialog
            open={Boolean(latestResult)}
            onClose={() => setLatestResult(null)}
            gameName={currentGame.name}
            result={latestResult}
            submissionState={submissionState}
            personalBest={personalBest}
            onReplay={() => {
              setLatestResult(null);
              setRestartToken((value) => value + 1);
            }}
            onNextChallenge={() => {
              if (bootstrap?.featuredChallenge) {
                navigate(getActiveArcadeGamePath(bootstrap.featuredChallenge.gameId));
                return;
              }
              navigate("/arcade-games/");
            }}
          />
        </>
      )}
    </div>
  );
}
