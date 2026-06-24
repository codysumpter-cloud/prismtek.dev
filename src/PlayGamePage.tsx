import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { fetchArcadeGame } from "./arcade/api";
import { GameShell } from "./arcade/components/GameShell";
import { ResultsDialog } from "./arcade/components/ResultsDialog";
import { useArcade } from "./arcade/context";
import { GAME_COMPONENTS } from "./arcade/game-catalog";
import { getActiveArcadeGame, getActiveArcadeGamePath } from "./arcade/shared";
import type { GameRoundResult } from "./arcade/types";
import { usePageMeta } from "./liveShared";

export function PlayGamePage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [immersive, setImmersive] = useState(false);
  const [restartToken, setRestartToken] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [gameView, setGameView] = useState<Awaited<ReturnType<typeof fetchArcadeGame>> | null>(null);
  const [latestResult, setLatestResult] = useState<GameRoundResult | null>(null);

  const game = useMemo(() => getActiveArcadeGame(slug), [slug]);
  const {
    bootstrap,
    localState,
    submitRun,
    getSubmissionState,
    playEffect,
    recordPlay
  } = useArcade();

  usePageMeta({
    title: game ? `${game.name} | Prismtek Arcade` : "Arcade Cabinet | Prismtek",
    description: game
      ? `${game.longPitch} Play it natively on Prismtek with live scoreboards, background score submission, and instant restarts.`
      : "This arcade cabinet is not part of the live Prismtek arcade floor.",
    path: game ? getActiveArcadeGamePath(game.id) : "/arcade-games/"
  });

  useEffect(() => {
    if (!game) {
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    recordPlay(game.id);

    fetchArcadeGame(game.id, localState.profile.playerId)
      .then((payload) => {
        if (!cancelled) {
          setGameView(payload);
        }
      })
      .catch((caughtError) => {
        if (!cancelled) {
          setError(caughtError instanceof Error ? caughtError.message : "This cabinet failed to load.");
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
  }, [game, localState.profile.playerId, recordPlay, restartToken]);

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
    const shellWithWebkit = shell as (HTMLDivElement & {
      webkitRequestFullscreen?: (() => Promise<void>) | (() => void);
    }) | null;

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

  if (!game) {
    return (
      <section className="hero arcade-route">
        <div className="hero-grid">
          <div>
            <span className="eyebrow">Arcade floor update</span>
            <h1>This cabinet is no longer on the live floor.</h1>
            <p className="hero-copy">
              The Prismtek arcade now centers on the native shared cabinets instead of a long list
              of legacy wrappers. Use the live floor to jump back into the current lineup.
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

  const GameComponent = GAME_COMPONENTS[game.id];
  const personalBest = gameView?.personalBest ?? localState.personalBests[game.id] ?? null;
  const submissionState = latestResult ? getSubmissionState(latestResult.runId) : undefined;
  const isExpanded = immersive || nativeFullscreen;

  return (
    <div className="route-stack arcade-route">
      <section className="hero arcade-cabinet-hero">
        <div className="hero-grid">
          <div>
            <span className="eyebrow">Arcade cabinet</span>
            <h1>{game.name}</h1>
            <p className="hero-copy">{game.longPitch}</p>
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
              <span className="status-chip ok">{game.atmosphere}</span>
              {personalBest !== null ? (
                <span className="status-chip muted">Personal best {personalBest.toLocaleString()}</span>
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
            game={game}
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
                    gameId: game.id,
                    runId: result.runId,
                    proofRef: result.proofRef,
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
            gameName={game.name}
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
