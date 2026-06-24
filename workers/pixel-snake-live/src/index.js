import { DurableObject } from "cloudflare:workers";

import {
  PIXEL_SNAKE_DISCONNECT_GRACE_MS,
  PIXEL_SNAKE_MAX_PLAYERS,
  PIXEL_SNAKE_ROOM_EMPTY_TTL_MS,
  PIXEL_SNAKE_SNAPSHOT_MS,
  PIXEL_SNAKE_TICK_MS,
  PixelSnakeArenaEngine,
  chooseQuickplayRoom,
  createLobbyState,
  pruneLobbyRooms,
  upsertLobbyRoom
} from "./core.js";
import { PIXEL_SNAKE_MODE_LIVE_RANKED, ensurePixelSnakeLiveSchema, savePixelSnakeMatchSummary } from "../../../functions/lib/pixel-snake-live-shared.js";

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8"
    }
  });
}

function badRequest(error, status = 400) {
  return jsonResponse({ ok: false, error }, status);
}

function normalizeRoomCode(value) {
  const normalized = String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
  return normalized || null;
}

function roomIdFromCode(roomCode) {
  return `room-${roomCode.toLowerCase()}`;
}

function randomRoomCode() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
}

function reviveLobbyState(rawRooms) {
  const state = createLobbyState();
  if (Array.isArray(rawRooms)) {
    for (const room of rawRooms) {
      state.rooms.set(room.roomId, room);
    }
  }
  return state;
}

export class PixelSnakeLobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.lobbyState = createLobbyState();
    this.ctx.blockConcurrencyWhile(async () => {
      const storedRooms = await this.ctx.storage.get("rooms");
      this.lobbyState = reviveLobbyState(storedRooms);
    });
  }

  async fetch(request) {
    const url = new URL(request.url);
    const now = Date.now();

    if (request.method === "POST" && url.pathname === "/join") {
      const body = await request.json().catch(() => null);
      const playerKey = String(body?.playerKey ?? "").trim();
      const displayName = String(body?.displayName ?? "").trim().slice(0, 24) || "Guest";
      const preferredMode = String(body?.mode ?? PIXEL_SNAKE_MODE_LIVE_RANKED).trim().toLowerCase();

      if (!playerKey) {
        return badRequest("Player key is required.");
      }
      if (preferredMode !== PIXEL_SNAKE_MODE_LIVE_RANKED) {
        return badRequest("Only live ranked rooms are available from the lobby.");
      }

      pruneLobbyRooms(this.lobbyState, now);
      const requestedRoomCode = normalizeRoomCode(body?.roomCode);

      const attempts = [];
      if (requestedRoomCode) {
        attempts.push({
          roomId: roomIdFromCode(requestedRoomCode),
          roomCode: requestedRoomCode
        });
      } else {
        const quickplay = chooseQuickplayRoom(this.lobbyState, now);
        if (quickplay) {
          attempts.push(quickplay);
        }
        attempts.push({
          roomId: roomIdFromCode(randomRoomCode()),
          roomCode: null
        });
      }

      for (const candidate of attempts) {
        const roomCode = candidate.roomCode || normalizeRoomCode(candidate.roomId.replace(/^room-/i, "")) || randomRoomCode();
        const roomId = candidate.roomId || roomIdFromCode(roomCode);
        const stub = this.env.PIXEL_SNAKE_ARENAS.getByName(roomId);
        const response = await stub.fetch(
          new Request("https://pixel-snake.internal/reserve", {
            method: "POST",
            headers: {
              "content-type": "application/json"
            },
            body: JSON.stringify({
              roomId,
              roomCode,
              playerKey,
              displayName,
              mode: PIXEL_SNAKE_MODE_LIVE_RANKED
            })
          })
        );

        const payload = await response.json();
        if (!response.ok) {
          continue;
        }
        if (payload.full) {
          continue;
        }

        upsertLobbyRoom(this.lobbyState, payload.roomStatus, now);
        await this.persist();
        await this.ctx.storage.setAlarm(now + PIXEL_SNAKE_ROOM_EMPTY_TTL_MS);

        return jsonResponse({
          ok: true,
          mode: PIXEL_SNAKE_MODE_LIVE_RANKED,
          roomId: payload.roomId,
          roomCode: payload.roomCode,
          sessionId: payload.sessionId,
          joinToken: payload.joinToken,
          playersAlive: payload.playersAlive,
          reconnectWindowMs: PIXEL_SNAKE_DISCONNECT_GRACE_MS,
          maxPlayers: PIXEL_SNAKE_MAX_PLAYERS
        });
      }

      return badRequest("No live room could be reserved right now.", 503);
    }

    if (request.method === "GET" && url.pathname === "/rooms") {
      pruneLobbyRooms(this.lobbyState, now);
      await this.persist();
      return jsonResponse({
        ok: true,
        rooms: [...this.lobbyState.rooms.values()]
      });
    }

    return badRequest("Unknown lobby route.", 404);
  }

  async alarm() {
    pruneLobbyRooms(this.lobbyState, Date.now());
    await this.persist();
  }

  async persist() {
    await this.ctx.storage.put("rooms", [...this.lobbyState.rooms.values()]);
  }
}

export class PixelSnakeArenaRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.engine = null;
    this.timer = null;
    this.sockets = new Map();
  }

  ensureEngine(roomId, roomCode, mode = PIXEL_SNAKE_MODE_LIVE_RANKED) {
    if (!this.engine) {
      this.engine = new PixelSnakeArenaEngine({
        roomId,
        roomCode,
        mode,
        now: Date.now(),
        seed: `${roomId}:${roomCode}`
      });
    }
    return this.engine;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const now = Date.now();

    if (request.method === "POST" && url.pathname === "/reserve") {
      const body = await request.json().catch(() => null);
      const roomId = String(body?.roomId ?? "").trim();
      const roomCode = normalizeRoomCode(body?.roomCode) || randomRoomCode();
      const playerKey = String(body?.playerKey ?? "").trim();
      const displayName = String(body?.displayName ?? "").trim().slice(0, 24) || "Guest";
      if (!roomId || !playerKey) {
        return badRequest("Room id and player key are required.");
      }

      const engine = this.ensureEngine(roomId, roomCode, body?.mode);
      const reservation = engine.reservePlayer({
        playerKey,
        displayName,
        now
      });
      this.armTickLoop();
      await this.ctx.storage.setAlarm(now + PIXEL_SNAKE_ROOM_EMPTY_TTL_MS);
      return jsonResponse({
        ok: !reservation.full,
        ...reservation,
        roomStatus: engine.getRoomStatus(now)
      });
    }

    if (request.method === "GET" && url.pathname === "/status") {
      if (!this.engine) {
        return jsonResponse({
          ok: true,
          roomStatus: {
            roomId: this.ctx.id.toString(),
            roomCode: null,
            mode: PIXEL_SNAKE_MODE_LIVE_RANKED,
            playersAlive: 0,
            joinable: true,
            updatedAt: now
          }
        });
      }
      return jsonResponse({
        ok: true,
        roomStatus: this.engine.getRoomStatus(now)
      });
    }

    if (request.method === "GET" && url.pathname === "/ws") {
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
        return badRequest("WebSocket upgrade required.", 426);
      }

      if (!this.engine) {
        return badRequest("Room has not been initialized.", 404);
      }

      const sessionId = String(url.searchParams.get("sessionId") ?? "").trim();
      const joinToken = String(url.searchParams.get("token") ?? "").trim();
      const connected = this.engine.connectPlayer(sessionId, joinToken, now);
      if (!connected.ok) {
        return badRequest("Session token was rejected.", 403);
      }

      const pair = new WebSocketPair();
      const [clientSocket, serverSocket] = Object.values(pair);
      serverSocket.accept();

      this.attachSocket(sessionId, serverSocket);
      this.sendMessage(sessionId, {
        type: "welcome",
        serverNow: now,
        sessionId,
        roomId: this.engine.state.roomId,
        roomCode: this.engine.state.roomCode,
        mode: this.engine.state.mode,
        reconnectWindowMs: PIXEL_SNAKE_DISCONNECT_GRACE_MS,
        tickMs: PIXEL_SNAKE_TICK_MS,
        snapshotMs: PIXEL_SNAKE_SNAPSHOT_MS
      });
      this.sendMessage(sessionId, this.engine.createSnapshot(sessionId, now));
      this.armTickLoop();

      return new Response(null, {
        status: 101,
        webSocket: clientSocket
      });
    }

    return badRequest("Unknown arena route.", 404);
  }

  attachSocket(sessionId, socket) {
    this.sockets.set(sessionId, socket);

    socket.addEventListener("message", (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload?.type === "input") {
          this.engine?.receiveInput(sessionId, payload, Date.now());
        } else if (payload?.type === "ping") {
          this.sendMessage(sessionId, {
            type: "pong",
            serverNow: Date.now(),
            clientTime: payload.clientTime ?? null
          });
        } else if (payload?.type === "leave") {
          this.engine?.markDisconnected(sessionId, Date.now() - PIXEL_SNAKE_DISCONNECT_GRACE_MS);
        }
      } catch {
        this.sendMessage(sessionId, {
          type: "error",
          message: "Malformed payload."
        });
      }
    });

    socket.addEventListener("close", () => {
      this.sockets.delete(sessionId);
      this.engine?.markDisconnected(sessionId, Date.now());
    });

    socket.addEventListener("error", () => {
      this.sockets.delete(sessionId);
      this.engine?.markDisconnected(sessionId, Date.now());
    });
  }

  sendMessage(sessionId, payload) {
    const socket = this.sockets.get(sessionId);
    if (!socket) {
      return;
    }
    try {
      socket.send(JSON.stringify(payload));
    } catch {
      this.sockets.delete(sessionId);
    }
  }

  armTickLoop() {
    if (this.timer) {
      return;
    }

    const runTick = async () => {
      this.timer = null;
      if (!this.engine) {
        return;
      }

      const now = Date.now();
      this.engine.tick(now);

      for (const event of this.engine.consumeEvents()) {
        for (const sessionId of this.sockets.keys()) {
          this.sendMessage(sessionId, {
            type: "event",
            event
          });
        }
      }

      for (const summary of this.engine.consumeCompletedSummaries()) {
        await ensurePixelSnakeLiveSchema(this.env.PRISMTEK_DB);
        await savePixelSnakeMatchSummary(this.env.PRISMTEK_DB, summary);
        this.sendMessage(summary.sessionId, {
          type: "match-over",
          proofRef: summary.id,
          score: summary.score,
          stats: summary.summary.stats,
          endedAt: summary.endedAt
        });
        const socket = this.sockets.get(summary.sessionId);
        if (socket) {
          try {
            socket.close(1000, "match-over");
          } catch {
            // Ignore close failures.
          }
          this.sockets.delete(summary.sessionId);
        }
      }

      if (this.engine.needsSnapshot) {
        for (const sessionId of this.sockets.keys()) {
          this.sendMessage(sessionId, this.engine.createSnapshot(sessionId, now));
        }
      }

      if (!this.engine.shouldShutdown(now)) {
        this.timer = setTimeout(() => {
          void runTick();
        }, PIXEL_SNAKE_TICK_MS);
        await this.ctx.storage.setAlarm(now + PIXEL_SNAKE_ROOM_EMPTY_TTL_MS);
      }
    };

    this.timer = setTimeout(() => {
      void runTick();
    }, PIXEL_SNAKE_TICK_MS);
  }

  async alarm() {
    const now = Date.now();
    if (!this.engine || this.engine.shouldShutdown(now)) {
      for (const socket of this.sockets.values()) {
        try {
          socket.close(1001, "room-idle");
        } catch {
          // Ignore close failures.
        }
      }
      this.sockets.clear();
      this.engine = null;
    }
  }
}

export default {
  async fetch() {
    return jsonResponse({
      ok: true,
      worker: "prismtek-pixel-snake-live"
    });
  }
};
