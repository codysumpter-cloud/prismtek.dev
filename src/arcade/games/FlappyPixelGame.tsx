import { useEffect, useMemo, useRef, useState } from "react";

import { computeCanonicalScore, createRunId } from "../shared";
import { PlayfieldFrame } from "../components/PlayfieldFrame";
import type { ArcadeGameComponentProps } from "../types";
import { createSeededRandom } from "../random";
import { useAnimationFrame } from "../useAnimationFrame";

const WIDTH = 420;
const HEIGHT = 640;
const BIRD_X = 110;
const GROUND_HEIGHT = 74;
const MIN_GAP_Y = 144;
const MAX_GAP_Y = HEIGHT - GROUND_HEIGHT - 144;
const GHOST_KEY = "prismtek.arcade.flappy.ghost";

const BIRD_PALETTE = [
  { name: "Blue Jay", body: "#1f77d0", wing: "#0f4e9b", belly: "#f4f8ff", beak: "#ffb13b" },
  { name: "Robin", body: "#4b6f8f", wing: "#263d5c", belly: "#e85f3d", beak: "#f7c15a" },
  { name: "Finch", body: "#d5b56a", wing: "#795c35", belly: "#fff0bf", beak: "#f2a53b" },
  { name: "Dove", body: "#eef1f4", wing: "#b9c6d3", belly: "#ffffff", beak: "#d89d4a" },
  { name: "Crow", body: "#1d2633", wing: "#111721", belly: "#2d3b4d", beak: "#2f3540" },
  { name: "Hummingbird", body: "#39b65a", wing: "#168c92", belly: "#f04f8f", beak: "#1c2630" }
];

const WEATHER_PHASES = [
  { name: "Clear", tint: "rgba(255,255,255,0)", gravity: 780, flap: -320, scoreBonus: 0 },
  { name: "Wind", tint: "rgba(179,236,255,0.13)", gravity: 800, flap: -314, scoreBonus: 7 },
  { name: "Storm", tint: "rgba(42,72,120,0.24)", gravity: 835, flap: -306, scoreBonus: 14 },
  { name: "Snow", tint: "rgba(224,245,255,0.18)", gravity: 765, flap: -300, scoreBonus: 18 }
];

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
  weatherIndex: number;
  weatherBonus: number;
  lastGapY: number;
  selectedBird: number;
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
    weatherIndex: 0,
    weatherBonus: 0,
    lastGapY: HEIGHT * 0.5,
    selectedBird: 0,
    screenShake: 0,
    ghostFrames: [],
    ghostSampleTimer: 0
  };
}

function drawPixelBird(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  frame: number,
  palette: (typeof BIRD_PALETTE)[number],
  ghost = false
) {
  context.save();
  context.translate(x, y);
  context.globalAlpha = ghost ? 0.45 : 1;
  context.imageSmoothingEnabled = false;

  const wingLift = frame % 3 === 0 ? -8 : frame % 3 === 1 ? -2 : 5;
  context.fillStyle = palette.wing;
  context.fillRect(-17, wingLift - 3, 14, 8);
  context.fillRect(-14, wingLift + 5, 10, 6);
  context.fillStyle = palette.body;
  context.fillRect(-12, -10, 22, 20);
  context.fillRect(4, -7, 10, 14);
  context.fillStyle = palette.belly;
  context.fillRect(-4, -4, 12, 10);
  context.fillStyle = palette.beak;
  context.fillRect(14, -4, 9, 5);
  context.fillRect(18, 1, 5, 4);
  context.fillStyle = "#ffffff";
  context.fillRect(6, -7, 5, 5);
  context.fillStyle = "#101725";
  context.fillRect(8, -5, 2, 2);
  context.fillStyle = palette.wing;
  context.fillRect(-18, 4, 7, 5);
  context.restore();
}

function drawPipe(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, capAtBottom: boolean) {
  const capHeight = 20;
  context.fillStyle = "#184d39";
  context.fillRect(x, y, width, height);
  context.fillStyle = "#2f8e55";
  context.fillRect(x + 6, y, width - 12, height);
  context.fillStyle = "#8cf0a6";
  context.fillRect(x + 10, y + 8, 6, Math.max(0, height - 16));
  context.fillStyle = "#103829";
  context.fillRect(x + width - 8, y, 5, height);

  const capY = capAtBottom ? y + height - capHeight : y;
  context.fillStyle = "#195b40";
  context.fillRect(x - 7, capY, width + 14, capHeight);
  context.fillStyle = "#41a865";
  context.fillRect(x - 2, capY + 4, width + 4, capHeight - 8);
  context.fillStyle = "#b3f4b8";
  context.fillRect(x + 6, capY + 5, 8, 4);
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
    chainPeak: renderState.chainPeak + renderState.weatherBonus,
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
      chainPeak: state.chainPeak + state.weatherBonus,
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
        chainPeak: state.chainPeak + state.weatherBonus,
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
    if (state.status === "ended") {
      const nextState = createInitialState();
      nextState.selectedBird = state.selectedBird;
      nextState.status = "running";
      nextState.birdVelocity = WEATHER_PHASES[nextState.weatherIndex].flap;
      nextState.flaps = 1;
      stateRef.current = nextState;
      setRenderState({ ...nextState });
      playEffect("blip");
      return;
    }
    if (state.status === "paused") {
      return;
    }
    if (state.status === "ready") {
      state.status = "running";
    }
    state.birdVelocity = WEATHER_PHASES[state.weatherIndex].flap;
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
    const weatherIndex = Math.min(WEATHER_PHASES.length - 1, Math.floor(state.gates / 4));
    if (weatherIndex !== state.weatherIndex) {
      state.weatherIndex = weatherIndex;
      playEffect("boost");
    }
    state.elapsedMs += deltaMs;
    state.spawnTimer -= deltaMs;
    state.ghostSampleTimer += deltaMs;
    state.screenShake = Math.max(0, state.screenShake - deltaMs * 0.04);

    const weather = WEATHER_PHASES[state.weatherIndex];
    state.birdVelocity += weather.gravity * (deltaMs / 1000);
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
      const weatherGapBonus = state.weatherIndex >= 2 ? 12 : 0;
      const gapHeight = Math.max(150, 188 - state.gates * 1.25 + weatherGapBonus);
      const maxStep = 130;
      const lower = Math.max(MIN_GAP_Y, state.lastGapY - maxStep);
      const upper = Math.min(MAX_GAP_Y, state.lastGapY + maxStep);
      const gapY = lower + seededRandom() * Math.max(1, upper - lower);
      const width = 58 + Math.floor(seededRandom() * 20);
      const starChance = seededRandom();
      state.lastGapY = gapY;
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
        state.weatherBonus += WEATHER_PHASES[state.weatherIndex].scoreBonus;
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
    const weather = WEATHER_PHASES[state.weatherIndex];
    const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, state.weatherIndex >= 2 ? "#719fc8" : "#8fdcff");
    sky.addColorStop(0.55, state.weatherIndex === 3 ? "#d9edf8" : "#bceaff");
    sky.addColorStop(1, "#88d790");
    context.fillStyle = sky;
    context.fillRect(0, 0, WIDTH, HEIGHT);

    context.fillStyle = "rgba(255,255,255,0.7)";
    context.fillRect(22, 56, 84, 12);
    context.fillRect(48, 42, 42, 12);
    context.fillRect(244, 116, 116, 14);
    context.fillRect(282, 100, 46, 14);
    context.fillStyle = "rgba(69,129,141,0.22)";
    context.fillRect(0, 312, WIDTH, 20);
    context.fillRect(60, 286, 92, 26);
    context.fillRect(222, 266, 140, 46);

    if (state.screenShake > 0) {
      context.translate((seededRandom() - 0.5) * state.screenShake, (seededRandom() - 0.5) * state.screenShake);
    }

    context.fillStyle = "#4ea56a";
    context.fillRect(0, HEIGHT - GROUND_HEIGHT, WIDTH, GROUND_HEIGHT);
    context.fillStyle = "#255446";
    context.fillRect(0, HEIGHT - 42, WIDTH, 42);
    context.fillStyle = "#162d2a";
    for (let x = -20; x < WIDTH + 20; x += 28) {
      context.fillRect(x, HEIGHT - 25, 12, 4);
      context.fillRect(x + 16, HEIGHT - 12, 8, 4);
    }

    for (const pipe of state.pipes) {
      const gapTop = pipe.gapY - pipe.gapHeight / 2;
      const gapBottom = pipe.gapY + pipe.gapHeight / 2;

      drawPipe(context, pipe.x, 0, pipe.width, gapTop, true);
      drawPipe(context, pipe.x, gapBottom, pipe.width, HEIGHT - GROUND_HEIGHT - gapBottom, false);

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
      drawPixelBird(context, BIRD_X, sample.y, Math.floor(state.elapsedMs / 140), BIRD_PALETTE[state.selectedBird], true);
      context.globalAlpha = 1;
    }

    drawPixelBird(context, BIRD_X, state.birdY, Math.floor(state.elapsedMs / 110), BIRD_PALETTE[state.selectedBird]);

    if (state.weatherIndex > 0) {
      context.fillStyle = weather.tint;
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = state.weatherIndex === 3 ? "rgba(255,255,255,0.72)" : "rgba(221,247,255,0.58)";
      for (let i = 0; i < 22; i += 1) {
        const x = (i * 41 + state.elapsedMs * (state.weatherIndex === 1 ? 0.08 : 0.03)) % WIDTH;
        const y = (i * 83 + state.elapsedMs * (state.weatherIndex === 3 ? 0.05 : 0.16)) % (HEIGHT - GROUND_HEIGHT);
        context.fillRect(x, y, state.weatherIndex === 3 ? 3 : 22, state.weatherIndex === 3 ? 3 : 2);
      }
    }

    if (state.status !== "running") {
      context.fillStyle = "rgba(4, 17, 31, 0.62)";
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = "#ffffff";
      context.font = "24px 'Press Start 2P'";
      context.fillText(state.status === "paused" ? "Paused" : state.status === "ended" ? "Crashed" : "Tap to fly", 88, 200);
      context.font = "18px 'Space Grotesk'";
      context.fillText(
        state.status === "ended" ? "Tap the playfield to restart instantly." : "Space, click, or tap the playfield to start.",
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
        { label: "Weather", value: WEATHER_PHASES[renderState.weatherIndex].name },
        { label: "PB", value: personalBest ?? "--" }
      ]}
      footer={
        <div className="arcade-touch-row">
          <span>
            Medal tier: <strong>{getMedal(score)}</strong>
          </span>
          <div className="arcade-touch-controls">
            <button
              className="arcade-touch-button"
              type="button"
              onClick={() => {
                const state = stateRef.current;
                state.selectedBird = (state.selectedBird + 1) % BIRD_PALETTE.length;
                setRenderState({ ...state });
                playEffect("blip");
              }}
            >
              Bird: {BIRD_PALETTE[renderState.selectedBird].name}
            </button>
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
