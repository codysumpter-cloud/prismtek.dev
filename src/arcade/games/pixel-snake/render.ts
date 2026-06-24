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

const VIEWPORT_LAG_MS = 78;
const MAX_LOCAL_PREDICTION_MS = 175;
const BASE_SPEED = 160;
const BOOST_SPEED = 255;
const TURN_RATE = 5.6;
const PATH_SMOOTHING = 0.12;
const MAX_PATH_STEP = 8;

const renderStateByCanvas = new WeakMap<HTMLCanvasElement, {
  cameraX: number;
  cameraY: number;
  zoom: number;
  lastMass: number;
  lastPellets: number;
  eatFlash: number;
  growthFlash: number;
  lastNow: number;
}>();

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

function smoothstep(value: number) {
  const next = clamp(value, 0, 1);
  return next * next * (3 - 2 * next);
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
      : smoothstep(
          clamp(
            (targetNow - older.serverNow) / Math.max(1, newer.serverNow - older.serverNow),
            0,
            1
          )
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

function computeTargetZoom(mass: number) {
  return clamp(1.02 - Math.max(0, mass - 10) * 0.00105, 0.8, 1.02);
}

function getRenderState(
  canvas: HTMLCanvasElement,
  localPlayer: PixelSnakeSnapshotPlayer | undefined,
  scene: PixelSnakeInterpolatedScene,
  now: number
) {
  const fallbackX = localPlayer?.x ?? scene.world.width / 2;
  const fallbackY = localPlayer?.y ?? scene.world.height / 2;
  const fallbackMass = scene.you?.mass ?? localPlayer?.mass ?? 10;
  let state = renderStateByCanvas.get(canvas);
  if (!state) {
    state = {
      cameraX: fallbackX,
      cameraY: fallbackY,
      zoom: computeTargetZoom(fallbackMass),
      lastMass: fallbackMass,
      lastPellets: scene.you?.pellets ?? 0,
      eatFlash: 0,
      growthFlash: 0,
      lastNow: now
    };
    renderStateByCanvas.set(canvas, state);
  }
  return state;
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
  sky.addColorStop(0, "#08111d");
  sky.addColorStop(0.56, "#060b14");
  sky.addColorStop(1, "#03050a");
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  const ambientGlow = context.createRadialGradient(
    width * 0.48,
    height * 0.42,
    width * 0.08,
    width * 0.48,
    height * 0.42,
    width * 0.62
  );
  ambientGlow.addColorStop(0, "rgba(124, 226, 255, 0.055)");
  ambientGlow.addColorStop(1, "rgba(124, 226, 255, 0)");
  context.fillStyle = ambientGlow;
  context.fillRect(0, 0, width, height);

  const worldLeft = (0 - cameraX) * zoom + width / 2;
  const worldTop = (0 - cameraY) * zoom + height / 2;
  const worldWidth = scene.world.width * zoom;
  const worldHeight = scene.world.height * zoom;

  context.save();
  context.strokeStyle = "rgba(255, 122, 122, 0.66)";
  context.lineWidth = 5;
  context.strokeRect(worldLeft, worldTop, worldWidth, worldHeight);
  context.strokeStyle = "rgba(255, 122, 122, 0.12)";
  context.lineWidth = 12;
  context.strokeRect(worldLeft, worldTop, worldWidth, worldHeight);

  if (sprites.borderTile) {
    const tileSize = 32 * zoom;
    context.globalAlpha = 0.2;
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

  const vignette = context.createRadialGradient(
    width * 0.5,
    height * 0.5,
    width * 0.16,
    width * 0.5,
    height * 0.5,
    width * 0.82
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.24)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, width, height);
}

function drawPellets(
  context: CanvasRenderingContext2D,
  scene: PixelSnakeInterpolatedScene,
  sprites: PixelSnakeSpriteSet,
  cameraX: number,
  cameraY: number,
  width: number,
  height: number,
  zoom: number,
  pulseSeed: number
) {
  const time = pulseSeed * 0.004;
  for (let index = 0; index < scene.pellets.length; index += 1) {
    const pellet = scene.pellets[index];
    const screen = worldToScreen(pellet, cameraX, cameraY, width, height, zoom);
    const cull = pellet.kind === "drop" ? 52 : 44;
    if (screen.x < -cull || screen.y < -cull || screen.x > width + cull || screen.y > height + cull) {
      continue;
    }

    const twinkle = 1 + Math.sin(time + index * 0.45) * 0.08;
    const baseSize = pellet.kind === "drop" ? 16 : 11.5;
    const minSize = pellet.kind === "drop" ? 12.5 : 8.8;
    const size = Math.max(minSize, baseSize * zoom) * twinkle;
    const glowColor = pellet.kind === "drop" ? "rgba(255, 209, 102, 0.72)" : "rgba(124, 226, 255, 0.72)";
    const fillColor = pellet.kind === "drop" ? "#ffd166" : "#8af0ff";

    context.save();
    context.shadowColor = glowColor;
    context.shadowBlur = pellet.kind === "drop" ? 22 : 16;
    context.fillStyle = fillColor;

    if (sprites.pellet) {
      context.drawImage(sprites.pellet, screen.x - size / 2, screen.y - size / 2, size, size);
    } else {
      context.beginPath();
      context.arc(screen.x, screen.y, size * 0.42, 0, Math.PI * 2);
      context.fill();
    }

    context.shadowBlur = 0;
    context.lineWidth = pellet.kind === "drop" ? 2.4 : 2;
    context.strokeStyle =
      pellet.kind === "drop"
        ? "rgba(255, 245, 214, 0.86)"
        : "rgba(240, 252, 255, 0.84)";
    context.beginPath();
    context.arc(screen.x, screen.y, size * 0.44, 0, Math.PI * 2);
    context.stroke();

    context.fillStyle = pellet.kind === "drop" ? "rgba(255, 255, 226, 0.88)" : "rgba(255, 255, 255, 0.86)";
    context.beginPath();
    context.arc(screen.x - size * 0.12, screen.y - size * 0.12, Math.max(1.6, size * 0.14), 0, Math.PI * 2);
    context.fill();

    context.globalAlpha = 0.18;
    context.fillStyle = pellet.kind === "drop" ? "#fff4d0" : "#dffcff";
    context.beginPath();
    context.arc(screen.x, screen.y, size * 0.58, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}

function buildSnakeSpine(player: PixelSnakeSnapshotPlayer) {
  const spine = [{ x: player.x, y: player.y }, ...player.body];
  const deduped: Array<{ x: number; y: number }> = [];
  for (const point of spine) {
    const previous = deduped[deduped.length - 1];
    if (!previous || Math.hypot(previous.x - point.x, previous.y - point.y) > 0.32) {
      deduped.push(point);
    }
  }
  if (deduped.length === 1) {
    deduped.push({
      x: deduped[0].x - Math.cos(player.angle) * 8,
      y: deduped[0].y - Math.sin(player.angle) * 8
    });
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
  const ordered = [...points]
    .reverse()
    .map((point) => worldToScreen(point, cameraX, cameraY, width, height, zoom));

  if (ordered.length < 2) {
    return ordered;
  }

  const densified = [ordered[0]];
  for (let index = 1; index < ordered.length; index += 1) {
    const previous = ordered[index - 1];
    const current = ordered[index];
    const distance = Math.hypot(current.x - previous.x, current.y - previous.y);
    const steps = Math.max(1, Math.ceil(distance / MAX_PATH_STEP));
    for (let step = 1; step < steps; step += 1) {
      const amount = step / steps;
      densified.push({
        x: lerp(previous.x, current.x, amount),
        y: lerp(previous.y, current.y, amount)
      });
    }
    densified.push(current);
  }

  return densified;
}

function traceSmoothPath(
  context: CanvasRenderingContext2D,
  points: Array<{ x: number; y: number }>
) {
  if (points.length === 0) {
    return;
  }

  context.beginPath();
  context.moveTo(points[0].x, points[0].y);

  if (points.length === 1) {
    return;
  }

  if (points.length === 2) {
    context.lineTo(points[1].x, points[1].y);
    return;
  }

  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] ?? points[index];
    const current = points[index];
    const next = points[index + 1];
    const after = points[index + 2] ?? next;

    const cp1x = current.x + (next.x - previous.x) * PATH_SMOOTHING;
    const cp1y = current.y + (next.y - previous.y) * PATH_SMOOTHING;
    const cp2x = next.x - (after.x - current.x) * PATH_SMOOTHING;
    const cp2y = next.y - (after.y - current.y) * PATH_SMOOTHING;

    context.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, next.x, next.y);
  }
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
  traceSmoothPath(context, points);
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
    context.globalAlpha = 0.36;
    context.shadowColor = palette.glow;
    context.shadowBlur = 18;
    strokeSpine(context, path, bodyWidth + 8, palette.glow);
  } else if (trailId === "comet") {
    context.globalAlpha = 0.24;
    strokeSpine(context, path, bodyWidth + 12, palette.glow);
    context.globalAlpha = 0.16;
    strokeSpine(context, path, bodyWidth + 18, palette.glow);
  } else if (trailId === "glitch") {
    context.globalAlpha = 0.18;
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

  if (patternId === "clean") {
    strokeSpine(context, path, Math.max(2, bodyWidth * 0.14), "rgba(255, 255, 255, 0.12)");
  } else if (patternId === "racer") {
    strokeSpine(context, path, Math.max(2, bodyWidth * 0.16), palette.accent);
  } else if (patternId === "banded") {
    context.setLineDash([bodyWidth * 0.72, bodyWidth * 0.48]);
    strokeSpine(context, path, Math.max(3, bodyWidth * 0.22), palette.accent);
  } else if (patternId === "venom") {
    context.setLineDash([bodyWidth * 0.2, bodyWidth * 0.4]);
    strokeSpine(context, path, Math.max(2, bodyWidth * 0.14), palette.accent);
  } else if (patternId === "royal") {
    strokeSpine(context, path, Math.max(2, bodyWidth * 0.1), palette.accent);
    context.globalAlpha = 0.14;
    strokeSpine(context, path, Math.max(2, bodyWidth * 0.32), palette.accent);
  } else if (patternId === "glitch") {
    context.setLineDash([bodyWidth * 0.32, bodyWidth * 0.22]);
    strokeSpine(context, path, Math.max(2, bodyWidth * 0.11), "rgba(255, 255, 255, 0.36)");
  }
  context.restore();
}

function drawHead(
  context: CanvasRenderingContext2D,
  player: PixelSnakeSnapshotPlayer,
  head: { x: number; y: number },
  headSize: number,
  palette: ReturnType<typeof resolvePixelSnakePalette>,
  appearance: PixelSnakeAppearance,
  feedbackPulse = 0
) {
  const headOption = resolvePixelSnakeOption(PIXEL_SNAKE_HEADS, appearance.headId);
  const eyesOption = resolvePixelSnakeOption(PIXEL_SNAKE_EYES, appearance.eyesId);

  context.save();
  context.translate(head.x, head.y);
  context.rotate(player.angle);
  context.shadowColor = palette.glow;
  context.shadowBlur = player.boosting ? 14 : 8;

  if (feedbackPulse > 0.01) {
    context.save();
    context.globalAlpha = 0.16 + feedbackPulse * 0.16;
    context.fillStyle = palette.glow;
    context.beginPath();
    context.arc(0, 0, headSize * (1.04 + feedbackPulse * 0.12), 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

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

  context.fillStyle = "rgba(255, 255, 255, 0.14)";
  context.beginPath();
  context.arc(headSize * 0.02, -headSize * 0.1, headSize * 0.18, 0, Math.PI * 2);
  context.fill();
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
  appearance: PixelSnakeAppearance,
  feedbackPulse = 0
) {
  const palette = resolvePixelSnakePalette(appearance);
  const pattern = resolvePixelSnakeOption(PIXEL_SNAKE_PATTERNS, appearance.patternId);
  const trail = resolvePixelSnakeOption(PIXEL_SNAKE_TRAILS, appearance.trailId);
  const spine = buildSnakeSpine(player);
  const screenPath = buildScreenPath(spine, cameraX, cameraY, width, height, zoom);
  if (!screenPath.length) {
    return;
  }

  const bodyWidth = Math.max(9, (8.4 + Math.sqrt(player.mass) * 1.5) * zoom);
  drawTrailEffect(context, trail.id, screenPath, bodyWidth, palette, player.boosting);

  context.save();
  if (feedbackPulse > 0.01) {
    context.globalAlpha = 0.12 + feedbackPulse * 0.14;
    strokeSpine(context, screenPath, bodyWidth + 10 + feedbackPulse * 4, palette.glow);
    context.globalAlpha = 1;
  }
  strokeSpine(context, screenPath, bodyWidth + 10, "rgba(3, 8, 15, 0.42)");
  strokeSpine(context, screenPath, bodyWidth + 4, palette.secondary);
  strokeSpine(context, screenPath, bodyWidth, palette.primary);
  strokeSpine(context, screenPath, Math.max(2.5, bodyWidth * 0.32), "rgba(255, 255, 255, 0.12)");
  drawPatternOverlay(context, pattern.id, screenPath, bodyWidth, palette);
  drawTailCap(context, screenPath[0], Math.max(3.5, bodyWidth * 0.16), palette.primary);
  context.restore();

  const head = worldToScreen(player, cameraX, cameraY, width, height, zoom);
  drawHead(context, player, head, bodyWidth * 0.68, palette, appearance, feedbackPulse);

  context.save();
  context.font = `${Math.max(10, 12 * zoom)}px "Space Grotesk"`;
  context.textAlign = "center";
  context.fillStyle = player.connected ? "#f5f7ff" : "#ffce73";
  context.fillText(player.displayName, head.x, head.y - bodyWidth * 1.12);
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
  const now = Date.now();
  context.clearRect(0, 0, width, height);
  if (!scene) {
    context.fillStyle = "#050a12";
    context.fillRect(0, 0, width, height);
    return;
  }

  const localPlayer = scene.you
    ? scene.players.find((player) => player.sessionId === scene.you?.sessionId) ?? scene.players[0]
    : scene.players[0];

  const canvas = context.canvas as HTMLCanvasElement;
  const state = getRenderState(canvas, localPlayer, scene, now);
  const deltaSeconds = clamp((now - state.lastNow) / 1000, 0.001, 0.05);
  state.lastNow = now;

  const targetCameraX = localPlayer?.x ?? scene.world.width / 2;
  const targetCameraY = localPlayer?.y ?? scene.world.height / 2;
  const targetZoom = computeTargetZoom(scene.you?.mass ?? localPlayer?.mass ?? 10);
  const cameraBlend = 1 - Math.exp(-deltaSeconds * 11);
  const zoomBlend = 1 - Math.exp(-deltaSeconds * 3.6);
  state.cameraX = lerp(state.cameraX, targetCameraX, cameraBlend);
  state.cameraY = lerp(state.cameraY, targetCameraY, cameraBlend);
  state.zoom = lerp(state.zoom, targetZoom, zoomBlend);

  const pelletGain = Math.max(0, (scene.you?.pellets ?? state.lastPellets) - state.lastPellets);
  const massGain = Math.max(0, (scene.you?.mass ?? state.lastMass) - state.lastMass);
  if (pelletGain > 0 || massGain > 0.05) {
    state.eatFlash = Math.min(1.1, state.eatFlash + pelletGain * 0.18 + massGain * 0.014);
    state.growthFlash = Math.min(1.15, state.growthFlash + massGain * 0.045 + pelletGain * 0.05);
  }
  state.eatFlash = Math.max(0, state.eatFlash - deltaSeconds * 2.6);
  state.growthFlash = Math.max(0, state.growthFlash - deltaSeconds * 1.6);
  state.lastPellets = scene.you?.pellets ?? state.lastPellets;
  state.lastMass = scene.you?.mass ?? state.lastMass;

  drawBackground(context, width, height, scene, sprites, state.cameraX, state.cameraY, state.zoom);
  drawPellets(
    context,
    scene,
    sprites,
    state.cameraX,
    state.cameraY,
    width,
    height,
    state.zoom,
    now
  );

  const sortedPlayers = [...scene.players].sort((left, right) => left.mass - right.mass);
  sortedPlayers.forEach((player) => {
    const isLocal = player.sessionId === scene.you?.sessionId;
    drawSnake(
      context,
      player,
      state.cameraX,
      state.cameraY,
      width,
      height,
      state.zoom,
      resolveAppearanceForPlayer(player, isLocal, options.localAppearance),
      isLocal ? Math.max(state.eatFlash, state.growthFlash) : 0
    );
  });
}
