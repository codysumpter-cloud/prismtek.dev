import { useEffect, useRef, useState } from "react";

import { computeCanonicalScore, createRunId } from "../shared";
import { PlayfieldFrame } from "../components/PlayfieldFrame";
import type { ArcadeGameComponentProps } from "../types";
import { useAnimationFrame } from "../useAnimationFrame";

const WIDTH = 420;
const HEIGHT = 620;

type Brick = {
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  powerup: boolean;
};

type Powerup = {
  x: number;
  y: number;
  type: "wide" | "multiball";
  active: boolean;
};

type Ball = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
};

type BreakerState = {
  status: "ready" | "running" | "ended";
  paddleX: number;
  paddleWidth: number;
  balls: Ball[];
  bricks: Brick[];
  powerups: Powerup[];
  livesLeft: number;
  bricksBroken: number;
  combos: number;
  comboPeak: number;
  powerupsClaimed: number;
  levelsCleared: number;
};

function createLevel(level: number): Brick[] {
  const bricks: Brick[] = [];
  const rows = 5 + Math.min(3, level);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < 7; column += 1) {
      bricks.push({
        x: 24 + column * 54,
        y: 72 + row * 26,
        width: 48,
        height: 18,
        hp: row % 3 === 0 && level > 0 ? 2 : 1,
        powerup: (row + column + level) % 5 === 0
      });
    }
  }
  return bricks;
}

function createInitialState(): BreakerState {
  return {
    status: "ready",
    paddleX: WIDTH / 2 - 44,
    paddleWidth: 88,
    balls: [{ x: WIDTH / 2, y: HEIGHT - 84, vx: 170, vy: -210, active: false }],
    bricks: createLevel(0),
    powerups: [],
    livesLeft: 3,
    bricksBroken: 0,
    combos: 0,
    comboPeak: 0,
    powerupsClaimed: 0,
    levelsCleared: 0
  };
}

export function NeonBrickBreakerGame({
  challengeId,
  restartToken,
  personalBest,
  onComplete,
  playEffect
}: ArcadeGameComponentProps<"neon-brick-breaker">) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<BreakerState>(createInitialState());
  const [renderState, setRenderState] = useState(createInitialState);
  const pointerX = useRef(WIDTH / 2);

  useEffect(() => {
    const next = createInitialState();
    stateRef.current = next;
    setRenderState(next);
  }, [restartToken]);

  const score = computeCanonicalScore("neon-brick-breaker", {
    durationMs: renderState.bricksBroken * 120,
    bricksBroken: renderState.bricksBroken,
    combos: renderState.comboPeak,
    powerups: renderState.powerupsClaimed,
    levelsCleared: renderState.levelsCleared,
    livesLeft: renderState.livesLeft
  });

  const finish = () => {
    const state = stateRef.current;
    if (state.status === "ended") {
      return;
    }
    state.status = "ended";
    playEffect("impact");
    onComplete({
      gameId: "neon-brick-breaker",
      runId: createRunId(),
      challengeId,
      endedAt: new Date().toISOString(),
      score,
      stats: {
        durationMs: Math.max(2000, state.bricksBroken * 140),
        bricksBroken: state.bricksBroken,
        combos: state.comboPeak,
        powerups: state.powerupsClaimed,
        levelsCleared: state.levelsCleared,
        livesLeft: state.livesLeft
      },
      summary: `You cleared ${state.levelsCleared} waves, smashed ${state.bricksBroken} bricks, and hit a combo peak of ${state.comboPeak}.`,
      highlight: state.comboPeak >= 9 ? "Shockwave streak" : "Clean survival wave"
    });
    setRenderState({ ...state });
  };

  const launch = () => {
    const state = stateRef.current;
    if (state.status === "ready") {
      state.status = "running";
    }
    state.balls.forEach((ball) => {
      ball.active = true;
    });
    playEffect("blip");
    setRenderState({ ...state });
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        event.preventDefault();
        launch();
      }
      if (event.key === "ArrowLeft") {
        pointerX.current = Math.max(48, pointerX.current - 24);
      }
      if (event.key === "ArrowRight") {
        pointerX.current = Math.min(WIDTH - 48, pointerX.current + 24);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useAnimationFrame(renderState.status !== "ended", (deltaMs) => {
    const state = stateRef.current;
    state.paddleX += (pointerX.current - state.paddleX - state.paddleWidth / 2) * 0.12;
    state.paddleX = Math.max(16, Math.min(WIDTH - state.paddleWidth - 16, state.paddleX));

    if (state.status !== "running") {
      setRenderState({ ...state });
      return;
    }

    for (const powerup of state.powerups) {
      if (!powerup.active) continue;
      powerup.y += 150 * (deltaMs / 1000);
      if (powerup.y > HEIGHT - 86 && powerup.x > state.paddleX && powerup.x < state.paddleX + state.paddleWidth) {
        powerup.active = false;
        state.powerupsClaimed += 1;
        playEffect("success");
        if (powerup.type === "wide") {
          state.paddleWidth = Math.min(128, state.paddleWidth + 22);
        } else {
          state.balls.push({
            x: powerup.x,
            y: HEIGHT - 96,
            vx: -170,
            vy: -220,
            active: true
          });
        }
      }
    }

    for (const ball of state.balls) {
      if (!ball.active) {
        ball.x = state.paddleX + state.paddleWidth / 2;
        ball.y = HEIGHT - 84;
        continue;
      }

      ball.x += ball.vx * (deltaMs / 1000);
      ball.y += ball.vy * (deltaMs / 1000);

      if (ball.x < 12 || ball.x > WIDTH - 12) {
        ball.vx *= -1;
      }
      if (ball.y < 16) {
        ball.vy = Math.abs(ball.vy);
      }

      if (ball.y >= HEIGHT - 78 && ball.x >= state.paddleX && ball.x <= state.paddleX + state.paddleWidth && ball.vy > 0) {
        const offset = (ball.x - (state.paddleX + state.paddleWidth / 2)) / (state.paddleWidth / 2);
        ball.vx = offset * 240;
        ball.vy = -Math.abs(ball.vy) - 12;
        playEffect("coin");
      }

      for (const brick of state.bricks) {
        if (brick.hp <= 0) continue;
        const hit = ball.x + 8 > brick.x && ball.x - 8 < brick.x + brick.width && ball.y + 8 > brick.y && ball.y - 8 < brick.y + brick.height;

        if (hit) {
          brick.hp -= 1;
          ball.vy *= -1;
          if (brick.hp <= 0) {
            state.bricksBroken += 1;
            state.combos += 1;
            state.comboPeak = Math.max(state.comboPeak, state.combos);
            if (brick.powerup) {
              state.powerups.push({
                x: brick.x + brick.width / 2,
                y: brick.y,
                type: state.powerupsClaimed % 2 === 0 ? "wide" : "multiball",
                active: true
              });
            }
          } else {
            state.combos = 0;
          }
          playEffect("blip");
          break;
        }
      }

      if (ball.y > HEIGHT + 20) {
        ball.active = false;
      }
    }

    state.bricks = state.bricks.filter((brick) => brick.hp > 0);
    const activeBalls = state.balls.filter((ball) => ball.active);
    if (activeBalls.length === 0) {
      state.livesLeft -= 1;
      state.comboPeak = Math.max(state.comboPeak, state.combos);
      state.combos = 0;
      state.paddleWidth = 88;
      if (state.livesLeft <= 0) {
        finish();
        return;
      }
      state.balls = [{ x: WIDTH / 2, y: HEIGHT - 84, vx: 170, vy: -210, active: false }];
      state.status = "ready";
    }

    if (state.bricks.length === 0) {
      state.levelsCleared += 1;
      state.bricks = createLevel(state.levelsCleared);
      state.powerups = [];
      state.balls = [{ x: WIDTH / 2, y: HEIGHT - 84, vx: 180, vy: -210, active: false }];
      state.status = "ready";
      playEffect("success");
    }

    setRenderState({ ...state });
  });

  useAnimationFrame(true, () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const state = stateRef.current;
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = "#081221";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = "#101f35";
    context.fillRect(0, HEIGHT - 50, WIDTH, 50);

    state.bricks.forEach((brick) => {
      context.fillStyle = brick.hp === 2 ? "#ffd166" : "#7ce2ff";
      context.fillRect(brick.x, brick.y, brick.width, brick.height);
    });

    state.powerups.forEach((powerup) => {
      if (!powerup.active) return;
      context.fillStyle = powerup.type === "wide" ? "#75ffbb" : "#ff7b7b";
      context.fillRect(powerup.x - 10, powerup.y - 10, 20, 20);
    });

    context.fillStyle = "#75ffbb";
    context.fillRect(state.paddleX, HEIGHT - 66, state.paddleWidth, 12);

    state.balls.forEach((ball) => {
      context.fillStyle = "#ffffff";
      context.beginPath();
      context.arc(ball.x, ball.y, 8, 0, Math.PI * 2);
      context.fill();
    });

    if (state.status === "ready") {
      context.fillStyle = "rgba(4, 17, 31, 0.58)";
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = "#fff";
      context.font = "20px 'Press Start 2P'";
      context.fillText("Launch the ball", 86, 220);
      context.font = "18px 'Space Grotesk'";
      context.fillText("Move with pointer or arrows, then tap or press Space.", 24, 252);
    }
  });

  return (
    <PlayfieldFrame
      title="Wave Breaker"
      subtitle="Fast paddle control, multiball bursts, and dense wave clears."
      metrics={[
        { label: "Score", value: score },
        { label: "Wave", value: renderState.levelsCleared + 1 },
        { label: "PB", value: personalBest ?? "--" }
      ]}
      footer={
        <div className="arcade-touch-row">
          <span>Lives {renderState.livesLeft}</span>
          <button className="arcade-touch-button" type="button" onClick={launch}>
            Launch
          </button>
        </div>
      }
    >
      <div
        onPointerMove={(event) => {
          const bounds = (event.currentTarget as HTMLDivElement).getBoundingClientRect();
          const ratio = (event.clientX - bounds.left) / bounds.width;
          pointerX.current = ratio * WIDTH;
        }}
        onPointerDown={(event) => {
          event.preventDefault();
          launch();
        }}
      >
        <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className="arcade-canvas" style={{ imageRendering: "pixelated" }} />
      </div>
    </PlayfieldFrame>
  );
}
