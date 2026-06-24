import type { PixelSnakeSnapshotMessage, PixelSnakeSnapshotPlayer } from "./protocol";

const VIEWPORT_LAG_MS = 110;
const MAX_LOCAL_PREDICTION_MS = 120;
const BASE_SPEED = 160;
const BOOST_SPEED = 255;
const TURN_RATE = 5.6;

type LocalInputState = {
  angle: number;
  boost: boolean;
};

type PixelSnakeInterpolatedScene = Omit<PixelSnakeSnapshotMessage, "type">;

export type PixelSnakeSpriteSet = {
  floorTile: HTMLImageElement | null;
  borderTile: HTMLImageElement | null;
  pellet: HTMLImageElement | null;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function normalizeAngle(value: number) {
  let normalized = value;
  while (normalized > Math.PI) normalized -= Math.PI * 2;
  while (normalized < -Math.PI) normalized += Math.PI * 2;
  return normalized;
}

function shortestAngleDelta(current: number, target: number) {
  return normalizeAngle(target - current);
}

function lerp(left: number, right: number, amount: number) {
  return left + (right - left) * amount;
}

function interpolateAngle(left: number, right: number, amount: number) {
  return normalizeAngle(left + shortestAngleDelta(left, right) * amount);
}

function interpolateBody(left: Array<{ x: number; y: number }>, right: Array<{ x: number; y: number }>, amount: number) {
  const length = Math.max(left.length, right.length);
  const next = [];
  for (let index = 0; index < length; index += 1) {
    const leftPoint = left[index] ?? left[left.length - 1] ?? right[index];
    const rightPoint = right[index] ?? right[right.length - 1] ?? left[index];
    if (!leftPoint || !rightPoint) {
      continue;
    }
    next.push({
      x: lerp(leftPoint.x, rightPoint.x, amount),
      y: lerp(leftPoint.y, rightPoint.y, amount)
    });
  }
  return next;
}

function interpolatePlayer(left: PixelSnakeSnapshotPlayer, right: PixelSnakeSnapshotPlayer, amount: number) {
  return {
    ...right,
    x: lerp(left.x, right.x, amount),
    y: lerp(left.y, right.y, amount),
    angle: interpolateAngle(left.angle, right.angle, amount),
    mass: lerp(left.mass, right.mass, amount),
    body: interpolateBody(left.body, right.body, amount)
  };
}

function predictLocalPlayer(player: PixelSnakeSnapshotPlayer, input: LocalInputState | null | undefined, elapsedMs: number, world: { width: number; height: number }) {
  if (!input) {
    return player;
  }

  const next = { ...player, body: [...player.body] };
  const elapsedSeconds = clamp(elapsedMs, 0, MAX_LOCAL_PREDICTION_MS) / 1000;
  const delta = shortestAngleDelta(next.angle, input.angle);
  next.angle = normalizeAngle(next.angle + clamp(delta, -TURN_RATE * elapsedSeconds, TURN_RATE * elapsedSeconds));
  const speed = input.boost ? BOOST_SPEED : BASE_SPEED;
  next.x = clamp(next.x + Math.cos(next.angle) * speed * elapsedSeconds, 0, world.width);
  next.y = clamp(next.y + Math.sin(next.angle) * speed * elapsedSeconds, 0, world.height);
  if (next.body.length > 0) {
    next.body = [{ x: next.x, y: next.y }, ...next.body].slice(0, next.body.length);
  }
  return next;
}

export function buildPixelSnakeScene(
  snapshots: PixelSnakeSnapshotMessage[],
  now = Date.now(),
  localInput?: LocalInputState | null
): PixelSnakeInterpolatedScene | null {
  if (snapshots.length === 0) {
    return null;
  }

  const targetNow = now - VIEWPORT_LAG_MS;
  let older = snapshots[0];
  let newer = snapshots[snapshots.length - 1];

  for (let index = snapshots.length - 1; index >= 0; index -= 1) {
    const candidate = snapshots[index];
    if (candidate.serverNow <= targetNow) {
      older = candidate;
      newer = snapshots[index + 1] ?? candidate;
      break;
    }
  }

  const amount = older === newer ? 1 : clamp((targetNow - older.serverNow) / Math.max(1, newer.serverNow - older.serverNow), 0, 1);
  const interpolatedPlayers = newer.players.map((player) => {
    const previous = older.players.find((candidate) => candidate.sessionId === player.sessionId);
    return previous ? interpolatePlayer(previous, player, amount) : player;
  });

  const nextScene: PixelSnakeInterpolatedScene = {
    ...newer,
    players: interpolatedPlayers
  };

  if (nextScene.you) {
    const localPlayerIndex = nextScene.players.findIndex((player) => player.sessionId === nextScene.you?.sessionId);
    if (localPlayerIndex >= 0) {
      nextScene.players[localPlayerIndex] = predictLocalPlayer(
        nextScene.players[localPlayerIndex],
        localInput,
        now - newer.serverNow,
        nextScene.world
      );
    }
  }

  return nextScene;
}

function drawBackground(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: PixelSnakeInterpolatedScene,
  sprites: PixelSnakeSpriteSet,
  cameraX: number,
  cameraY: number,
  zoom: number
) {
  context.fillStyle = "#050a12";
  context.fillRect(0, 0, width, height);

  if (sprites.floorTile) {
    const pattern = context.createPattern(sprites.floorTile, "repeat");
    if (pattern) {
      context.save();
      context.translate(-(cameraX * zoom * 0.18) % (32 * zoom), -(cameraY * zoom * 0.18) % (32 * zoom));
      context.scale(zoom, zoom);
      context.fillStyle = pattern;
      context.fillRect(-64, -64, width / zoom + 128, height / zoom + 128);
      context.restore();
    }
  } else {
    context.strokeStyle = "rgba(124, 226, 255, 0.08)";
    for (let x = 0; x <= width; x += 32) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, height);
      context.stroke();
    }
    for (let y = 0; y <= height; y += 32) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }
  }

  const borderAlpha = 0.85;
  context.strokeStyle = `rgba(255, 122, 122, ${borderAlpha})`;
  context.lineWidth = 6;

  const worldLeft = (0 - cameraX) * zoom + width / 2;
  const worldTop = (0 - cameraY) * zoom + height / 2;
  const worldWidth = scene.world.width * zoom;
  const worldHeight = scene.world.height * zoom;
  context.strokeRect(worldLeft, worldTop, worldWidth, worldHeight);

  if (sprites.borderTile) {
    const tileSize = 32 * zoom;
    context.save();
    context.globalAlpha = 0.55;
    for (let x = worldLeft; x < worldLeft + worldWidth; x += tileSize) {
      context.drawImage(sprites.borderTile, x, worldTop - tileSize * 0.5, tileSize, tileSize);
      context.drawImage(sprites.borderTile, x, worldTop + worldHeight - tileSize * 0.5, tileSize, tileSize);
    }
    for (let y = worldTop; y < worldTop + worldHeight; y += tileSize) {
      context.drawImage(sprites.borderTile, worldLeft - tileSize * 0.5, y, tileSize, tileSize);
      context.drawImage(sprites.borderTile, worldLeft + worldWidth - tileSize * 0.5, y, tileSize, tileSize);
    }
    context.restore();
  }
}

function worldToScreen(
  point: { x: number; y: number },
  cameraX: number,
  cameraY: number,
  width: number,
  height: number,
  zoom: number
) {
  return {
    x: (point.x - cameraX) * zoom + width / 2,
    y: (point.y - cameraY) * zoom + height / 2
  };
}

function drawPellets(
  context: CanvasRenderingContext2D,
  scene: PixelSnakeInterpolatedScene,
  sprites: PixelSnakeSpriteSet,
  cameraX: number,
  cameraY: number,
  width: number,
  height: number,
  zoom: number
) {
  for (const pellet of scene.pellets) {
    const screen = worldToScreen(pellet, cameraX, cameraY, width, height, zoom);
    if (screen.x < -32 || screen.y < -32 || screen.x > width + 32 || screen.y > height + 32) {
      continue;
    }

    const size = pellet.kind === "drop" ? 15 * zoom : 11 * zoom;
    if (sprites.pellet) {
      context.drawImage(sprites.pellet, screen.x - size / 2, screen.y - size / 2, size, size);
      if (pellet.kind === "drop") {
        context.save();
        context.globalCompositeOperation = "screen";
        context.fillStyle = "rgba(255, 209, 102, 0.35)";
        context.fillRect(screen.x - size / 2, screen.y - size / 2, size, size);
        context.restore();
      }
      continue;
    }

    context.fillStyle = pellet.kind === "drop" ? "#ffd166" : "#7ce2ff";
    context.fillRect(screen.x - size / 2, screen.y - size / 2, size, size);
  }
}

function drawSnake(
  context: CanvasRenderingContext2D,
  player: PixelSnakeSnapshotPlayer,
  cameraX: number,
  cameraY: number,
  width: number,
  height: number,
  zoom: number
) {
  const segmentSize = Math.max(6, (6 + Math.sqrt(player.mass) * 1.3) * zoom);

  context.save();
  context.fillStyle = player.color;
  context.shadowColor = player.boosting ? "rgba(255, 209, 102, 0.7)" : "rgba(124, 226, 255, 0.25)";
  context.shadowBlur = player.boosting ? 16 : 8;

  player.body.forEach((point, index) => {
    const screen = worldToScreen(point, cameraX, cameraY, width, height, zoom);
    if (screen.x < -48 || screen.y < -48 || screen.x > width + 48 || screen.y > height + 48) {
      return;
    }
    const taper = clamp(1 - index / Math.max(1, player.body.length * 1.15), 0.35, 1);
    const size = segmentSize * taper;
    context.fillRect(screen.x - size / 2, screen.y - size / 2, size, size);
  });

  const head = worldToScreen(player, cameraX, cameraY, width, height, zoom);
  const headSize = segmentSize * 1.18;
  context.fillStyle = "#f5f7ff";
  context.fillRect(head.x - headSize / 2, head.y - headSize / 2, headSize, headSize);
  context.fillStyle = "#06111d";
  context.fillRect(head.x + Math.cos(player.angle) * headSize * 0.18, head.y + Math.sin(player.angle) * headSize * 0.18, 3 * zoom, 3 * zoom);

  context.shadowBlur = 0;
  context.font = `${Math.max(10, 12 * zoom)}px "Space Grotesk"`;
  context.textAlign = "center";
  context.fillStyle = player.connected ? "#f5f7ff" : "#ffce73";
  context.fillText(player.displayName, head.x, head.y - headSize * 0.95);
  context.restore();
}

export function renderPixelSnakeScene(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: PixelSnakeInterpolatedScene | null,
  sprites: PixelSnakeSpriteSet
) {
  context.clearRect(0, 0, width, height);
  if (!scene) {
    context.fillStyle = "#050a12";
    context.fillRect(0, 0, width, height);
    return;
  }

  const localPlayer = scene.you ? scene.players.find((player) => player.sessionId === scene.you?.sessionId) ?? scene.players[0] : scene.players[0];
  const cameraX = localPlayer?.x ?? scene.world.width / 2;
  const cameraY = localPlayer?.y ?? scene.world.height / 2;
  const zoom = clamp(1.1 - ((scene.you?.mass ?? 18) - 18) * 0.006, 0.45, 1.05);

  drawBackground(context, width, height, scene, sprites, cameraX, cameraY, zoom);
  drawPellets(context, scene, sprites, cameraX, cameraY, width, height, zoom);

  const sortedPlayers = [...scene.players].sort((left, right) => left.mass - right.mass);
  sortedPlayers.forEach((player) => drawSnake(context, player, cameraX, cameraY, width, height, zoom));
}
