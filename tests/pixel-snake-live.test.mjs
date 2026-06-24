import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";

import { computeCanonicalScore, validateArcadeSubmission } from "../functions/lib/arcade-shared.js";
import { handlePrismtekApi } from "../functions/lib/prismtek-api.js";
import { ensurePixelSnakeLiveSchema, savePixelSnakeMatchSummary } from "../functions/lib/pixel-snake-live-shared.js";
import {
  PIXEL_SNAKE_DISCONNECT_GRACE_MS,
  PIXEL_SNAKE_ROOM_EMPTY_TTL_MS,
  PixelSnakeArenaEngine,
  computePixelSnakeRankedScore
} from "../workers/pixel-snake-live/src/core.js";

function createSqliteD1() {
  const sqlite = new DatabaseSync(":memory:");

  return {
    prepare(sql) {
      const statement = sqlite.prepare(sql);

      return {
        bind(...args) {
          return {
            run() {
              statement.run(...args);
              return { success: true };
            },
            all() {
              return { results: statement.all(...args) };
            },
            first() {
              return statement.get(...args) ?? null;
            }
          };
        },
        run() {
          statement.run();
          return { success: true };
        },
        all() {
          return { results: statement.all() };
        },
        first() {
          return statement.get() ?? null;
        }
      };
    },
    exec(sql) {
      sqlite.exec(sql);
    },
    close() {
      sqlite.close();
    }
  };
}

function createCountingSqliteD1() {
  const sqliteDb = createSqliteD1();
  const counts = new Map();

  return {
    ...sqliteDb,
    prepare(sql) {
      const normalized = String(sql).trim().replace(/\s+/g, " ");
      counts.set(normalized, (counts.get(normalized) || 0) + 1);
      return sqliteDb.prepare(sql);
    },
    countSql(fragment) {
      let total = 0;
      for (const [sql, count] of counts.entries()) {
        if (sql.includes(fragment)) {
          total += count;
        }
      }
      return total;
    }
  };
}

function createRankedSnakeStats() {
  return {
    mode: "live-ranked",
    proofType: "pixel-snake-match-summary",
    durationMs: 48_000,
    pellets: 42,
    kills: 3,
    boostBursts: 19,
    boostFrames: 9_600,
    topLength: 63,
    deathDropsClaimed: 17,
    placement: 2,
    playerCount: 7
  };
}

test("pixel snake ranked score contract stays aligned with the authoritative room formula", () => {
  const stats = createRankedSnakeStats();
  assert.equal(computeCanonicalScore("pixel-snake", stats), computePixelSnakeRankedScore(stats));

  const validation = validateArcadeSubmission({
    gameId: "pixel-snake",
    runId: "pixelrankscore1",
    score: computeCanonicalScore("pixel-snake", stats),
    stats,
    mode: "live-ranked",
    endedAt: "2026-03-28T15:35:00.000Z",
    clientVersion: "arcade-react-v1"
  });
  assert.equal(validation.accepted, true);
});

test("pixel snake live-ranked submissions require proof, dedupe run ids, and reject reused proofs", async () => {
  const sqliteDb = createSqliteD1();
  const stats = createRankedSnakeStats();
  const score = computeCanonicalScore("pixel-snake", stats);

  try {
    await ensurePixelSnakeLiveSchema(sqliteDb);
    await savePixelSnakeMatchSummary(sqliteDb, {
      id: "pixel-snake-proof-001",
      matchId: "match-001",
      roomId: "room-alpha",
      playerKey: "player-live",
      displayName: "Live Cody",
      mode: "live-ranked",
      score,
      placement: stats.placement,
      playerCount: stats.playerCount,
      startedAt: "2026-03-28T15:30:00.000Z",
      endedAt: "2026-03-28T15:35:00.000Z",
      claimedRunId: null,
      createdAt: "2026-03-28T15:35:00.000Z",
      summary: {
        score,
        stats
      }
    });

    const payload = {
      gameId: "pixel-snake",
      runId: "pixel-live-run-001",
      playerId: "player-live",
      displayName: "Live Cody",
      proofRef: "pixel-snake-proof-001",
      score,
      stats,
      mode: "live-ranked",
      clientVersion: "arcade-react-v1",
      endedAt: "2026-03-28T15:35:00.000Z"
    };

    const acceptedResponse = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/arcade-submissions", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify(payload)
      }),
      { PRISMTEK_DB: sqliteDb }
    );
    assert.equal(acceptedResponse.status, 201);
    const acceptedBody = await acceptedResponse.json();
    assert.equal(acceptedBody.status, "accepted");
    assert.equal(acceptedBody.submission.proofRef, "pixel-snake-proof-001");

    const duplicateResponse = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/arcade-submissions", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify(payload)
      }),
      { PRISMTEK_DB: sqliteDb }
    );
    assert.equal(duplicateResponse.status, 200);
    const duplicateBody = await duplicateResponse.json();
    assert.equal(duplicateBody.status, "duplicate");

    const reusedProofResponse = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/arcade-submissions", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          ...payload,
          runId: "pixel-live-run-002"
        })
      }),
      { PRISMTEK_DB: sqliteDb }
    );
    assert.equal(reusedProofResponse.status, 200);
    const reusedProofBody = await reusedProofResponse.json();
    assert.equal(reusedProofBody.status, "rejected");
    assert.match(reusedProofBody.validation.reasons[0], /already been claimed/i);
  } finally {
    sqliteDb.close();
  }
});

test("pixel snake summary schema bootstraps only once per binding", async () => {
  const sqliteDb = createCountingSqliteD1();

  try {
    await Promise.all([
      ensurePixelSnakeLiveSchema(sqliteDb),
      ensurePixelSnakeLiveSchema(sqliteDb),
      ensurePixelSnakeLiveSchema(sqliteDb)
    ]);
    assert.equal(sqliteDb.countSql("CREATE TABLE IF NOT EXISTS pixel_snake_match_summaries"), 1);

    await ensurePixelSnakeLiveSchema(sqliteDb);
    assert.equal(sqliteDb.countSql("CREATE TABLE IF NOT EXISTS pixel_snake_match_summaries"), 1);
  } finally {
    sqliteDb.close();
  }
});

test("pixel snake live-ranked submissions reject spoofed stats and malformed websocket upgrades", async () => {
  const sqliteDb = createSqliteD1();
  const stats = createRankedSnakeStats();
  const score = computeCanonicalScore("pixel-snake", stats);

  try {
    await ensurePixelSnakeLiveSchema(sqliteDb);
    await savePixelSnakeMatchSummary(sqliteDb, {
      id: "pixel-snake-proof-002",
      matchId: "match-002",
      roomId: "room-beta",
      playerKey: "player-live",
      displayName: "Live Cody",
      mode: "live-ranked",
      score,
      placement: stats.placement,
      playerCount: stats.playerCount,
      startedAt: "2026-03-28T15:30:00.000Z",
      endedAt: "2026-03-28T15:35:00.000Z",
      claimedRunId: null,
      createdAt: "2026-03-28T15:35:00.000Z",
      summary: {
        score,
        stats
      }
    });

    const spoofedResponse = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/arcade-submissions", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          gameId: "pixel-snake",
          runId: "pixel-live-run-003",
          playerId: "player-live",
          displayName: "Live Cody",
          proofRef: "pixel-snake-proof-002",
          score,
          stats: {
            ...stats,
            kills: stats.kills + 3
          },
          mode: "live-ranked",
          clientVersion: "arcade-react-v1",
          endedAt: "2026-03-28T15:35:00.000Z"
        })
      }),
      { PRISMTEK_DB: sqliteDb }
    );
    assert.equal(spoofedResponse.status, 200);
    const spoofedBody = await spoofedResponse.json();
    assert.equal(spoofedBody.status, "rejected");
    assert.match(spoofedBody.validation.reasons[0], /authoritative live room summary/i);

    const socketResponse = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/arcade-live/pixel-snake/socket?roomId=room-a&sessionId=session-a&token=join-a"),
      {}
    );
    assert.equal(socketResponse.status, 426);
  } finally {
    sqliteDb.close();
  }
});

test("pixel snake room caps trail history, allows reconnect within grace, and cleans up when empty", () => {
  const start = Date.now();
  const engine = new PixelSnakeArenaEngine({
    roomId: "room-gamma",
    roomCode: "GAMMA1",
    now: start
  });

  const reservation = engine.reservePlayer({
    playerKey: "player-a",
    displayName: "Player A",
    now: start
  });
  const connected = engine.connectPlayer(reservation.sessionId, reservation.joinToken, start);
  assert.equal(connected.ok, true);
  const playerSession = engine.state.players.get(reservation.sessionId);
  playerSession.x = 1200;
  playerSession.y = 1200;
  playerSession.body = [{ x: 1200, y: 1200 }];

  for (let index = 0; index < 120; index += 1) {
    engine.receiveInput(reservation.sessionId, { angle: Math.PI / 3, boost: index % 2 === 0 }, start + index * 50);
    engine.tick(start + index * 50);
  }

  const player = engine.state.players.get(reservation.sessionId);
  assert.ok(player);
  assert.ok(player.body.length <= Math.max(24, Math.round(player.mass) * 5));

  engine.markDisconnected(reservation.sessionId, start + 21_000);
  const reconnected = engine.connectPlayer(reservation.sessionId, reservation.joinToken, start + 21_000 + 500);
  assert.equal(reconnected.ok, true);

  engine.markDisconnected(reservation.sessionId, start + 30_000);
  engine.tick(start + 30_000 + PIXEL_SNAKE_DISCONNECT_GRACE_MS - 100);
  assert.equal(engine.state.players.has(reservation.sessionId), true);
  engine.tick(start + 30_000 + PIXEL_SNAKE_DISCONNECT_GRACE_MS + 10);
  engine.tick(start + 30_000 + PIXEL_SNAKE_DISCONNECT_GRACE_MS + 400);
  assert.equal(engine.state.players.has(reservation.sessionId), false);
  assert.equal(engine.shouldShutdown(start + 30_000 + PIXEL_SNAKE_DISCONNECT_GRACE_MS + PIXEL_SNAKE_ROOM_EMPTY_TTL_MS + 400), true);
});
