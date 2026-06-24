import {
  PIXEL_SNAKE_DEFAULT_SURFACED_MODE,
  PIXEL_SNAKE_MODE_LIVE_RANKED,
  claimPixelSnakeMatchSummary,
  ensurePixelSnakeLiveSchema,
  findPixelSnakeMatchSummary,
  normalizePixelSnakeLiveMode
} from "./pixel-snake-live-shared.js";

function jsonRequest(url, body) {
  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify(body)
  });
}

export function getPixelSnakeLiveMode(mode) {
  return normalizePixelSnakeLiveMode(mode || PIXEL_SNAKE_DEFAULT_SURFACED_MODE);
}

export async function reservePixelSnakeLiveRoom(env, { playerKey, displayName, roomCode = null } = {}) {
  if (!env?.PIXEL_SNAKE_LOBBY?.getByName) {
    throw new Error("Pixel Snake live lobby binding is not configured.");
  }

  const stub = env.PIXEL_SNAKE_LOBBY.getByName("global");
  const response = await stub.fetch(
    jsonRequest("https://pixel-snake.internal/join", {
      playerKey,
      displayName,
      roomCode,
      mode: PIXEL_SNAKE_MODE_LIVE_RANKED
    })
  );

  const payload = await response.json();
  if (!response.ok || !payload?.ok) {
    throw new Error(payload?.error || "Live room reservation failed.");
  }

  return payload;
}

export function validatePixelSnakeSocketUpgrade(request) {
  const upgrade = request.headers.get("Upgrade");
  return typeof upgrade === "string" && upgrade.toLowerCase() === "websocket";
}

export async function proxyPixelSnakeSocketUpgrade(env, { roomId, sessionId, joinToken }) {
  if (!env?.PIXEL_SNAKE_ARENAS?.getByName) {
    throw new Error("Pixel Snake arena binding is not configured.");
  }

  const stub = env.PIXEL_SNAKE_ARENAS.getByName(roomId);
  return stub.fetch(
    new Request(`https://pixel-snake.internal/ws?sessionId=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(joinToken)}`, {
      headers: {
        Upgrade: "websocket",
        Connection: "Upgrade"
      }
    })
  );
}

export async function readPixelSnakeMatchSummary(env, proofRef, playerKey) {
  if (!env?.PRISMTEK_DB) {
    return null;
  }

  await ensurePixelSnakeLiveSchema(env.PRISMTEK_DB);
  return findPixelSnakeMatchSummary(env.PRISMTEK_DB, proofRef, playerKey);
}

export async function claimPixelSnakeRankedSummary(env, { proofRef, playerKey, runId }) {
  if (!env?.PRISMTEK_DB) {
    throw new Error("Pixel Snake ranked summaries require D1.");
  }

  await ensurePixelSnakeLiveSchema(env.PRISMTEK_DB);
  return claimPixelSnakeMatchSummary(env.PRISMTEK_DB, proofRef, playerKey, runId);
}

export function pixelSnakeStatsEqual(clientStats, authoritativeStats) {
  if (!clientStats || !authoritativeStats) {
    return false;
  }

  const keys = [
    "mode",
    "proofType",
    "durationMs",
    "pellets",
    "kills",
    "boostBursts",
    "boostFrames",
    "topLength",
    "deathDropsClaimed",
    "placement",
    "playerCount"
  ];

  return keys.every((key) => Number(clientStats[key] ?? clientStats?.[key]) === Number(authoritativeStats[key] ?? authoritativeStats?.[key]) || String(clientStats[key] ?? "") === String(authoritativeStats[key] ?? ""));
}
