import { useEffect, useMemo, useRef, useState } from "react";

import { computeCanonicalScore, createRunId } from "../shared";
import { PlayfieldFrame } from "../components/PlayfieldFrame";
import type { ArcadeGameComponentProps } from "../types";
import { createSeededRandom } from "../random";
import { useAnimationFrame } from "../useAnimationFrame";

const WIDTH = 420;
const HEIGHT = 640;
const BIRD_X = 110;
const GHOST_KEY = "prismtek.arcade.flappy.ghost";

type Pipe = {
  x: number;
  gapY: number;
  gapHeight: number;
  width: number;
  scored: boolean;
  star?: { x: number; y: number; taken: boolean };
};

type GhostRun = {
  bestScore: number;
  frames: Array<{ t: number; y: number }>;
};

type FlappyState = {
  status: "ready" | "running" | "paused" | "ended";
  birdY: number;
  birdVelocity: number;
  pipes: Pipe[];
  spawnTimer: number;
  elapsedMs: number;
  flaps: number;
  gates: number;
  bonusStars: number;
  nearMisses: number;
  combo: number;
  chainPeak: number;
  collisions: number;
  screenShake: number;
  ghostFrames: Array<{ t: number; y: number }>;
  ghostSampleTimer: number;
};

function createInitialState(): FlappyState {
  return {
    status: "ready",
    birdY: HEIGHT / 2,
    birdVelocity: 0,
    pipes: [],
    spawnTimer: 900,
    elapsedMs: 0,
    flaps: 0,
    gates: 0,
    bonusStars: 0,
    nearMisses: 0,
    combo: 0,
    chainPeak: 0,
    collisions: 0,
    screenShake: 0,
    ghostFrames: [],
    ghostSampleTimer: 0
  };
}

function getMedal(score: number) {
  if (score >= 5600) return "Prism";
  if (score >= 4200) return "Gold";
  if (score >= 2800) return "Silver";
  if (score >= 1500) return "Bronze";
  return "Starter";
}

function loadGhost() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return JSON.parse(window.localStorage.getItem(GHOST_KEY) ?? "null") as GhostRun | null;
  } catch {
    return null;
  }
}

function saveGhost(ghost: GhostRun) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(GHOST_KEY, JSON.stringify(ghost));
}

export function FlappyPixelGame({
  challengeId,
  challengeSeed,
  restartToken,
  personalBest,
  onComplete,
  playEffect
}: ArcadeGameComponentProps<"flappy-pixel">) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<FlappyState>(createInitialState());
  const [renderState, setRenderState] = useState(createInitialState);
  const ghostRun = useMemo(() => loadGhost(), [restartToken]);

  const seededRandom = useMemo(
    () => createSeededRandom(`${challengeSeed}:${restartToken}`),
    [challengeSeed, restartToken]
  );

  const reset = () => {
    const nextState = createInitialState();
    stateRef.current = nextState;
    setRenderState(nextState);
  };

  useEffect(() => {
    reset();
  }, [restartToken, challengeSeed]);

  const score = computeCanonicalScore("flappy-pixel", {
    durationMs: renderState.elapsedMs,
    flaps: renderState.flaps,
    gates: renderState.gates,
    bonusStars: renderState.bonusStars,
    nearMisses: renderState.nearMisses,
    chainPeak: renderState.chainPeak,
    collisions: renderState.collisions,
    seed: challengeSeed
  });

  const finishRun = () => {
    const state = stateRef.current;
    if (state.status === "ended") {
      return;
    }

    state.status = "ended";
    state.collisions = 1;
    state.screenShake = 18;
    const resultScore = computeCanonicalScore("flappy-pixel", {
      durationMs: state.elapsedMs,
      flaps: state.flaps,
      gates: state.gates,
      bonusStars: state.bonusStars,
      nearMisses: state.nearMisses,
      chainPeak: state.chainPeak,
      collisions: 1,
      seed: challengeSeed
    });

    if (resultScore > (ghostRun?.bestScore ?? 0)) {
      saveGhost({
        bestScore: resultScore,
        frames: state.ghostFrames
      });
    }

    playEffect("impact");
    onComplete({
      gameId: "flappy-pixel",
      runId: createRunId(),
      score: resultScore,
      challengeId,
      endedAt: new Date().toISOString(),
      stats: {
        durationMs: state.elapsedMs,
        flaps: state.flaps,
        gates: state.gates,
        bonusStars: state.bonusStars,
        nearMisses: state.nearMisses,
        chainPeak: state.chainPeak,
        collisions: 1,
        seed: challengeSeed
      },
      summary: `You threaded ${state.gates} gates, collected ${state.bonusStars} stars, and peaked at a ${Math.max(
        1,
        state.chainPeak
      )}x center-line combo.`,
      highlight: `${getMedal(resultScore)} medal flight`
    });
    setRenderState({ ...state });
  };

  const flap = () => {
    const state = stateRef.current;
    if (state.status === "ended" || state.status === "paused") {
      return;
    }
    if (state.status === "ready") {
      state.status = "running";
    }
    state.birdVelocity = -320;
    state.flaps += 1;
    playEffect("blip");
  };

  const togglePause = () => {
    const state = stateRef.current;
    if (state.status === "running") {
      state.status = "paused";
      playEffect("pause");
    } else if (state.status === "paused") {
      state.status = "running";
      playEffect("pause");
    }
    setRenderState({ ...state });
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        event.preventDefault();
        flap();
      }
      if (event.key.toLowerCase() === "p") {
        event.preventDefault();
        togglePause();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useAnimationFrame(renderState.status === "running", (deltaMs) => {
    const state = stateRef.current;
    state.elapsedMs += deltaMs;
    state.spawnTimer -= deltaMs;
    state.ghostSampleTimer += deltaMs;
    state.screenShake = Math.max(0, state.screenShake - deltaMs * 0.04);

    state.birdVelocity += 780 * (deltaMs / 1000);
    state.birdY += state.birdVelocity * (deltaMs / 1000);

    if (state.ghostSampleTimer >= 90) {
      state.ghostSampleTimer = 0;
      state.ghostFrames.push({
        t: state.elapsedMs,
        y: state.birdY
      });
    }

    const scrollSpeed = 180 + state.gates * 3.8;
    state.pipes.forEach((pipe) => {
      pipe.x -= scrollSpeed * (deltaMs / 1000);
    });
    state.pipes = state.pipes.filter((pipe) => pipe.x + pipe.width > -40);

    if (state.spawnTimer <= 0) {
      const gapHeight = Math.max(142, 176 - state.gates * 1.6);
      const gapY = 160 + seededRandom() * (HEIGHT - 320);
      const width = 58 + Math.floor(seededRandom() * 20);
      const starChance = seededRandom();
      state.pipes.push({
        x: WIDTH + 30,
        gapY,
        gapHeight,
        width,
        scored: false,
        star:
          starChance > 0.45
            ? {
                x: WIDTH + 30 + width / 2,
                y: gapY + (seededRandom() - 0.5) * gapHeight * 0.42,
                taken: false
              }
            : undefined
      });
      state.spawnTimer = Math.max(920, 1420 - state.gates * 24);
    }

    const birdRadius = 14;
    for (const pipe of state.pipes) {
      const withinX = BIRD_X + birdRadius > pipe.x && BIRD_X - birdRadius < pipe.x + pipe.width;
      if (withinX) {
        const gapTop = pipe.gapY - pipe.gapHeight / 2;
        const gapBottom = pipe.gapY + pipe.gapHeight / 2;
        if (state.birdY - birdRadius < gapTop || state.birdY + birdRadius > gapBottom) {
          finishRun();
          return;
        }
      }

      if (!pipe.scored && pipe.x + pipe.width < BIRD_X) {
        pipe.scored = true;
        state.gates += 1;
        const edgeDistance = pipe.gapHeight / 2 - Math.abs(state.birdY - pipe.gapY);
        if (edgeDistance < 18) {
          state.nearMisses += 1;
        }
        const centered = Math.abs(state.birdY - pipe.gapY) < pipe.gapHeight * 0.16;
        state.combo = centered ? state.combo + 1 : 0;
        state.chainPeak = Math.max(state.chainPeak, state.combo);
        playEffect("coin");
      }

      if (pipe.star && !pipe.star.taken) {
        const dx = pipe.star.x - BIRD_X;
        const dy = pipe.star.y - state.birdY;
        if (dx * dx + dy * dy < 22 * 22) {
          pipe.star.taken = true;
          state.bonusStars += 1;
          playEffect("success");
        }
      }
    }

    if (state.birdY < 14 || state.birdY > HEIGHT - 14) {
      finishRun();
      return;
    }

    setRenderState({ ...state });
  });

  useAnimationFrame(true, () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const state = stateRef.current;
    context.save();
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = "#89d7ff";
    context.fillRect(0, 0, WIDTH, HEIGHT);

    context.fillStyle = "#d9f4ff";
    context.fillRect(0, 40, WIDTH, 36);
    context.fillRect(40, 120, 110, 22);
    context.fillRect(220, 180, 140, 28);

    if (state.screenShake > 0) {
      context.translate((seededRandom() - 0.5) * state.screenShake, (seededRandom() - 0.5) * state.screenShake);
    }

    context.fillStyle = "#2f3d58";
    context.fillRect(0, HEIGHT - 70, WIDTH, 70);
    context.fillStyle = "#1f2330";
    context.fillRect(0, HEIGHT - 42, WIDTH, 42);

    for (const pipe of state.pipes) {
      const gapTop = pipe.gapY - pipe.gapHeight / 2;
      const gapBottom = pipe.gapY + pipe.gapHeight / 2;

      context.fillStyle = "#1c5d4d";
      context.fillRect(pipe.x, 0, pipe.width, gapTop);
      context.fillRect(pipe.x, gapBottom, pipe.width, HEIGHT - gapBottom);
      context.fillStyle = "#6effb2";
      context.fillRect(pipe.x - 6, gapTop - 20, pipe.width + 12, 20);
      context.fillRect(pipe.x - 6, gapBottom, pipe.width + 12, 20);

      if (pipe.star && !pipe.star.taken) {
        context.fillStyle = "#ffd166";
        context.beginPath();
        context.arc(pipe.star.x, pipe.star.y, 9, 0, Math.PI * 2);
        context.fill();
      }
    }

    if (ghostRun?.frames.length) {
      const sample = ghostRun.frames.find((frame) => frame.t >= state.elapsedMs) ?? ghostRun.frames[ghostRun.frames.length - 1];
      context.globalAlpha = 0.45;
      context.fillStyle = "#ffe9a6";
      context.fillRect(BIRD_X - 10, sample.y - 10, 20, 20);
      context.globalAlpha = 1;
    }

    context.fillStyle = "#ff7b7b";
    context.fillRect(BIRD_X - 12, state.birdY - 12, 24, 24);
    context.fillStyle = "#fff";
    context.fillRect(BIRD_X + 6, state.birdY - 4, 6, 6);
    context.fillStyle = "#0b0f1a";
    context.fillRect(BIRD_X + 8, state.birdY - 2, 2, 2);
    context.fillStyle = "#ffd166";
    context.fillRect(BIRD_X - 18, state.birdY - 2, 8, 10);

    if (state.status !== "running") {
      context.fillStyle = "rgba(4, 17, 31, 0.62)";
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = "#ffffff";
      context.font = "24px 'Press Start 2P'";
      context.fillText(state.status === "paused" ? "Paused" : state.status === "ended" ? "Crashed" : "Tap to fly", 88, 200);
      context.font = "18px 'Space Grotesk'";
      context.fillText(
        state.status === "ended" ? "Use replay below for an instant restart." : "Space, click, or tap the playfield to start.",
        44,
        242
      );
    }

    context.restore();
  });

  return (
    <PlayfieldFrame
      title="Skyline Sprint"
      subtitle="One-button flight with medal tiers, ghost replay, and shared daily seeds."
      metrics={[
        { label: "Score", value: score },
        { label: "Gates", value: renderState.gates },
        { label: "PB", value: personalBest ?? "--" }
      ]}
      footer={
        <div className="arcade-touch-row">
          <span>
            Medal tier: <strong>{getMedal(score)}</strong>
          </span>
          <div className="arcade-touch-controls">
            <button className="arcade-touch-button" type="button" onClick={togglePause}>
              {renderState.status === "paused" ? "Resume" : "Pause"}
            </button>
            <button className="arcade-touch-button" type="button" onClick={flap}>
              Flap
            </button>
          </div>
        </div>
      }
    >
      <button type="button" className="arcade-canvas-button" onPointerDown={(event) => { event.preventDefault(); flap(); }}>
        <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className="arcade-canvas" style={{ imageRendering: "pixelated" }} />
      </button>
    </PlayfieldFrame>
  );
}
