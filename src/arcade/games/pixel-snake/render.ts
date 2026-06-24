import type { PixelSnakeSnapshotMessage, PixelSnakeSnapshotPlayer } from "./protocol";
import {
  PIXEL_SNAKE_EYES,
  PIXEL_SNAKE_HEADS,
  PIXEL_SNAKE_PATTERNS,
  PIXEL_SNAKE_TRAILS,
  createSeededPixelSnakeAppearance,
  normalizePixelSnakeAppearance,
  resolvePixelSnakeOption,
  resolvePixelSnakePalette,
  type PixelSnakeAppearance
} from "./cosmetics";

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

type RenderOptions = {
  localAppearance?: PixelSnakeAppearance | null;
};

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

function interpolateBody(
  left: Array<{ x: number; y: number }>,
  right: Array<{ x: number; y: number }>,
  amount: number
) {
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

function predictLocalPlayer(
  player: PixelSnakeSnapshotPlayer,
  input: LocalInputState | null | undefined,
  elapsedMs: number,
  world: { width: number; height: number }
) {
  if (!input) {
    return player;
  }

  const next = { ...player, body: [...player.body] };
  const elapsedSeconds = clamp(elapsedMs, 0, MAX_LOCAL_PREDICTION_MS) / 1000;
  const delta = shortestAngleDelta(next.angle, input.angle);
  next.angle = normalizeAngle(
    next.angle + clamp(delta, -TURN_RATE * elapsedSeconds, TURN_RATE * elapsedSeconds)
  );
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

  const amount =
    older === newer
      ? 1
      : clamp(
          (targetNow - older.serverNow) / Math.max(1, newer.serverNow - older.serverNow),
          0,
          1
        );
  const interpolatedPlayers = newer.players.map((player) => {
    const previous = older.players.find((candidate) => candidate.sessionId === player.sessionId);
    return previous ? interpolatePlayer(previous, player, amount) : player;
  });

  const nextScene: PixelSnakeInterpolatedScene = {
    ...newer,
    players: interpolatedPlayers
  };

  if (nextScene.you) {
    const localPlayerIndex = nextScene.players.findIndex(
      (player) => player.sessionId === nextScene.you?.sessionId
    );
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
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#07101d");
  sky.addColorStop(1, "#04070d");
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  if (sprites.floorTile) {
    const pattern = context.createPattern(sprites.floorTile, "repeat");
    if (pattern) {
      context.save();
      context.globalAlpha = 0.18;
      context.translate(
        -((cameraX * zoom * 0.14) % (32 * zoom)),
        -((cameraY * zoom * 0.14) % (32 * zoom))
      );
      context.scale(zoom, zoom);
      context.fillStyle = pattern;
      context.fillRect(-64, -64, width / zoom + 128, height / zoom + 128);
      context.restore();
    }
  }

  const minorSpacing = 32 * zoom;
  const majorSpacing = 128 * zoom;
  const minorOffsetX = ((-cameraX * zoom) % minorSpacing + minorSpacing) % minorSpacing;
  const minorOffsetY = ((-cameraY * zoom) % minorSpacing + minorSpacing) % minorSpacing;
  const majorOffsetX = ((-cameraX * zoom) % majorSpacing + majorSpacing) % majorSpacing;
  const majorOffsetY = ((-cameraY * zoom) % majorSpacing + majorSpacing) % majorSpacing;

  context.save();
  context.lineWidth = 1;
  context.strokeStyle = "rgba(124, 226, 255, 0.035)";
  for (let x = minorOffsetX; x <= width; x += minorSpacing) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
  for (let y = minorOffsetY; y <= height; y += minorSpacing) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }

  context.strokeStyle = "rgba(124, 226, 255, 0.07)";
  for (let x = majorOffsetX; x <= width; x += majorSpacing) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
  for (let y = majorOffsetY; y <= height; y += majorSpacing) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }
  context.restore();

  const worldLeft = (0 - cameraX) * zoom + width / 2;
  const worldTop = (0 - cameraY) * zoom + height / 2;
  const worldWidth = scene.world.width * zoom;
  const worldHeight = scene.world.height * zoom;

  context.save();
  context.strokeStyle = "rgba(255, 122, 122, 0.75)";
  context.lineWidth = 6;
  context.strokeRect(worldLeft, worldTop, worldWidth, worldHeight);
  context.strokeStyle = "rgba(255, 122, 122, 0.2)";
  context.lineWidth = 16;
  context.strokeRect(worldLeft, worldTop, worldWidth, worldHeight);

  if (sprites.borderTile) {
    const tileSize = 32 * zoom;
    context.globalAlpha = 0.35;
    for (let x = worldLeft; x < worldLeft + worldWidth; x += tileSize) {
      context.drawImage(sprites.borderTile, x, worldTop - tileSize * 0.5, tileSize, tileSize);
      context.drawImage(
        sprites.borderTile,
        x,
        worldTop + worldHeight - tileSize * 0.5,
        tileSize,
        tileSize
      );
    }
    for (let y = worldTop; y < worldTop + worldHeight; y += tileSize) {
      context.drawImage(sprites.borderTile, worldLeft - tileSize * 0.5, y, tileSize, tileSize);
      context.drawImage(
        sprites.borderTile,
        worldLeft + worldWidth - tileSize * 0.5,
        y,
        tileSize,
        tileSize
      );
    }
  }
  context.restore();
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
    if (screen.x < -40 || screen.y < -40 || screen.x > width + 40 || screen.y > height + 40) {
      continue;
    }

    const size = pellet.kind === "drop" ? 16 * zoom : 11.5 * zoom;
    const glowColor = pellet.kind === "drop" ? "rgba(255, 209, 102, 0.65)" : "rgba(124, 226, 255, 0.65)";
    const fillColor = pellet.kind === "drop" ? "#ffd166" : "#8af0ff";

    context.save();
    context.shadowColor = glowColor;
    context.shadowBlur = pellet.kind === "drop" ? 20 : 14;
    context.fillStyle = fillColor;

    if (sprites.pellet) {
      context.drawImage(sprites.pellet, screen.x - size / 2, screen.y - size / 2, size, size);
    } else {
      context.beginPath();
      context.arc(screen.x, screen.y, size * 0.42, 0, Math.PI * 2);
      context.fill();
    }

    context.shadowBlur = 0;
    context.lineWidth = 2;
    context.strokeStyle = pellet.kind === "drop" ? "rgba(255, 242, 207, 0.75)" : "rgba(240, 252, 255, 0.78)";
    context.beginPath();
    context.arc(screen.x, screen.y, size * 0.42, 0, Math.PI * 2);
    context.stroke();

    context.fillStyle = "rgba(255, 255, 255, 0.78)";
    context.beginPath();
    context.arc(screen.x - size * 0.1, screen.y - size * 0.1, size * 0.12, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}

function buildSnakeSpine(player: PixelSnakeSnapshotPlayer) {
  const spine = [{ x: player.x, y: player.y }, ...player.body];
  const deduped: Array<{ x: number; y: number }> = [];
  for (const point of spine) {
    const previous = deduped[deduped.length - 1];
    if (!previous || Math.hypot(previous.x - point.x, previous.y - point.y) > 0.45) {
      deduped.push(point);
    }
  }
  if (deduped.length === 1) {
    deduped.push({ x: deduped[0].x - Math.cos(player.angle) * 8, y: deduped[0].y - Math.sin(player.angle) * 8 });
  }
  return deduped;
}

function buildScreenPath(
  points: Array<{ x: number; y: number }>,
  cameraX: number,
  cameraY: number,
  width: number,
  height: number,
  zoom: number
) {
  const ordered = [...points].reverse().map((point) => worldToScreen(point, cameraX, cameraY, width, height, zoom));
  return ordered;
}

function strokeSpine(
  context: CanvasRenderingContext2D,
  points: Array<{ x: number; y: number }>,
  lineWidth: number,
  strokeStyle: string
) {
  if (points.length < 2) {
    return;
  }
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index].x, points[index].y);
  }
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = lineWidth;
  context.strokeStyle = strokeStyle;
  context.stroke();
}

function drawTailCap(
  context: CanvasRenderingContext2D,
  point: { x: number; y: number },
  radius: number,
  fillStyle: string
) {
  context.fillStyle = fillStyle;
  context.beginPath();
  context.arc(point.x, point.y, radius, 0, Math.PI * 2);
  context.fill();
}

function drawTrailEffect(
  context: CanvasRenderingContext2D,
  trailId: string,
  path: Array<{ x: number; y: number }>,
  bodyWidth: number,
  palette: ReturnType<typeof resolvePixelSnakePalette>,
  boosting: boolean
) {
  if (trailId === "none" || path.length < 2) {
    return;
  }

  context.save();
  if (trailId === "pulse") {
    context.globalAlpha = 0.45;
    context.shadowColor = palette.glow;
    context.shadowBlur = 20;
    strokeSpine(context, path, bodyWidth + 10, palette.glow);
  } else if (trailId === "comet") {
    context.globalAlpha = 0.3;
    strokeSpine(context, path, bodyWidth + 14, palette.glow);
    context.globalAlpha = 0.22;
    strokeSpine(context, path, bodyWidth + 22, palette.glow);
  } else if (trailId === "glitch") {
    context.globalAlpha = 0.22;
    context.translate(2, -2);
    strokeSpine(context, path, bodyWidth + 6, "rgba(124, 226, 255, 0.6)");
    context.translate(-4, 4);
    strokeSpine(context, path, bodyWidth + 4, "rgba(255, 123, 123, 0.38)");
  } else if (trailId === "sparks" && boosting) {
    const tail = path[0];
    context.fillStyle = palette.accent;
    for (let index = 0; index < 5; index += 1) {
      context.fillRect(tail.x - index * 6 - 2, tail.y + (index % 2 === 0 ? -4 : 4), 3, 3);
    }
  }
  context.restore();
}

function drawPatternOverlay(
  context: CanvasRenderingContext2D,
  patternId: string,
  path: Array<{ x: number; y: number }>,
  bodyWidth: number,
  palette: ReturnType<typeof resolvePixelSnakePalette>
) {
  if (path.length < 2) {
    return;
  }

  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = Math.max(2, bodyWidth * 0.24);
  context.strokeStyle = "rgba(255, 255, 255, 0.24)";

  if (patternId === "clean") {
    strokeSpine(context, path, Math.max(2, bodyWidth * 0.18), "rgba(255, 255, 255, 0.16)");
  } else if (patternId === "racer") {
    strokeSpine(context, path, Math.max(2, bodyWidth * 0.2), palette.accent);
  } else if (patternId === "banded") {
    context.setLineDash([bodyWidth * 0.75, bodyWidth * 0.5]);
    strokeSpine(context, path, Math.max(3, bodyWidth * 0.26), palette.accent);
  } else if (patternId === "venom") {
    context.setLineDash([bodyWidth * 0.22, bodyWidth * 0.45]);
    strokeSpine(context, path, Math.max(2, bodyWidth * 0.18), palette.accent);
  } else if (patternId === "royal") {
    strokeSpine(context, path, Math.max(2, bodyWidth * 0.14), palette.accent);
    context.globalAlpha = 0.22;
    strokeSpine(context, path, Math.max(2, bodyWidth * 0.42), palette.accent);
  } else if (patternId === "glitch") {
    context.setLineDash([bodyWidth * 0.35, bodyWidth * 0.25]);
    strokeSpine(context, path, Math.max(2, bodyWidth * 0.14), "rgba(255, 255, 255, 0.4)");
  }
  context.restore();
}

function drawHead(
  context: CanvasRenderingContext2D,
  player: PixelSnakeSnapshotPlayer,
  head: { x: number; y: number },
  headSize: number,
  palette: ReturnType<typeof resolvePixelSnakePalette>,
  appearance: PixelSnakeAppearance
) {
  const headOption = resolvePixelSnakeOption(PIXEL_SNAKE_HEADS, appearance.headId);
  const eyesOption = resolvePixelSnakeOption(PIXEL_SNAKE_EYES, appearance.eyesId);

  context.save();
  context.translate(head.x, head.y);
  context.rotate(player.angle);
  context.shadowColor = palette.glow;
  context.shadowBlur = player.boosting ? 14 : 8;

  context.fillStyle = palette.secondary;
  context.beginPath();
  if (headOption.id === "hammer") {
    context.rect(-headSize * 0.7, -headSize * 0.48, headSize * 1.35, headSize * 0.96);
  } else if (headOption.id === "viper") {
    context.moveTo(headSize * 0.8, 0);
    context.lineTo(-headSize * 0.15, -headSize * 0.58);
    context.lineTo(-headSize * 0.78, 0);
    context.lineTo(-headSize * 0.15, headSize * 0.58);
    context.closePath();
  } else if (headOption.id === "crown") {
    context.moveTo(headSize * 0.72, 0);
    context.lineTo(headSize * 0.2, -headSize * 0.48);
    context.lineTo(-headSize * 0.1, -headSize * 0.62);
    context.lineTo(-headSize * 0.34, -headSize * 0.36);
    context.lineTo(-headSize * 0.72, 0);
    context.lineTo(-headSize * 0.34, headSize * 0.36);
    context.lineTo(-headSize * 0.1, headSize * 0.62);
    context.lineTo(headSize * 0.2, headSize * 0.48);
    context.closePath();
  } else {
    context.moveTo(headSize * 0.84, 0);
    context.lineTo(-headSize * 0.15, -headSize * 0.62);
    context.lineTo(-headSize * 0.82, 0);
    context.lineTo(-headSize * 0.15, headSize * 0.62);
    context.closePath();
  }
  context.fill();

  context.shadowBlur = 0;
  context.fillStyle = palette.primary;
  context.beginPath();
  if (headOption.id === "hammer") {
    context.rect(-headSize * 0.56, -headSize * 0.34, headSize * 1.08, headSize * 0.68);
  } else if (headOption.id === "viper") {
    context.moveTo(headSize * 0.72, 0);
    context.lineTo(-headSize * 0.02, -headSize * 0.42);
    context.lineTo(-headSize * 0.62, 0);
    context.lineTo(-headSize * 0.02, headSize * 0.42);
    context.closePath();
  } else if (headOption.id === "crown") {
    context.moveTo(headSize * 0.6, 0);
    context.lineTo(headSize * 0.12, -headSize * 0.38);
    context.lineTo(-headSize * 0.04, -headSize * 0.52);
    context.lineTo(-headSize * 0.18, -headSize * 0.25);
    context.lineTo(-headSize * 0.58, 0);
    context.lineTo(-headSize * 0.18, headSize * 0.25);
    context.lineTo(-headSize * 0.04, headSize * 0.52);
    context.lineTo(headSize * 0.12, headSize * 0.38);
    context.closePath();
  } else {
    context.moveTo(headSize * 0.72, 0);
    context.lineTo(-headSize * 0.04, -headSize * 0.46);
    context.lineTo(-headSize * 0.66, 0);
    context.lineTo(-headSize * 0.04, headSize * 0.46);
    context.closePath();
  }
  context.fill();

  context.fillStyle = palette.accent;
  if (eyesOption.id === "visor") {
    context.fillRect(headSize * 0.06, -headSize * 0.12, headSize * 0.3, headSize * 0.24);
  } else {
    const eyeSize = eyesOption.id === "wide" ? headSize * 0.16 : headSize * 0.12;
    const yOffset = eyesOption.id === "fierce" ? headSize * 0.18 : headSize * 0.14;
    context.save();
    if (eyesOption.id === "fierce") {
      context.rotate(-0.18);
    }
    context.fillRect(headSize * 0.14, -yOffset, eyeSize, eyeSize);
    context.fillRect(headSize * 0.14, yOffset - eyeSize, eyeSize, eyeSize);
    context.restore();
  }
  context.restore();
}

function drawSnake(
  context: CanvasRenderingContext2D,
  player: PixelSnakeSnapshotPlayer,
  cameraX: number,
  cameraY: number,
  width: number,
  height: number,
  zoom: number,
  appearance: PixelSnakeAppearance
) {
  const palette = resolvePixelSnakePalette(appearance);
  const pattern = resolvePixelSnakeOption(PIXEL_SNAKE_PATTERNS, appearance.patternId);
  const trail = resolvePixelSnakeOption(PIXEL_SNAKE_TRAILS, appearance.trailId);
  const spine = buildSnakeSpine(player);
  const screenPath = buildScreenPath(spine, cameraX, cameraY, width, height, zoom);
  if (!screenPath.length) {
    return;
  }

  const bodyWidth = Math.max(10, (9 + Math.sqrt(player.mass) * 1.65) * zoom);
  drawTrailEffect(context, trail.id, screenPath, bodyWidth, palette, player.boosting);

  context.save();
  strokeSpine(context, screenPath, bodyWidth + 12, "rgba(3, 8, 15, 0.52)");
  strokeSpine(context, screenPath, bodyWidth + 6, palette.secondary);
  strokeSpine(context, screenPath, bodyWidth, palette.primary);
  strokeSpine(context, screenPath, Math.max(3, bodyWidth * 0.44), "rgba(255, 255, 255, 0.15)");
  drawPatternOverlay(context, pattern.id, screenPath, bodyWidth, palette);
  drawTailCap(context, screenPath[0], Math.max(4, bodyWidth * 0.2), palette.primary);
  context.restore();

  const head = worldToScreen(player, cameraX, cameraY, width, height, zoom);
  drawHead(context, player, head, bodyWidth * 0.68, palette, appearance);

  context.save();
  context.font = `${Math.max(10, 12 * zoom)}px "Space Grotesk"`;
  context.textAlign = "center";
  context.fillStyle = player.connected ? "#f5f7ff" : "#ffce73";
  context.fillText(player.displayName, head.x, head.y - bodyWidth * 1.2);
  context.restore();
}

function resolveAppearanceForPlayer(
  player: PixelSnakeSnapshotPlayer,
  isLocal: boolean,
  localAppearance?: PixelSnakeAppearance | null
) {
  if (isLocal && localAppearance) {
    return normalizePixelSnakeAppearance(localAppearance, player.playerKey || player.displayName);
  }
  const seeded = createSeededPixelSnakeAppearance(player.playerKey || player.displayName);
  return normalizePixelSnakeAppearance(seeded, player.playerKey || player.displayName);
}

export function renderPixelSnakeScene(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: PixelSnakeInterpolatedScene | null,
  sprites: PixelSnakeSpriteSet,
  options: RenderOptions = {}
) {
  context.clearRect(0, 0, width, height);
  if (!scene) {
    context.fillStyle = "#050a12";
    context.fillRect(0, 0, width, height);
    return;
  }

  const localPlayer = scene.you
    ? scene.players.find((player) => player.sessionId === scene.you?.sessionId) ?? scene.players[0]
    : scene.players[0];
  const cameraX = localPlayer?.x ?? scene.world.width / 2;
  const cameraY = localPlayer?.y ?? scene.world.height / 2;
  const zoom = clamp(1.08 - ((scene.you?.mass ?? 18) - 18) * 0.0055, 0.48, 1.02);

  drawBackground(context, width, height, scene, sprites, cameraX, cameraY, zoom);
  drawPellets(context, scene, sprites, cameraX, cameraY, width, height, zoom);

  const sortedPlayers = [...scene.players].sort((left, right) => left.mass - right.mass);
  sortedPlayers.forEach((player) => {
    drawSnake(
      context,
      player,
      cameraX,
      cameraY,
      width,
      height,
      zoom,
      resolveAppearanceForPlayer(player, player.sessionId === scene.you?.sessionId, options.localAppearance)
    );
  });
}
