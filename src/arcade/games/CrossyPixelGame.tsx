import { useEffect, useRef, useState } from "react";

import { computeCanonicalScore, createRunId } from "../shared";
import { PlayfieldFrame } from "../components/PlayfieldFrame";
import type { ArcadeGameComponentProps } from "../types";
import { createSeededRandom } from "../random";
import { useAnimationFrame } from "../useAnimationFrame";

const WIDTH = 420;
const HEIGHT = 640;
const ROOM_HEIGHT = 220;

type Platform = {
  x: number;
  y: number;
  width: number;
  moving?: { range: number; speed: number; originX: number };
  bounce?: boolean;
};

type Coin = { x: number; y: number; taken: boolean };
type Door = { x: number; y: number; taken: boolean };
type Enemy = { x: number; y: number; width: number; dir: 1 | -1; alive: boolean };
type Cannon = { x: number; y: number; dir: 1 | -1; cooldown: number };
type Bullet = { x: number; y: number; dir: 1 | -1; active: boolean };
type Crusher = { x: number; top: number; width: number; phase: number };

type CastleState = {
  status: "ready" | "running" | "ended";
  player: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    onGround: boolean;
    hearts: number;
    invulnMs: number;
  };
  cameraY: number;
  floors: number;
  coins: number;
  stomps: number;
  doors: number;
  checkpoints: number;
  checkpointFloor: number;
  highestY: number;
  platforms: Platform[];
  coinsList: Coin[];
  doorsList: Door[];
  enemies: Enemy[];
  cannons: Cannon[];
  bullets: Bullet[];
  crushers: Crusher[];
  generatedRooms: Set<number>;
  elapsedMs: number;
};

function createInitialState(): CastleState {
  return {
    status: "ready",
    player: {
      x: 180,
      y: -20,
      vx: 0,
      vy: 0,
      onGround: false,
      hearts: 3,
      invulnMs: 0
    },
    cameraY: 0,
    floors: 0,
    coins: 0,
    stomps: 0,
    doors: 0,
    checkpoints: 0,
    checkpointFloor: 0,
    highestY: 0,
    platforms: [{ x: 120, y: 80, width: 190 }],
    coinsList: [],
    doorsList: [],
    enemies: [],
    cannons: [],
    bullets: [],
    crushers: [],
    generatedRooms: new Set<number>([0]),
    elapsedMs: 0
  };
}

function generateRoom(state: CastleState, roomIndex: number, seed: string) {
  if (state.generatedRooms.has(roomIndex)) {
    return;
  }

  const random = createSeededRandom(`${seed}:${roomIndex}`);
  const roomBaseY = -roomIndex * ROOM_HEIGHT;
  state.generatedRooms.add(roomIndex);

  const platformCount = 3 + Math.floor(random() * 2);
  for (let index = 0; index < platformCount; index += 1) {
    const width = 90 + random() * 70;
    const x = 24 + random() * (WIDTH - width - 48);
    const y = roomBaseY - 40 - index * 54;
    state.platforms.push({
      x,
      y,
      width,
      moving: random() > 0.7 ? { range: 26 + random() * 36, speed: 0.0015 + random() * 0.0012, originX: x } : undefined,
      bounce: random() > 0.8
    });
    if (random() > 0.38) {
      state.coinsList.push({ x: x + width / 2, y: y - 20, taken: false });
    }
    if (random() > 0.55) {
      state.enemies.push({
        x: x + 10,
        y: y - 18,
        width: 22,
        dir: random() > 0.5 ? 1 : -1,
        alive: true
      });
    }
  }

  state.doorsList.push({
    x: 60 + random() * (WIDTH - 120),
    y: roomBaseY - ROOM_HEIGHT + 70,
    taken: false
  });

  if (random() > 0.4) {
    state.cannons.push({
      x: random() > 0.5 ? 10 : WIDTH - 22,
      y: roomBaseY - 130,
      dir: random() > 0.5 ? 1 : -1,
      cooldown: 400 + random() * 500
    });
  }

  if (random() > 0.5) {
    state.crushers.push({
      x: 110 + random() * 160,
      top: roomBaseY - 170,
      width: 46 + random() * 20,
      phase: random() * Math.PI
    });
  }
}

export function CrossyPixelGame({
  challengeId,
  challengeSeed,
  restartToken,
  personalBest,
  onComplete,
  playEffect
}: ArcadeGameComponentProps<"crossy-pixel">) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<CastleState>(createInitialState());
  const [renderState, setRenderState] = useState(createInitialState);
  const controlsRef = useRef({ left: false, right: false, jump: false });

  useEffect(() => {
    const next = createInitialState();
    stateRef.current = next;
    setRenderState(next);
  }, [restartToken, challengeSeed]);

  const score = computeCanonicalScore("crossy-pixel", {
    durationMs: renderState.elapsedMs,
    floors: renderState.floors,
    coins: renderState.coins,
    stomps: renderState.stomps,
    doors: renderState.doors,
    heartsLeft: renderState.player.hearts,
    checkpoints: renderState.checkpoints,
    seed: challengeSeed,
    mode: "castle"
  });

  const finish = () => {
    const state = stateRef.current;
    if (state.status === "ended") return;
    state.status = "ended";
    playEffect("impact");
    onComplete({
      gameId: "crossy-pixel",
      runId: createRunId(),
      challengeId,
      mode: "castle",
      endedAt: new Date().toISOString(),
      score,
      stats: {
        durationMs: Math.max(2000, state.elapsedMs),
        floors: state.floors,
        coins: state.coins,
        stomps: state.stomps,
        doors: state.doors,
        heartsLeft: state.player.hearts,
        checkpoints: state.checkpoints,
        seed: challengeSeed,
        mode: "castle"
      },
      summary: `You climbed ${state.floors} floors, grabbed ${state.coins} relics, stomped ${state.stomps} enemies, and banked ${state.doors} risky doors.`,
      highlight: state.floors >= 18 ? "Tower run" : "Castle scramble"
    });
    setRenderState({ ...state });
  };

  useEffect(() => {
    const handleKey = (value: boolean) => (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") {
        controlsRef.current.left = value;
      }
      if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") {
        controlsRef.current.right = value;
      }
      if (event.key === "ArrowUp" || event.key === " " || event.key.toLowerCase() === "w") {
        controlsRef.current.jump = value;
        if (value) {
          event.preventDefault();
        }
      }
    };

    const down = handleKey(true);
    const up = handleKey(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  useAnimationFrame(renderState.status !== "ended", (deltaMs, time) => {
    const state = stateRef.current;
    generateRoom(state, Math.floor(Math.abs(state.player.y) / ROOM_HEIGHT) + 1, challengeSeed);
    generateRoom(state, Math.floor(Math.abs(state.player.y) / ROOM_HEIGHT) + 2, challengeSeed);
    state.elapsedMs += deltaMs;

    if (state.status === "ready") {
      state.status = "running";
    }

    const move = (controlsRef.current.right ? 1 : 0) - (controlsRef.current.left ? 1 : 0);
    state.player.vx = move * 190;
    if (controlsRef.current.jump && state.player.onGround) {
      state.player.vy = -410;
      state.player.onGround = false;
      controlsRef.current.jump = false;
      playEffect("blip");
    }

    state.player.vy += 900 * (deltaMs / 1000);
    state.player.x += state.player.vx * (deltaMs / 1000);
    state.player.y += state.player.vy * (deltaMs / 1000);
    state.player.x = Math.max(12, Math.min(WIDTH - 28, state.player.x));
    state.player.onGround = false;
    state.player.invulnMs = Math.max(0, state.player.invulnMs - deltaMs);

    state.platforms.forEach((platform) => {
      const currentX = platform.moving ? platform.moving.originX + Math.sin(time * platform.moving.speed) * platform.moving.range : platform.x;
      const playerBottom = state.player.y + 28;
      const landed =
        state.player.vy >= 0 &&
        playerBottom >= platform.y &&
        playerBottom <= platform.y + 14 &&
        state.player.x + 18 > currentX &&
        state.player.x + 8 < currentX + platform.width;

      if (landed) {
        state.player.y = platform.y - 28;
        state.player.vy = platform.bounce ? -540 : 0;
        state.player.onGround = true;
        if (platform.bounce) {
          playEffect("boost");
        }
      }
    });

    state.enemies.forEach((enemy) => {
      if (!enemy.alive) return;
      enemy.x += enemy.dir * 42 * (deltaMs / 1000);
      if (enemy.x < 18 || enemy.x > WIDTH - 34) {
        enemy.dir *= -1;
      }
      const hit =
        state.player.x + 18 > enemy.x &&
        state.player.x < enemy.x + enemy.width &&
        state.player.y + 28 > enemy.y &&
        state.player.y < enemy.y + 18;
      if (hit && state.player.vy > 0 && state.player.y + 22 < enemy.y + 10) {
        enemy.alive = false;
        state.stomps += 1;
        state.player.vy = -300;
        playEffect("success");
      } else if (hit && state.player.invulnMs <= 0) {
        state.player.hearts -= 1;
        state.player.invulnMs = 1200;
        playEffect("impact");
      }
    });

    state.cannons.forEach((cannon) => {
      cannon.cooldown -= deltaMs;
      if (cannon.cooldown <= 0) {
        cannon.cooldown = 1400;
        state.bullets.push({
          x: cannon.x,
          y: cannon.y,
          dir: cannon.dir,
          active: true
        });
      }
    });

    state.bullets.forEach((bullet) => {
      if (!bullet.active) return;
      bullet.x += bullet.dir * 170 * (deltaMs / 1000);
      if (bullet.x < -20 || bullet.x > WIDTH + 20) {
        bullet.active = false;
      }
      const hit =
        bullet.x + 10 > state.player.x &&
        bullet.x - 10 < state.player.x + 18 &&
        bullet.y + 8 > state.player.y &&
        bullet.y - 8 < state.player.y + 28;
      if (hit && state.player.invulnMs <= 0) {
        bullet.active = false;
        state.player.hearts -= 1;
        state.player.invulnMs = 1200;
        playEffect("impact");
      }
    });

    state.crushers.forEach((crusher) => {
      const headY = crusher.top + Math.sin(time * 0.003 + crusher.phase) * 46;
      const hit =
        state.player.x + 18 > crusher.x &&
        state.player.x < crusher.x + crusher.width &&
        state.player.y + 28 > headY &&
        state.player.y < headY + 42;
      if (hit && state.player.invulnMs <= 0) {
        state.player.hearts -= 1;
        state.player.invulnMs = 1200;
        playEffect("impact");
      }
    });

    state.coinsList.forEach((coin) => {
      if (coin.taken) return;
      const dx = coin.x - (state.player.x + 10);
      const dy = coin.y - (state.player.y + 12);
      if (dx * dx + dy * dy < 16 * 16) {
        coin.taken = true;
        state.coins += 1;
        playEffect("coin");
      }
    });

    state.doorsList.forEach((door) => {
      if (door.taken) return;
      const hit =
        state.player.x + 18 > door.x &&
        state.player.x < door.x + 28 &&
        state.player.y + 28 > door.y &&
        state.player.y < door.y + 42;
      if (hit) {
        door.taken = true;
        state.doors += 1;
        state.coins += 2;
        playEffect("success");
      }
    });

    if (state.player.hearts <= 0 || state.player.y > 220) {
      finish();
      return;
    }

    state.highestY = Math.min(state.highestY, state.player.y);
    state.floors = Math.max(state.floors, Math.floor(Math.abs(state.highestY) / ROOM_HEIGHT));
    const checkpointCandidate = Math.floor(state.floors / 5);
    if (checkpointCandidate > state.checkpointFloor) {
      state.checkpointFloor = checkpointCandidate;
      state.checkpoints = checkpointCandidate;
      playEffect("success");
    }

    state.cameraY += (state.player.y - 240 - state.cameraY) * 0.08;
    setRenderState({ ...state });
  });

  useAnimationFrame(true, (_deltaMs, time) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const state = stateRef.current;
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = "#0b1220";
    context.fillRect(0, 0, WIDTH, HEIGHT);

    for (let index = 0; index < 12; index += 1) {
      context.fillStyle = index % 2 === 0 ? "#15253d" : "#0f1d31";
      context.fillRect(0, index * 56, WIDTH, 28);
    }

    context.save();
    context.translate(0, -state.cameraY);

    state.platforms.forEach((platform) => {
      const x = platform.moving ? platform.moving.originX + Math.sin(time * platform.moving.speed) * platform.moving.range : platform.x;
      context.fillStyle = platform.bounce ? "#75ffbb" : "#7ce2ff";
      context.fillRect(x, platform.y, platform.width, 12);
    });

    state.coinsList.forEach((coin) => {
      if (coin.taken) return;
      context.fillStyle = "#ffd166";
      context.beginPath();
      context.arc(coin.x, coin.y, 8, 0, Math.PI * 2);
      context.fill();
    });

    state.doorsList.forEach((door) => {
      if (door.taken) return;
      context.fillStyle = "#ff7b7b";
      context.fillRect(door.x, door.y, 28, 42);
    });

    state.enemies.forEach((enemy) => {
      if (!enemy.alive) return;
      context.fillStyle = "#ffd166";
      context.fillRect(enemy.x, enemy.y, enemy.width, 18);
    });

    state.cannons.forEach((cannon) => {
      context.fillStyle = "#b8c5d6";
      context.fillRect(cannon.x, cannon.y, 18, 18);
    });

    state.bullets.forEach((bullet) => {
      if (!bullet.active) return;
      context.fillStyle = "#ff7b7b";
      context.fillRect(bullet.x, bullet.y, 10, 8);
    });

    state.crushers.forEach((crusher) => {
      const headY = crusher.top + Math.sin(time * 0.003 + crusher.phase) * 46;
      context.fillStyle = "#a5b4fc";
      context.fillRect(crusher.x, headY, crusher.width, 42);
    });

    if (state.player.invulnMs <= 0 || Math.floor(state.player.invulnMs / 120) % 2 === 0) {
      context.fillStyle = "#75ffbb";
      context.fillRect(state.player.x, state.player.y, 18, 28);
    }

    context.restore();

    if (state.status === "ready") {
      context.fillStyle = "rgba(4, 17, 31, 0.5)";
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = "#fff";
      context.font = "20px 'Press Start 2P'";
      context.fillText("Climb the tower", 70, 220);
      context.font = "18px 'Space Grotesk'";
      context.fillText("Use arrows or buttons to move and jump.", 64, 252);
    }
  });

  return (
    <PlayfieldFrame
      title="Castle Mode"
      subtitle="Room-based climbing, moving platforms, crushers, cannons, and risky door picks."
      metrics={[
        { label: "Score", value: score },
        { label: "Floors", value: renderState.floors },
        { label: "PB", value: personalBest ?? "--" }
      ]}
      footer={
        <div className="arcade-touch-row">
          <span>Hearts {renderState.player.hearts}</span>
          <div className="arcade-touch-controls">
            <button
              className="arcade-touch-button"
              type="button"
              onPointerDown={() => {
                controlsRef.current.left = true;
              }}
              onPointerUp={() => {
                controlsRef.current.left = false;
              }}
              onPointerLeave={() => {
                controlsRef.current.left = false;
              }}
            >
              Left
            </button>
            <button
              className="arcade-touch-button"
              type="button"
              onPointerDown={() => {
                controlsRef.current.jump = true;
              }}
              onPointerUp={() => {
                controlsRef.current.jump = false;
              }}
            >
              Jump
            </button>
            <button
              className="arcade-touch-button"
              type="button"
              onPointerDown={() => {
                controlsRef.current.right = true;
              }}
              onPointerUp={() => {
                controlsRef.current.right = false;
              }}
              onPointerLeave={() => {
                controlsRef.current.right = false;
              }}
            >
              Right
            </button>
          </div>
        </div>
      }
    >
      <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className="arcade-canvas" style={{ imageRendering: "pixelated" }} />
    </PlayfieldFrame>
  );
}
