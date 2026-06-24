import { PIXEL_SNAKE_MODE_LIVE_RANKED, createPixelSnakeMatchSummaryId } from "../../../functions/lib/pixel-snake-live-shared.js";

export const PIXEL_SNAKE_WORLD_WIDTH = 3400;
export const PIXEL_SNAKE_WORLD_HEIGHT = 3400;
export const PIXEL_SNAKE_TICK_MS = 50;
export const PIXEL_SNAKE_SNAPSHOT_MS = 100;
export const PIXEL_SNAKE_MAX_PLAYERS = 8;
export const PIXEL_SNAKE_DISCONNECT_GRACE_MS = 8_000;
export const PIXEL_SNAKE_ROOM_EMPTY_TTL_MS = 90_000;
export const PIXEL_SNAKE_DROP_TTL_MS = 20_000;
export const PIXEL_SNAKE_DEAD_LINGER_MS = 300;
export const PIXEL_SNAKE_TOKEN_TTL_MS = 15_000;
export const PIXEL_SNAKE_PELLET_TARGET = 520;

const PLAYER_BASE_MASS = 10;
const PLAYER_MIN_MASS = 6;
const PLAYER_SEGMENT_STEP = 3.6;
const PLAYER_RADIUS_SCALE = 1.08;
const PLAYER_SPEED = 160;
const PLAYER_BOOST_SPEED = 255;
const PLAYER_BOOST_DRAIN_PER_SECOND = 5.8;
const BOOST_DROP_INTERVAL_MS = 160;
const TURN_RATE_PER_SECOND = 5.6;
const PELLET_VALUE = 1;
const DROP_VALUE = 2;
const HEAD_BUFFER_POINTS = 5;
const MAX_COLLISION_SAMPLE_POINTS = 36;
const MAX_RENDER_SAMPLE_POINTS = 72;
const RANKED_SCORE_BASE_LENGTH = 18;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function floorInt(value) {
  return Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
}

function normalizeAngle(value) {
  let normalized = value;
  while (normalized > Math.PI) normalized -= Math.PI * 2;
  while (normalized < -Math.PI) normalized += Math.PI * 2;
  return normalized;
}

function shortestAngleDelta(current, target) {
  return normalizeAngle(target - current);
}

function distanceSquared(left, right) {
  const dx = left.x - right.x;
  const dy = left.y - right.y;
  return dx * dx + dy * dy;
}

function createRng(seed) {
  let hash = 2166136261 >>> 0;
  const text = String(seed ?? "pixel-snake-room");
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return () => {
    hash += 0x6d2b79f5;
    let value = Math.imul(hash ^ (hash >>> 15), 1 | hash);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function createColorFromPlayerKey(playerKey) {
  const palette = ["#75ffbb", "#7ce2ff", "#ffd166", "#ff7b7b", "#c9a4ff", "#ff9de1", "#9df6ff", "#ffad5c"];
  let hash = 0;
  const source = String(playerKey ?? "guest");
  for (let index = 0; index < source.length; index += 1) {
    hash = (hash * 31 + source.charCodeAt(index)) >>> 0;
  }
  return palette[hash % palette.length];
}

function randomPoint(random) {
  return {
    x: 160 + random() * (PIXEL_SNAKE_WORLD_WIDTH - 320),
    y: 160 + random() * (PIXEL_SNAKE_WORLD_HEIGHT - 320)
  };
}

function createTrailPoint(x, y) {
  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2))
  };
}

function createPellet(random, now, value = PELLET_VALUE, kind = "pellet") {
  const point = randomPoint(random);
  return {
    id: crypto.randomUUID(),
    x: point.x,
    y: point.y,
    value,
    kind,
    expiresAt: kind === "drop" ? now + PIXEL_SNAKE_DROP_TTL_MS : null
  };
}

function buildPlayerRadius(mass) {
  return 5.5 + Math.sqrt(Math.max(PLAYER_MIN_MASS, mass)) * PLAYER_RADIUS_SCALE;
}

function buildBodyPointLimit(player) {
  return Math.max(18, Math.round(player.mass * 1.9 + Math.sqrt(player.mass) * 4));
}

function sampleBody(body, maxPoints = MAX_COLLISION_SAMPLE_POINTS) {
  if (!Array.isArray(body) || body.length === 0) {
    return [];
  }

  if (body.length <= maxPoints) {
    return [...body];
  }

  const headBiasCount = Math.min(Math.max(10, Math.floor(maxPoints * 0.45)), maxPoints - 4);
  const sampled = body.slice(0, headBiasCount);
  const remaining = body.slice(headBiasCount);
  const remainingSlots = Math.max(1, maxPoints - sampled.length);
  const stride = Math.max(1, Math.floor(remaining.length / remainingSlots));

  for (let index = 0; index < remaining.length; index += stride) {
    sampled.push(remaining[index]);
    if (sampled.length >= maxPoints) {
      break;
    }
  }

  return sampled;
}

function buildPlacementBonus(placement, playerCount) {
  const safePlacement = clamp(floorInt(placement), 1, Math.max(1, floorInt(playerCount)));
  const outranked = Math.max(0, floorInt(playerCount) - safePlacement);
  const winnerBonus = safePlacement === 1 ? 320 : 0;
  return outranked * 140 + winnerBonus;
}

export function computePixelSnakeRankedScore(stats) {
  return (
    floorInt(stats.durationMs / 1000) * 4 +
    floorInt(stats.pellets) * 8 +
    floorInt(stats.kills) * 240 +
    Math.max(0, floorInt(stats.topLength) - RANKED_SCORE_BASE_LENGTH) * 20 +
    floorInt(stats.deathDropsClaimed) * 45 +
    floorInt(stats.boostFrames / 30) +
    buildPlacementBonus(stats.placement, stats.playerCount)
  );
}

export function createLobbyState(now = Date.now()) {
  return {
    rooms: new Map(),
    lastPrunedAt: now
  };
}

function createPlayerSession(roomId, roomCode, playerKey, displayName, random, now) {
  const point = randomPoint(random);
  const angle = random() * Math.PI * 2;
  const sessionId = crypto.randomUUID();
  const spawnToken = crypto.randomUUID();
  return {
    roomId,
    roomCode,
    sessionId,
    playerKey,
    displayName,
    color: createColorFromPlayerKey(playerKey),
    x: point.x,
    y: point.y,
    angle,
    targetAngle: angle,
    mass: PLAYER_BASE_MASS,
    alive: true,
    connected: false,
    disconnectedAt: null,
    spawnedAt: now,
    endedAt: null,
    matchId: `${roomId}:${sessionId}`,
    placement: null,
    kills: 0,
    pellets: 0,
    deathDropsClaimed: 0,
    boostFrames: 0,
    boostBursts: 0,
    boosting: false,
    boostDropAt: now,
    topLength: PLAYER_BASE_MASS,
    body: [createTrailPoint(point.x, point.y)],
    joinToken: spawnToken,
    joinTokenExpiresAt: now + PIXEL_SNAKE_TOKEN_TTL_MS,
    lastInputAt: now,
    lastSnapshotAt: now,
    lastSeenAt: now,
    inputAngle: angle,
    pendingRemoval: false,
    summaryPersisted: false
  };
}

function createRoomState({ roomId, roomCode, mode = PIXEL_SNAKE_MODE_LIVE_RANKED, now = Date.now(), seed = roomId }) {
  const random = createRng(seed);
  const pellets = Array.from({ length: PIXEL_SNAKE_PELLET_TARGET }, () => createPellet(random, now));
  return {
    roomId,
    roomCode,
    mode,
    createdAt: now,
    startedAt: now,
    updatedAt: now,
    lastTickAt: now,
    lastSnapshotAt: 0,
    lastPlayerAt: now,
    maxPlayersSeen: 0,
    random,
    players: new Map(),
    pellets,
    completedSummaries: [],
    events: []
  };
}

function serializePlayerForSnapshot(player) {
  return {
    sessionId: player.sessionId,
    playerKey: player.playerKey,
    displayName: player.displayName,
    color: player.color,
    x: Number(player.x.toFixed(2)),
    y: Number(player.y.toFixed(2)),
    angle: Number(player.angle.toFixed(4)),
    mass: Number(player.mass.toFixed(2)),
    alive: player.alive,
    connected: player.connected,
    boosting: player.boosting,
    body: sampleBody(player.body, MAX_RENDER_SAMPLE_POINTS)
  };
}

export class PixelSnakeArenaEngine {
  constructor({ roomId, roomCode, mode = PIXEL_SNAKE_MODE_LIVE_RANKED, now = Date.now(), seed = roomId } = {}) {
    this.state = createRoomState({ roomId, roomCode, mode, now, seed });
  }

  reservePlayer({ playerKey, displayName, now = Date.now() }) {
    const existing = [...this.state.players.values()].find(
      (player) =>
        player.playerKey === playerKey &&
        player.alive &&
        (!player.disconnectedAt || now - player.disconnectedAt <= PIXEL_SNAKE_DISCONNECT_GRACE_MS)
    );

    if (existing) {
      existing.displayName = displayName;
      existing.joinToken = crypto.randomUUID();
      existing.joinTokenExpiresAt = now + PIXEL_SNAKE_TOKEN_TTL_MS;
      existing.lastSeenAt = now;
      this.state.updatedAt = now;
      return {
        roomId: this.state.roomId,
        roomCode: this.state.roomCode,
        sessionId: existing.sessionId,
        joinToken: existing.joinToken,
        reconnectWindowMs: PIXEL_SNAKE_DISCONNECT_GRACE_MS,
        mode: this.state.mode,
        playersAlive: this.playersAlive
      };
    }

    if (this.playersAlive >= PIXEL_SNAKE_MAX_PLAYERS) {
      return {
        roomId: this.state.roomId,
        roomCode: this.state.roomCode,
        full: true,
        mode: this.state.mode,
        playersAlive: this.playersAlive
      };
    }

    const player = createPlayerSession(this.state.roomId, this.state.roomCode, playerKey, displayName, this.state.random, now);
    this.state.players.set(player.sessionId, player);
    this.state.maxPlayersSeen = Math.max(this.state.maxPlayersSeen, this.playersAlive);
    this.state.lastPlayerAt = now;
    this.state.updatedAt = now;

    return {
      roomId: this.state.roomId,
      roomCode: this.state.roomCode,
      sessionId: player.sessionId,
      joinToken: player.joinToken,
      reconnectWindowMs: PIXEL_SNAKE_DISCONNECT_GRACE_MS,
      mode: this.state.mode,
      playersAlive: this.playersAlive
    };
  }

  connectPlayer(sessionId, joinToken, now = Date.now()) {
    const player = this.state.players.get(sessionId);
    if (!player || !player.alive) {
      return { ok: false, reason: "unknown-session" };
    }
    if (player.joinToken !== joinToken || player.joinTokenExpiresAt < now) {
      return { ok: false, reason: "invalid-token" };
    }

    player.connected = true;
    player.disconnectedAt = null;
    player.lastSeenAt = now;
    player.joinTokenExpiresAt = now + PIXEL_SNAKE_DISCONNECT_GRACE_MS;
    this.state.updatedAt = now;
    this.state.lastPlayerAt = now;

    return { ok: true, player };
  }

  receiveInput(sessionId, input, now = Date.now()) {
    const player = this.state.players.get(sessionId);
    if (!player || !player.alive || !player.connected || typeof input !== "object" || input === null) {
      return;
    }

    if (Number.isFinite(input.angle)) {
      player.inputAngle = normalizeAngle(Number(input.angle));
      player.lastInputAt = now;
    }

    const boosting = Boolean(input.boost) && player.mass > PLAYER_MIN_MASS + 1;
    if (boosting && !player.boosting) {
      player.boostBursts += 1;
    }
    player.boosting = boosting;
    player.lastSeenAt = now;
  }

  markDisconnected(sessionId, now = Date.now()) {
    const player = this.state.players.get(sessionId);
    if (!player || !player.alive) {
      return;
    }

    player.connected = false;
    player.disconnectedAt = now;
    player.boosting = false;
    player.lastSeenAt = now;
    player.joinTokenExpiresAt = now + PIXEL_SNAKE_DISCONNECT_GRACE_MS;
  }

  tick(now = Date.now()) {
    const deltaMs = Math.max(0, now - this.state.lastTickAt || PIXEL_SNAKE_TICK_MS);
    const deltaSeconds = deltaMs / 1000;
    this.state.lastTickAt = now;
    this.state.updatedAt = now;

    this.updatePlayers(now, deltaMs, deltaSeconds);
    this.collectPellets(now);
    this.resolveCollisions(now);
    this.pruneDrops(now);
    this.refillPellets(now);
    this.cleanupPlayers(now);
  }

  updatePlayers(now, deltaMs, deltaSeconds) {
    for (const player of this.state.players.values()) {
      if (!player.alive) {
        continue;
      }

      const angleDelta = shortestAngleDelta(player.angle, player.inputAngle);
      const maxTurn = TURN_RATE_PER_SECOND * deltaSeconds;
      player.angle = normalizeAngle(player.angle + clamp(angleDelta, -maxTurn, maxTurn));

      if (player.boosting && player.mass > PLAYER_MIN_MASS) {
        player.mass = Math.max(PLAYER_MIN_MASS, player.mass - PLAYER_BOOST_DRAIN_PER_SECOND * deltaSeconds);
        player.boostFrames += deltaMs;
        if (now - player.boostDropAt >= BOOST_DROP_INTERVAL_MS) {
          player.boostDropAt = now;
          this.state.pellets.push({
            id: crypto.randomUUID(),
            x: player.x - Math.cos(player.angle) * 12,
            y: player.y - Math.sin(player.angle) * 12,
            value: DROP_VALUE,
            kind: "drop",
            expiresAt: now + PIXEL_SNAKE_DROP_TTL_MS
          });
        }
      }

      const speed = player.boosting ? PLAYER_BOOST_SPEED : PLAYER_SPEED;
      player.x += Math.cos(player.angle) * speed * deltaSeconds;
      player.y += Math.sin(player.angle) * speed * deltaSeconds;
      player.topLength = Math.max(player.topLength, player.mass);

      const headPoint = createTrailPoint(player.x, player.y);
      const leadingPoint = player.body[0];
      if (!leadingPoint || Math.hypot(leadingPoint.x - headPoint.x, leadingPoint.y - headPoint.y) >= PLAYER_SEGMENT_STEP) {
        player.body.unshift(headPoint);
      } else {
        player.body[0] = headPoint;
      }
      player.body = player.body.slice(0, buildBodyPointLimit(player));
      player.lastSeenAt = now;
    }
  }

  collectPellets(now) {
    const survivors = [];
    for (const pellet of this.state.pellets) {
      let claimed = false;
      for (const player of this.state.players.values()) {
        if (!player.alive) {
          continue;
        }

        const radius = buildPlayerRadius(player.mass) + 4;
        if (distanceSquared(player, pellet) <= radius * radius) {
          player.mass += pellet.value * 1.5;
          player.topLength = Math.max(player.topLength, player.mass);
          if (pellet.kind === "drop") {
            player.deathDropsClaimed += 1;
          } else {
            player.pellets += 1;
          }
          claimed = true;
          break;
        }
      }

      if (!claimed) {
        survivors.push(pellet);
      }
    }
    this.state.pellets = survivors;
    this.state.updatedAt = now;
  }

  resolveCollisions(now) {
    const alivePlayers = [...this.state.players.values()].filter((player) => player.alive);
    const eliminated = new Map();

    for (const player of alivePlayers) {
      const radius = buildPlayerRadius(player.mass);
      if (player.x < radius || player.x > PIXEL_SNAKE_WORLD_WIDTH - radius || player.y < radius || player.y > PIXEL_SNAKE_WORLD_HEIGHT - radius) {
        eliminated.set(player.sessionId, { attackerId: null, reason: "boundary" });
        continue;
      }

      for (const other of alivePlayers) {
        if (other.sessionId === player.sessionId) {
          continue;
        }

        const headDistance = distanceSquared(player, other);
        const headRadius = radius + buildPlayerRadius(other.mass) - 4;
        if (headDistance <= headRadius * headRadius) {
          if (player.mass === other.mass) {
            eliminated.set(player.sessionId, { attackerId: null, reason: "head-on" });
            eliminated.set(other.sessionId, { attackerId: null, reason: "head-on" });
          } else if (player.mass < other.mass) {
            eliminated.set(player.sessionId, { attackerId: other.sessionId, reason: "head-on" });
          }
          continue;
        }

        const sampledBody = sampleBody(other.body, MAX_COLLISION_SAMPLE_POINTS);
        for (let index = HEAD_BUFFER_POINTS; index < sampledBody.length; index += 1) {
          const point = sampledBody[index];
          const collisionRadius = radius + 4;
          if (distanceSquared(player, point) <= collisionRadius * collisionRadius) {
            eliminated.set(player.sessionId, { attackerId: other.sessionId, reason: "body" });
            break;
          }
        }
      }
    }

    for (const [sessionId, info] of eliminated.entries()) {
      if (eliminated.get(sessionId)?.processed) {
        continue;
      }
      const player = this.state.players.get(sessionId);
      if (!player || !player.alive) {
        continue;
      }
      this.killPlayer(player, now, info.attackerId, info.reason);
      info.processed = true;
    }
  }

  killPlayer(player, now, attackerId = null, reason = "body") {
    player.alive = false;
    player.connected = false;
    player.endedAt = now;
    player.placement = this.playersAlive + 1;
    player.pendingRemoval = true;
    const attacker = attackerId ? this.state.players.get(attackerId) : null;
    if (attacker && attacker.alive && attacker.sessionId !== player.sessionId) {
      attacker.kills += 1;
    }

    const dropCount = Math.min(36, Math.max(10, Math.round(player.mass * 1.4)));
    const stride = Math.max(1, Math.floor(player.body.length / dropCount));
    for (let index = 0; index < player.body.length; index += stride) {
      const point = player.body[index];
      this.state.pellets.push({
        id: crypto.randomUUID(),
        x: point.x,
        y: point.y,
        value: DROP_VALUE,
        kind: "drop",
        expiresAt: now + PIXEL_SNAKE_DROP_TTL_MS
      });
      if (this.state.pellets.length >= PIXEL_SNAKE_PELLET_TARGET + 160) {
        break;
      }
    }

    this.state.events.push({
      type: "elimination",
      at: now,
      playerKey: player.playerKey,
      displayName: player.displayName,
      attackerKey: attacker?.playerKey ?? null,
      reason
    });
  }

  pruneDrops(now) {
    this.state.pellets = this.state.pellets.filter((pellet) => pellet.kind !== "drop" || !pellet.expiresAt || pellet.expiresAt > now);
  }

  refillPellets(now) {
    while (this.state.pellets.length < PIXEL_SNAKE_PELLET_TARGET) {
      this.state.pellets.push(createPellet(this.state.random, now));
    }
  }

  cleanupPlayers(now) {
    for (const [sessionId, player] of this.state.players.entries()) {
      if (!player.alive) {
        if (!player.summaryPersisted) {
          this.state.completedSummaries.push(this.buildSummary(player, now));
          player.summaryPersisted = true;
        }
        if (now - (player.endedAt ?? now) >= PIXEL_SNAKE_DEAD_LINGER_MS) {
          this.state.players.delete(sessionId);
        }
        continue;
      }

      if (player.disconnectedAt && now - player.disconnectedAt >= PIXEL_SNAKE_DISCONNECT_GRACE_MS) {
        player.alive = false;
        player.endedAt = now;
        player.placement = this.playersAlive + 1;
        player.pendingRemoval = true;
        continue;
      }
    }
  }

  buildSummary(player, now) {
    const stats = {
      mode: this.state.mode,
      proofType: "pixel-snake-match-summary",
      durationMs: Math.max(2_500, now - player.spawnedAt),
      pellets: floorInt(player.pellets),
      kills: floorInt(player.kills),
      boostBursts: floorInt(player.boostBursts),
      boostFrames: floorInt(player.boostFrames),
      topLength: Math.round(player.topLength),
      deathDropsClaimed: floorInt(player.deathDropsClaimed),
      placement: clamp(floorInt(player.placement || this.playersAlive + 1), 1, Math.max(1, this.state.maxPlayersSeen)),
      playerCount: Math.max(1, this.state.maxPlayersSeen)
    };

    const score = computePixelSnakeRankedScore(stats);
    return {
      id: createPixelSnakeMatchSummaryId(),
      matchId: player.matchId,
      sessionId: player.sessionId,
      roomId: this.state.roomId,
      playerKey: player.playerKey,
      displayName: player.displayName,
      mode: this.state.mode,
      score,
      placement: stats.placement,
      playerCount: stats.playerCount,
      startedAt: new Date(player.spawnedAt).toISOString(),
      endedAt: new Date(player.endedAt ?? now).toISOString(),
      claimedRunId: null,
      createdAt: new Date(now).toISOString(),
      summary: {
        roomCode: this.state.roomCode,
        score,
        stats
      }
    };
  }

  consumeCompletedSummaries() {
    const completed = [...this.state.completedSummaries];
    this.state.completedSummaries = [];
    return completed;
  }

  consumeEvents() {
    const events = [...this.state.events];
    this.state.events = [];
    return events;
  }

  createSnapshot(sessionId, now = Date.now()) {
    const player = this.state.players.get(sessionId) ?? null;
    const alivePlayers = [...this.state.players.values()].filter((entry) => entry.alive);
    const sortedByMass = [...alivePlayers].sort((left, right) => right.mass - left.mass);
    const placement = player ? Math.max(1, sortedByMass.findIndex((entry) => entry.sessionId === player.sessionId) + 1 || sortedByMass.length + 1) : null;

    return {
      type: "snapshot",
      serverNow: now,
      roomId: this.state.roomId,
      roomCode: this.state.roomCode,
      mode: this.state.mode,
      world: {
        width: PIXEL_SNAKE_WORLD_WIDTH,
        height: PIXEL_SNAKE_WORLD_HEIGHT
      },
      playersAlive: alivePlayers.length,
      players: alivePlayers.map(serializePlayerForSnapshot),
      pellets: this.state.pellets.map((pellet) => ({
        id: pellet.id,
        x: Number(pellet.x.toFixed(2)),
        y: Number(pellet.y.toFixed(2)),
        value: pellet.value,
        kind: pellet.kind
      })),
      you: player
        ? {
            sessionId: player.sessionId,
            playerKey: player.playerKey,
            displayName: player.displayName,
            kills: floorInt(player.kills),
            pellets: floorInt(player.pellets),
            deathDropsClaimed: floorInt(player.deathDropsClaimed),
            mass: Number(player.mass.toFixed(2)),
            topLength: Math.round(player.topLength),
            placement,
            boostFrames: floorInt(player.boostFrames)
          }
        : null
    };
  }

  getRoomStatus(now = Date.now()) {
    return {
      roomId: this.state.roomId,
      roomCode: this.state.roomCode,
      mode: this.state.mode,
      playersAlive: this.playersAlive,
      joinable: this.playersAlive < PIXEL_SNAKE_MAX_PLAYERS,
      updatedAt: now
    };
  }

  get needsSnapshot() {
    return this.playersAlive > 0;
  }

  get playersAlive() {
    return [...this.state.players.values()].filter((player) => player.alive).length;
  }

  isEmpty() {
    return this.state.players.size === 0;
  }

  shouldShutdown(now = Date.now()) {
    return this.isEmpty() && now - this.state.lastPlayerAt >= PIXEL_SNAKE_ROOM_EMPTY_TTL_MS;
  }
}

export function upsertLobbyRoom(lobbyState, roomStatus, now = Date.now()) {
  lobbyState.rooms.set(roomStatus.roomId, {
    roomId: roomStatus.roomId,
    roomCode: roomStatus.roomCode,
    mode: roomStatus.mode,
    playersAlive: roomStatus.playersAlive,
    joinable: roomStatus.joinable,
    updatedAt: now
  });
  lobbyState.lastPrunedAt = now;
  return roomStatus;
}

export function pruneLobbyRooms(lobbyState, now = Date.now()) {
  for (const [roomId, room] of lobbyState.rooms.entries()) {
    if (now - room.updatedAt >= PIXEL_SNAKE_ROOM_EMPTY_TTL_MS) {
      lobbyState.rooms.delete(roomId);
    }
  }
  lobbyState.lastPrunedAt = now;
}

export function chooseQuickplayRoom(lobbyState, now = Date.now()) {
  pruneLobbyRooms(lobbyState, now);
  const candidates = [...lobbyState.rooms.values()]
    .filter((room) => room.mode === PIXEL_SNAKE_MODE_LIVE_RANKED && room.joinable)
    .sort((left, right) => right.playersAlive - left.playersAlive || right.updatedAt - left.updatedAt);

  return candidates[0] || null;
}
