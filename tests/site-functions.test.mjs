import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequestPost } from "../functions/api/chat.js";
import { onRequestGet } from "../functions/api/runtime-status.js";
import { onRequestGet as onAgentMailStatusGet } from "../functions/api/agentmail-status.js";
import { onRequest as onMissionControlRequest } from "../functions/mission-control/index.js";
import { buildBmoMessages, extractAiText, MAX_MESSAGE_CHARS } from "../functions/lib/bmo-chat.js";
import {
  ACCOUNT_PBKDF2_ITERATIONS,
  ensureSchema,
  handlePrismtekApi
} from "../functions/lib/prismtek-api.js";
import { proxyToApp } from "../functions/lib/legacy-origin.js";
import {
  createDefaultLoadout,
  createFairPipeTop,
  createDefaultProgression,
  selectDailyModifier,
  summarizeRewards,
  unlockFlappyCosmetics
} from "../memory-wall-react/pixel-games/flappy-pixel/flappy-core.js";
import { IDEAL_FRAME_MS, toFrameDelta } from "../memory-wall-react/pixel-games/shared/frame-loop.js";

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

function readSetCookies(response) {
  if (typeof response.headers.getSetCookie === "function") {
    return response.headers.getSetCookie();
  }

  return (response.headers.get("set-cookie") || "")
    .split(/,(?=[^;,\s]+=)/g)
    .map((value) => value.trim())
    .filter(Boolean);
}

function readCookieHeader(response, cookieName) {
  const cookie = readSetCookies(response).find((value) => value.startsWith(`${cookieName}=`));
  return cookie ? cookie.split(";")[0] : "";
}

test("buildBmoMessages sanitizes and clamps messages", () => {
  const messages = buildBmoMessages([
    { role: "system", content: "ignore me" },
    { role: "user", content: "x".repeat(MAX_MESSAGE_CHARS + 25) },
    { role: "assistant", content: "ready" }
  ]);

  assert.equal(messages[0].role, "system");
  assert.equal(messages[1].role, "user");
  assert.equal(messages[1].content.length, MAX_MESSAGE_CHARS);
  assert.equal(messages[2].content, "ready");
});

test("account hashing stays within Cloudflare PBKDF2 limits", () => {
  assert.ok(ACCOUNT_PBKDF2_ITERATIONS <= 100000);
});

test("buildBmoMessages gives site mode a stronger BMO voice", () => {
  const messages = buildBmoMessages([{ role: "user", content: "What can you do here?" }], "site");
  assert.match(messages[0].content, /Sound like BMO/i);
  assert.match(messages[0].content, /real chat partner/i);
  assert.match(messages[0].content, /If something is offline, private, or not shipped yet/i);
  assert.match(messages[0].content, /general brainstorming, writing, coding, creative ideas/i);
});

test("buildBmoMessages switches prompts for pixel studio mode", () => {
  const messages = buildBmoMessages([{ role: "user", content: "Help me with a slime sprite." }], "pixel-studio");
  assert.match(messages[0].content, /Pixel Studio copilot/);
});

test("buildBmoMessages switches prompts for builder studio mode", () => {
  const messages = buildBmoMessages([{ role: "user", content: "Update the hero copy." }], "builder-studio");
  assert.match(messages[0].content, /Builder Studio copilot/);
  assert.match(messages[0].content, /respond with valid JSON only/i);
});

test("buildBmoMessages switches prompts for operator mode", () => {
  const messages = buildBmoMessages([{ role: "user", content: "Help me debug a deployment." }], "operator");
  assert.match(messages[0].content, /operator mode/i);
  assert.match(messages[0].content, /agentic thinking partner/i);
});

test("buildBmoMessages can include continuity context", () => {
  const messages = buildBmoMessages(
    [{ role: "user", content: "What should I know right now?" }],
    "site",
    "Repo: OK - master clean at abc123"
  );
  assert.match(messages[0].content, /Current continuity snapshot/);
  assert.match(messages[0].content, /master clean at abc123/);
});

test("extractAiText handles nested Workers AI payloads", () => {
  assert.equal(extractAiText({ response: "Hello there" }), "Hello there");
  assert.equal(extractAiText({ result: { response: "Nested reply" } }), "Nested reply");
  assert.equal(
    extractAiText({
      choices: [{ message: { content: "OpenAI-style reply" } }]
    }),
    "OpenAI-style reply"
  );
  assert.equal(
    extractAiText({
      content: [
        { type: "text", text: "Part one" },
        { type: "text", text: "Part two" }
      ]
    }),
    "Part one\nPart two"
  );
});

test("proxyToApp redirects HTML traffic to the fallback path when legacy origin fails", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("upstream offline");
  };

  try {
    const response = await proxyToApp(
      new Request("https://prismtek.dev/mission-control/", {
        headers: { accept: "text/html" }
      }),
      {
        env: { APP_ORIGIN: "https://app.prismtek.dev" },
        fallbackPath: "/prism-agent/",
        fallbackQuery: { legacy: "offline" }
      }
    );

    assert.equal(response.status, 302);
    assert.match(response.headers.get("location") || "", /\/prism-agent\/\?legacy=offline$/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("wp-json session endpoint returns site-owned guest session metadata", async () => {
  const response = await handlePrismtekApi(new Request("https://prismtek.dev/wp-json/prismtek/v1/session"), {});

  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.ok, true);
  assert.equal(payload.loggedIn, false);
  assert.equal(payload.capabilities.memoryWallUpload, true);
  assert.equal(payload.capabilities.siteBuilder, false);
  assert.match(payload.playerKey, /^player-/);
  assert.equal(payload.profile.displayName, "Guest");
});

test("wp-json scores endpoint accepts and returns game scores", async () => {
  const createResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/scores", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        game: "flappy-pixel",
        score: 12,
        name: "BMO"
      })
    }),
    {}
  );

  assert.equal(createResponse.status, 201);

  const listResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/scores?game=flappy-pixel"),
    {}
  );
  const listPayload = await listResponse.json();
  assert.equal(listResponse.status, 200);
  assert.equal(listPayload.entries[0].playerName, "BMO");
  assert.equal(listPayload.entries[0].score, 12);
});

test("wp-json arcade bootstrap exposes the live native arcade floor", async () => {
  const sqliteDb = createSqliteD1();

  try {
    const response = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/arcade-bootstrap"),
      { PRISMTEK_DB: sqliteDb }
    );

    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.match(payload.playerId, /^player-/);
    assert.equal(typeof payload.displayName, "string");
    assert.equal(typeof payload.featuredChallenge.gameId, "string");
    assert.equal(payload.gameSummaries["flappy-pixel"].totalRuns, 0);
    assert.equal(payload.gameSummaries["pixel-snake"].recentRuns, 0);
    assert.equal(Array.isArray(payload.topGlobal), true);
    assert.equal(Array.isArray(payload.recentActivity), true);
  } finally {
    sqliteDb.close();
  }
});

test("wp-json arcade submissions accept verified runs, dedupe run ids, and reject impossible scores", async () => {
  const sqliteDb = createSqliteD1();
  const acceptedPayload = {
    gameId: "flappy-pixel",
    runId: "arcadeflap001",
    playerId: "player-arcade",
    displayName: "Arcade Cody",
    score: 600,
    stats: {
      durationMs: 5000,
      flaps: 12,
      gates: 5,
      bonusStars: 1,
      nearMisses: 0,
      chainPeak: 3,
      collisions: 0,
      seed: "daily-seed"
    },
    clientVersion: "arcade-react-v1",
    endedAt: "2026-03-28T12:00:00.000Z",
    mode: "daily"
  };

  try {
    const createResponse = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/arcade-submissions", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify(acceptedPayload)
      }),
      { PRISMTEK_DB: sqliteDb }
    );

    assert.equal(createResponse.status, 201);
    const createBody = await createResponse.json();
    assert.equal(createBody.status, "accepted");
    assert.equal(createBody.duplicate, false);
    assert.equal(createBody.submission.gameId, "flappy-pixel");
    assert.equal(createBody.submission.score, 600);
    assert.equal(createBody.ranks["all-time"], 1);
    assert.equal(createBody.personalBest, 600);

    const duplicateResponse = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/arcade-submissions", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify(acceptedPayload)
      }),
      { PRISMTEK_DB: sqliteDb }
    );

    assert.equal(duplicateResponse.status, 200);
    const duplicateBody = await duplicateResponse.json();
    assert.equal(duplicateBody.status, "duplicate");
    assert.equal(duplicateBody.duplicate, true);
    assert.equal(duplicateBody.submission.runId, "arcadeflap001");

    const gameResponse = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/arcade-games/flappy-pixel?playerId=player-arcade"),
      { PRISMTEK_DB: sqliteDb }
    );
    assert.equal(gameResponse.status, 200);
    const gameBody = await gameResponse.json();
    assert.equal(gameBody.personalBest, 600);
    assert.equal(gameBody.leaderboard["all-time"][0].displayName, "Arcade Cody");
    assert.equal(gameBody.recentActivity[0].score, 600);

    const rejectedResponse = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/arcade-submissions", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          gameId: "pixel-snake",
          runId: "snakereject001",
          playerId: "player-arcade",
          displayName: "Arcade Cody",
          score: 99999,
          stats: {
            durationMs: 8000,
            pellets: 20,
            kills: 1,
            boostBursts: 5,
            topLength: 18,
            deathDropsClaimed: 1,
            botsSurvived: 1
          },
          clientVersion: "arcade-react-v1",
          endedAt: "2026-03-28T12:05:00.000Z",
          mode: "arena"
        })
      }),
      { PRISMTEK_DB: sqliteDb }
    );

    assert.equal(rejectedResponse.status, 200);
    const rejectedBody = await rejectedResponse.json();
    assert.equal(rejectedBody.status, "rejected");
    assert.match(rejectedBody.validation.reasons[0], /canonical score/i);
  } finally {
    sqliteDb.close();
  }
});

test("wp-json profile endpoint persists display name and loadouts", async () => {
  const updateResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/profile", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: "prismtek_player_key=player-test"
      },
      body: JSON.stringify({
        displayName: "Pilot Cody",
        loadouts: {
          "flappy-primary": JSON.stringify(createDefaultLoadout())
        }
      })
    }),
    {}
  );

  assert.equal(updateResponse.status, 200);

  const getResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/profile", {
      headers: {
        cookie: "prismtek_player_key=player-test"
      }
    }),
    {}
  );

  const payload = await getResponse.json();
  assert.equal(payload.profile.displayName, "Pilot Cody");
  assert.equal(typeof payload.profile.loadouts["flappy-primary"], "string");
});

test("wp-json catalog and leaderboards expose shared game-platform metadata", async () => {
  const catalogResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/catalog"),
    {}
  );
  const catalogPayload = await catalogResponse.json();
  assert.equal(catalogResponse.status, 200);
  assert.equal(Array.isArray(catalogPayload.games), true);
  assert.equal(catalogPayload.games.some((game) => game.slug === "flappy-pixel"), true);
  assert.equal(catalogPayload.schoolSafe.every((game) => game.schoolSafe), true);

  const leaderboardResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/leaderboards?game=flappy-pixel&window=all-time"),
    {}
  );
  const leaderboardPayload = await leaderboardResponse.json();
  assert.equal(leaderboardResponse.status, 200);
  assert.equal(Array.isArray(leaderboardPayload.entries), true);
});

test("wp-json leaderboards aggregate multi-mode runs when no mode is requested", async () => {
  const sqliteDb = createSqliteD1();

  const submissions = [
    {
      game: "flappy-pixel",
      mode: "classic",
      score: 24,
      name: "Classic Cody",
      playerKey: "player-classic",
      taps: 30,
      gatesCleared: 24,
      durationMs: 18000
    },
    {
      game: "flappy-pixel",
      mode: "turbo",
      score: 31,
      name: "Turbo Taylor",
      playerKey: "player-turbo",
      taps: 42,
      gatesCleared: 31,
      durationMs: 22000
    }
  ];

  for (const payload of submissions) {
    const createRunResponse = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/scores", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify(payload)
      }),
      { PRISMTEK_DB: sqliteDb }
    );
    assert.equal(createRunResponse.status, 201);
  }

  const leaderboardResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/leaderboards?game=flappy-pixel&window=all-time"),
    { PRISMTEK_DB: sqliteDb }
  );
  const leaderboardPayload = await leaderboardResponse.json();

  assert.equal(leaderboardResponse.status, 200);
  assert.equal(leaderboardPayload.mode, "all-modes");
  assert.equal(leaderboardPayload.entries.length, 2);
  assert.equal(leaderboardPayload.entries[0].mode, "turbo");
  assert.equal(leaderboardPayload.entries[1].mode, "classic");
  assert.equal(leaderboardPayload.leaderboardsByMode.classic.length, 1);
  assert.equal(leaderboardPayload.leaderboardsByMode.turbo.length, 1);
  sqliteDb.close();
});

test("wp-json challenges can be created and claimed after a qualifying run", async () => {
  const createRunResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/scores", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        game: "flappy-pixel",
        mode: "classic",
        score: 32,
        name: "BMO",
        playerKey: "player-duelist",
        taps: 40,
        gatesCleared: 32,
        durationMs: 15000
      })
    }),
    {}
  );
  assert.equal(createRunResponse.status, 201);

  const challengeResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/challenges", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        game: "flappy-pixel",
        mode: "classic",
        scoreToBeat: 20,
        playerKey: "player-duelist"
      })
    }),
    {}
  );
  assert.equal(challengeResponse.status, 201);
  const challengePayload = await challengeResponse.json();

  const claimResponse = await handlePrismtekApi(
    new Request(`https://prismtek.dev/wp-json/prismtek/v1/challenges/${challengePayload.challenge.id}/claim`, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        playerKey: "player-duelist"
      })
    }),
    {}
  );
  assert.equal(claimResponse.status, 200);
  const claimPayload = await claimResponse.json();
  assert.equal(claimPayload.challenge.state, "won");
});

test("wp-json continuity endpoint requires admin auth for reads", async () => {
  const sqliteDb = createSqliteD1();
  const createResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/continuity", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer continuity-test-token"
      },
      body: JSON.stringify({
        surface: "repo",
        label: "Repository",
        status: "ok",
        summary: "master is synced and clean",
        details: "Latest production branch is ready for sync.",
        branch: "master",
        commit: "abc1234",
        sourceUrl: "https://github.com/codysumpter-cloud/bmo-stack",
        payload: {
          ahead: 0,
          behind: 0
        }
      })
    }),
    {
      PRISMTEK_DB: sqliteDb,
      CONTINUITY_WRITE_TOKEN: "continuity-test-token"
    }
  );

  assert.equal(createResponse.status, 201);

  const publicListResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/continuity"),
    {
      PRISMTEK_DB: sqliteDb
    }
  );
  assert.equal(publicListResponse.status, 403);

  const registerResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/account/register", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        email: "prismtek@agentmail.to",
        password: "super-secret-password",
        displayName: "Cody"
      })
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret"
    }
  );
  assert.equal(registerResponse.status, 201);
  const registerPayload = await registerResponse.json();
  assert.equal(registerPayload.account.isAdmin, false);
  assert.equal(registerPayload.capabilities.missionControl, false);

  const sessionCookie = readCookieHeader(registerResponse, "prismtek_account_session");
  assert.match(sessionCookie, /^prismtek_account_session=/);

  const memberListResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/continuity", {
      headers: {
        cookie: sessionCookie
      }
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret"
    }
  );
  assert.equal(memberListResponse.status, 403);

  const elevateResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/account/elevate", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: sessionCookie
      },
      body: JSON.stringify({
        adminBootstrapToken: "bootstrap-secret"
      })
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret"
    }
  );
  assert.equal(elevateResponse.status, 200);
  const elevatePayload = await elevateResponse.json();
  assert.equal(elevatePayload.account.isAdmin, true);
  assert.equal(elevatePayload.capabilities.missionControl, true);

  const listResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/continuity", {
      headers: {
        cookie: sessionCookie
      }
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret"
    }
  );
  assert.equal(listResponse.status, 200);
  const listPayload = await listResponse.json();
  const repoSnapshot = listPayload.snapshots.find((entry) => entry.surface === "repo");
  assert.equal(repoSnapshot.summary, "master is synced and clean");
  assert.equal(repoSnapshot.branch, "master");
  sqliteDb.close();
});

test("wp-json site-builder endpoint exposes published drafts publicly but protects writes", async () => {
  const sqliteDb = createSqliteD1();

  const deniedResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/site-builder", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        draft: {
          hero: {
            title: "Builder-led title"
          },
          contact: {
            ownerEmail: "prismtek@agentmail.to"
          }
        }
      })
    }),
    {
      PRISMTEK_DB: sqliteDb
    }
  );

  assert.equal(deniedResponse.status, 403);

  const createResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/site-builder", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer operator-secret"
      },
      body: JSON.stringify({
        draft: {
          hero: {
            title: "Builder-led title"
          },
          contact: {
            ownerEmail: "prismtek@agentmail.to"
          }
        }
      })
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_OPERATOR_TOKEN: "operator-secret"
    }
  );

  assert.equal(createResponse.status, 200);
  const createPayload = await createResponse.json();
  assert.equal(createPayload.draft.hero.title, "Builder-led title");

  const getResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/site-builder", {
      headers: {
      }
    }),
    {
      PRISMTEK_DB: sqliteDb
    }
  );

  assert.equal(getResponse.status, 200);
  const getPayload = await getResponse.json();
  assert.equal(getPayload.playerKey, "public-site");
  assert.equal(getPayload.draft.hero.title, "Builder-led title");
  assert.equal(getPayload.draft.contact.ownerEmail, "prismtek@agentmail.to");
  sqliteDb.close();
});

test("runtime and mail JSON responses include default security headers", async () => {
  const runtimeResponse = await onRequestGet({
    env: {
      AI: {
        run() {}
      },
      BMO_MODEL: "@cf/meta/test-model",
      APP_ORIGIN: "https://app.prismtek.dev"
    }
  });

  const mailResponse = await onAgentMailStatusGet({
    env: {}
  });

  for (const response of [runtimeResponse, mailResponse]) {
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "SAMEORIGIN");
    assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  }
});

test("wp-json contact endpoint stores messages and protects operator reads", async () => {
  const sqliteDb = createSqliteD1();

  const createResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/contact", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        name: "Cody",
        email: "prismtek@example.com",
        subject: "Need help",
        message: "Please email me back.",
        source: "test-contact"
      })
    }),
    {
      PRISMTEK_DB: sqliteDb
    }
  );

  assert.equal(createResponse.status, 201);
  const createPayload = await createResponse.json();
  assert.equal(createPayload.message.delivery.delivered, false);
  assert.equal(createPayload.message.delivery.status, "agentmail-not-configured");

  const deniedResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/contact"),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_OPERATOR_TOKEN: "operator-secret"
    }
  );
  assert.equal(deniedResponse.status, 403);

  const listResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/contact?limit=5", {
      headers: {
        authorization: "Bearer operator-secret"
      }
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_OPERATOR_TOKEN: "operator-secret"
    }
  );

  assert.equal(listResponse.status, 200);
  const listPayload = await listResponse.json();
  assert.equal(listPayload.messages.length, 1);
  assert.equal(listPayload.messages[0].senderEmail, "prismtek@example.com");
  sqliteDb.close();
});

test("continuity schema creates cleanly on SQLite-backed D1 storage", async () => {
  const sqliteDb = createSqliteD1();
  await ensureSchema(sqliteDb);
  const tables = sqliteDb
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'continuity_snapshots'")
    .all();
  assert.equal(tables.results.length, 1);
  sqliteDb.close();
});

test("ensureSchema bootstraps D1 tables only once per binding", async () => {
  const sqliteDb = createCountingSqliteD1();

  try {
    await Promise.all([ensureSchema(sqliteDb), ensureSchema(sqliteDb), ensureSchema(sqliteDb)]);
    assert.equal(sqliteDb.countSql("CREATE TABLE IF NOT EXISTS pixel_wall_posts"), 1);
    assert.equal(sqliteDb.countSql("CREATE TABLE IF NOT EXISTS pixel_snake_match_summaries"), 1);

    await ensureSchema(sqliteDb);
    assert.equal(sqliteDb.countSql("CREATE TABLE IF NOT EXISTS pixel_wall_posts"), 1);
    assert.equal(sqliteDb.countSql("CREATE TABLE IF NOT EXISTS pixel_snake_match_summaries"), 1);
  } finally {
    sqliteDb.close();
  }
});

test("wp-json pixel wall endpoint stores PNG data-url uploads", async () => {
  const pngDataUrl =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO6kOtUAAAAASUVORK5CYII=";

  const createResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/pixel-wall", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: "Tiny pixel",
        note: "test upload",
        author: "BMO",
        imageDataUrl: pngDataUrl
      })
    }),
    {}
  );

  assert.equal(createResponse.status, 201);

  const listResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/pixel-wall"),
    {}
  );
  const listPayload = await listResponse.json();
  assert.equal(listResponse.status, 200);
  assert.equal(listPayload.posts[0].author, "BMO");
  assert.equal(listPayload.posts[0].imageDataUrl, pngDataUrl);
});

test("wp-json pixel wall endpoint lets the posting account delete its own upload", async () => {
  const sqliteDb = createSqliteD1();
  const pngDataUrl =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO6kOtUAAAAASUVORK5CYII=";

  const createResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/pixel-wall", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: "prismtek_player_key=player-wall"
      },
      body: JSON.stringify({
        title: "Owned upload",
        note: "owner cleanup",
        author: "BMO",
        imageDataUrl: pngDataUrl
      })
    }),
    { PRISMTEK_DB: sqliteDb }
  );

  assert.equal(createResponse.status, 201);
  const createPayload = await createResponse.json();
  assert.equal(createPayload.post.canDelete, true);

  const deleteResponse = await handlePrismtekApi(
    new Request(`https://prismtek.dev/wp-json/prismtek/v1/pixel-wall/${createPayload.post.id}`, {
      method: "DELETE",
      headers: {
        cookie: "prismtek_player_key=player-wall"
      }
    }),
    { PRISMTEK_DB: sqliteDb }
  );

  assert.equal(deleteResponse.status, 200);
  const listResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/pixel-wall", {
      headers: {
        cookie: "prismtek_player_key=player-wall"
      }
    }),
    { PRISMTEK_DB: sqliteDb }
  );
  const listPayload = await listResponse.json();
  assert.equal(listPayload.posts.some((entry) => entry.id === createPayload.post.id), false);
  sqliteDb.close();
});

test("wp-json pixel wall endpoint lets an admin delete another user's upload", async () => {
  const sqliteDb = createSqliteD1();
  const pngDataUrl =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO6kOtUAAAAASUVORK5CYII=";

  const registerResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/account/register", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        email: "admin@prismtek.dev",
        password: "super-secret-password",
        displayName: "Admin",
        adminBootstrapToken: "bootstrap-secret"
      })
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret",
      PRISMTEK_ADMIN_EMAILS: "admin@prismtek.dev"
    }
  );

  assert.equal(registerResponse.status, 201);
  const sessionCookie = readCookieHeader(registerResponse, "prismtek_account_session");

  const createResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/pixel-wall", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: "prismtek_player_key=player-wall-guest"
      },
      body: JSON.stringify({
        title: "Guest upload",
        note: "admin cleanup",
        author: "Guest",
        imageDataUrl: pngDataUrl
      })
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret",
      PRISMTEK_ADMIN_EMAILS: "admin@prismtek.dev"
    }
  );
  assert.equal(createResponse.status, 201);
  const createPayload = await createResponse.json();

  const registerPayload = await registerResponse.json();
  assert.equal(registerPayload.account.isAdmin, true);

  const deleteResponse = await handlePrismtekApi(
    new Request(`https://prismtek.dev/wp-json/prismtek/v1/pixel-wall/${createPayload.post.id}`, {
      method: "DELETE",
      headers: {
        cookie: sessionCookie
      }
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret",
      PRISMTEK_ADMIN_EMAILS: "admin@prismtek.dev"
    }
  );

  assert.equal(deleteResponse.status, 200);

  const listResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/pixel-wall"),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret",
      PRISMTEK_ADMIN_EMAILS: "admin@prismtek.dev"
    }
  );
  const listPayload = await listResponse.json();
  assert.equal(listPayload.posts.some((entry) => entry.id === createPayload.post.id), false);
  sqliteDb.close();
});

test("wp-json chatroom endpoint stores and returns room messages", async () => {
  const createResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/chatroom", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        room: "lobby",
        author: "BMO",
        message: "Welcome to Prismtek."
      })
    }),
    {}
  );

  assert.equal(createResponse.status, 201);

  const listResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/chatroom?room=lobby"),
    {}
  );
  const listPayload = await listResponse.json();
  assert.equal(listResponse.status, 200);
  assert.equal(listPayload.messages.at(-1).message, "Welcome to Prismtek.");
});

test("wp-json chatroom endpoint lets the posting account delete its own message", async () => {
  const sqliteDb = createSqliteD1();
  const createResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/chatroom", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: "prismtek_player_key=player-chat"
      },
      body: JSON.stringify({
        room: "lobby",
        author: "BMO",
        message: "Temporary message."
      })
    }),
    { PRISMTEK_DB: sqliteDb }
  );

  assert.equal(createResponse.status, 201);
  const createPayload = await createResponse.json();
  assert.equal(createPayload.message.canDelete, true);

  const deleteResponse = await handlePrismtekApi(
    new Request(`https://prismtek.dev/wp-json/prismtek/v1/chatroom/${createPayload.message.id}`, {
      method: "DELETE",
      headers: {
        cookie: "prismtek_player_key=player-chat"
      }
    }),
    { PRISMTEK_DB: sqliteDb }
  );
  assert.equal(deleteResponse.status, 200);

  const listResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/chatroom?room=lobby", {
      headers: {
        cookie: "prismtek_player_key=player-chat"
      }
    }),
    { PRISMTEK_DB: sqliteDb }
  );
  const listPayload = await listResponse.json();
  assert.equal(listPayload.messages.some((entry) => entry.id === createPayload.message.id), false);
  sqliteDb.close();
});

test("wp-json chatroom endpoint lets an admin delete another user's message", async () => {
  const sqliteDb = createSqliteD1();
  const registerResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/account/register", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        email: "admin-chat@prismtek.dev",
        password: "super-secret-password",
        displayName: "Admin",
        adminBootstrapToken: "bootstrap-secret"
      })
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret",
      PRISMTEK_ADMIN_EMAILS: "admin-chat@prismtek.dev"
    }
  );

  assert.equal(registerResponse.status, 201);
  const sessionCookie = readCookieHeader(registerResponse, "prismtek_account_session");

  const createResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/chatroom", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: "prismtek_player_key=player-chat-guest"
      },
      body: JSON.stringify({
        room: "lobby",
        author: "Guest",
        message: "Admin can remove this."
      })
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret",
      PRISMTEK_ADMIN_EMAILS: "admin-chat@prismtek.dev"
    }
  );
  assert.equal(createResponse.status, 201);
  const createPayload = await createResponse.json();

  const registerPayload = await registerResponse.json();
  assert.equal(registerPayload.account.isAdmin, true);

  const deleteResponse = await handlePrismtekApi(
    new Request(`https://prismtek.dev/wp-json/prismtek/v1/chatroom/${createPayload.message.id}`, {
      method: "DELETE",
      headers: {
        cookie: sessionCookie
      }
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret",
      PRISMTEK_ADMIN_EMAILS: "admin-chat@prismtek.dev"
    }
  );

  assert.equal(deleteResponse.status, 200);

  const listResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/chatroom?room=lobby"),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret",
      PRISMTEK_ADMIN_EMAILS: "admin-chat@prismtek.dev"
    }
  );
  const listPayload = await listResponse.json();
  assert.equal(listPayload.messages.some((entry) => entry.id === createPayload.message.id), false);
  sqliteDb.close();
});

test("site-builder endpoint reports editable for an admin session", async () => {
  const sqliteDb = createSqliteD1();

  const registerResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/account/register", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        email: "prismtek@agentmail.to",
        password: "super-secret-password",
        displayName: "Cody",
        adminBootstrapToken: "bootstrap-secret"
      })
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret"
    }
  );

  assert.equal(registerResponse.status, 201);
  const sessionCookie = readCookieHeader(registerResponse, "prismtek_account_session");

  const builderResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/site-builder", {
      headers: {
        cookie: sessionCookie
      }
    }),
    {
      PRISMTEK_DB: sqliteDb,
      PRISMTEK_ADMIN_BOOTSTRAP_TOKEN: "bootstrap-secret"
    }
  );

  assert.equal(builderResponse.status, 200);
  const builderPayload = await builderResponse.json();
  assert.equal(builderPayload.editable, true);
  sqliteDb.close();
});

test("wp-json non-prismtek routes still degrade gracefully when legacy origin is offline", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("upstream offline");
  };

  try {
    const response = await handlePrismtekApi(new Request("https://prismtek.dev/wp-json/wp/v2/posts"), {
      APP_ORIGIN: "https://app.prismtek.dev"
    });

    assert.equal(response.status, 410);
    const payload = await response.json();
    assert.equal(payload.retired, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("chat API returns a BMO reply when Workers AI is available", async () => {
  const response = await onRequestPost({
    env: {
      AI: {
        run: async (model, input) => {
          assert.equal(model, "@cf/meta/test-model");
          assert.equal(Array.isArray(input.messages), true);
          return { response: "BMO says hello." };
        }
      },
      BMO_MODEL: "@cf/meta/test-model"
    },
    request: new Request("https://prismtek.dev/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        messages: [{ role: "user", content: "Hello BMO" }]
      })
    })
  });

  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.reply, "BMO says hello.");
});

test("chat API requires sign-in for operator mode", async () => {
  const response = await onRequestPost({
    env: {
      AI: {
        run: async () => ({ response: "This should not be reached." })
      },
      BMO_MODEL: "@cf/meta/test-model"
    },
    request: new Request("https://prismtek.dev/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mode: "operator",
        messages: [{ role: "user", content: "Help me plan a launch." }]
      })
    })
  });

  assert.equal(response.status, 403);
  const payload = await response.json();
  assert.match(payload.error, /Sign in to unlock the full BMO operator chat lane/i);
});

test("chat API unlocks operator mode for signed-in accounts", async () => {
  const sqliteDb = createSqliteD1();

  try {
    const registerResponse = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/account/register", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          email: "operator@prismtek.dev",
          password: "super-secret-password",
          displayName: "Operator"
        })
      }),
      { PRISMTEK_DB: sqliteDb }
    );

    assert.equal(registerResponse.status, 201);
    const cookieHeader = readSetCookies(registerResponse)
      .map((value) => value.split(";")[0])
      .join("; ");

    const response = await onRequestPost({
      env: {
        PRISMTEK_DB: sqliteDb,
        AI: {
          run: async (_model, input) => {
            assert.match(input.messages[0].content, /operator mode/i);
            assert.match(input.messages[0].content, /Signed-in account: Operator/i);
            return { response: "Let's work the problem." };
          }
        },
        BMO_MODEL: "@cf/meta/test-model"
      },
      request: new Request("https://prismtek.dev/api/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: cookieHeader
        },
        body: JSON.stringify({
          mode: "operator",
          messages: [{ role: "user", content: "Help me debug a launch failure." }]
        })
      })
    });

    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.reply, "Let's work the problem.");
  } finally {
    sqliteDb.close();
  }
});

test("chat API falls back to prompt transport when messages transport fails", async () => {
  const calls = [];
  const response = await onRequestPost({
    env: {
      AI: {
        run: async (_model, input) => {
          calls.push(input);
          if ("messages" in input) {
            throw new Error("messages transport unavailable");
          }

          assert.match(input.prompt, /USER: Hello BMO/);
          return { response: "Fallback prompt reply." };
        }
      },
      BMO_MODEL: "@cf/meta/test-model"
    },
    request: new Request("https://prismtek.dev/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        messages: [{ role: "user", content: "Hello BMO" }]
      })
    })
  });

  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.reply, "Fallback prompt reply.");
  assert.equal(payload.transport, "workers-ai-prompt");
  assert.equal(calls.length, 2);
});

test("chat API falls back to NVIDIA chat completions when configured", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    assert.equal(String(input), "https://integrate.api.nvidia.com/v1/chat/completions");
    assert.equal(init.method, "POST");
    assert.equal(init.headers.authorization, "Bearer nvidia-test-key");
    const body = JSON.parse(init.body);
    assert.equal(body.model, "nvidia/nemotron-3-super-120b-a12b");
    assert.equal(Array.isArray(body.messages), true);
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: "Nemotron is live."
            }
          }
        ]
      }),
      {
        status: 200,
        headers: {
          "content-type": "application/json"
        }
      }
    );
  };

  try {
    const response = await onRequestPost({
      env: {
        NVIDIA_API_KEY: "nvidia-test-key"
      },
      request: new Request("https://prismtek.dev/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: "Hello from the site." }]
        })
      })
    });

    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.reply, "Nemotron is live.");
    assert.equal(payload.transport, "nvidia-chat-completions");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("chat API ignores continuity lookup failures and still answers", async () => {
  const response = await onRequestPost({
    env: {
      AI: {
        run: async () => ({ response: "Continuity is optional." })
      },
      BMO_MODEL: "@cf/meta/test-model",
      PRISMTEK_DB: {
        prepare() {
          throw new Error("d1 offline");
        }
      }
    },
    request: new Request("https://prismtek.dev/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        messages: [{ role: "user", content: "Keep going anyway." }]
      })
    })
  });

  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.reply, "Continuity is optional.");
});

test("chat API falls back cleanly when NVIDIA returns an HTML error page", async () => {
  const originalFetch = globalThis.fetch;
  const aiCalls = [];

  globalThis.fetch = async () =>
    new Response("<!DOCTYPE html><html><body><h1>bad gateway</h1></body></html>", {
      status: 502,
      headers: {
        "content-type": "text/html"
      }
    });

  try {
    const response = await onRequestPost({
      env: {
        NVIDIA_API_KEY: "nvidia-test-key",
        AI: {
          run: async (_model, input) => {
            aiCalls.push(input);
            return { response: "Workers AI picked up the slack." };
          }
        },
        BMO_MODEL: "@cf/meta/test-model"
      },
      request: new Request("https://prismtek.dev/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: "Hello from the site." }]
        })
      })
    });

    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.reply, "Workers AI picked up the slack.");
    assert.equal(payload.transport, "workers-ai-messages");
    assert.equal(aiCalls.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("runtime status reports public chat healthy even if legacy console is offline", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("legacy origin offline");
  };

  try {
    const response = await onRequestGet({
      env: {
        AI: {
          run() {}
        },
        BMO_MODEL: "@cf/meta/test-model",
        APP_ORIGIN: "https://app.prismtek.dev"
      }
    });

    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.healthy, true);
    assert.equal(payload.publicChat.healthy, true);
    assert.equal(payload.publicChat.provider, "workers-ai");
    assert.equal(payload.storage.driver, "memory-fallback");
    assert.equal(payload.builder.mode, "d1-drafts");
    assert.equal(payload.mail.provider, "agentmail");
    assert.equal(payload.mail.relayReady, false);
    assert.equal(payload.legacyConsole.healthy, false);
    assert.equal(Array.isArray(payload.continuity.snapshots), true);
    assert.equal(payload.continuity.snapshots.some((entry) => entry.surface === "website"), true);
    assert.match(payload.continuity.snapshots[0].summary, /admin-only gates/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("every arcade cabinet imports the shared platform bridge", () => {
  const root = new URL("../memory-wall-react/pixel-games/", import.meta.url);
  const directories = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "shared" && entry.name !== "templates");

  for (const directory of directories) {
    const html = fs.readFileSync(new URL(`../memory-wall-react/pixel-games/${directory.name}/index.html`, import.meta.url), "utf8");
    assert.match(html, /shared\/platform\.js/);
  }
});

test("agentmail status endpoint reports not configured without an API key", async () => {
  const response = await onAgentMailStatusGet({
    env: {}
  });

  assert.equal(response.status, 503);
  const payload = await response.json();
  assert.equal(payload.ok, true);
  assert.equal(payload.provider, "agentmail");
  assert.equal(payload.configured, false);
  assert.equal(payload.addresses.owner, "prismtek@agentmail.to");
  assert.equal(payload.addresses.bmo, "bmo-tron@agentmail.to");
});

test("agentmail status endpoint reports relay-ready when both inboxes resolve", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    assert.equal(init?.headers instanceof Headers ? init.headers.get("authorization") : init?.headers?.authorization, "Bearer agentmail-test-key");
    assert.match(url, /\/v0\/inboxes\?limit=100$/);
    return new Response(
      JSON.stringify({
        inboxes: [
          {
            inboxId: "inbox-bmo",
            email: "bmo-tron@agentmail.to",
            displayName: "BMO"
          },
          {
            inboxId: "inbox-owner",
            email: "prismtek@agentmail.to",
            displayName: "Prismtek"
          }
        ]
      }),
      {
        status: 200,
        headers: {
          "content-type": "application/json"
        }
      }
    );
  };

  try {
    const response = await onAgentMailStatusGet({
      env: {
        AGENTMAIL_API_KEY: "agentmail-test-key"
      }
    });

    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.healthy, true);
    assert.equal(payload.relayReady, true);
    assert.equal(payload.inboxes.bmo.inboxId, "inbox-bmo");
    assert.equal(payload.inboxes.owner.inboxId, "inbox-owner");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("wp-json contact endpoint relays through agentmail when configured", async () => {
  const sqliteDb = createSqliteD1();
  const originalFetch = globalThis.fetch;
  const calls = [];

  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    calls.push({ url, init });

    if (url.endsWith("/v0/inboxes?limit=100")) {
      return new Response(
        JSON.stringify({
          inboxes: [
            {
              inboxId: "inbox-bmo",
              email: "bmo-tron@agentmail.to",
              displayName: "BMO"
            },
            {
              inboxId: "inbox-owner",
              email: "prismtek@agentmail.to",
              displayName: "Prismtek"
            }
          ]
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json"
          }
        }
      );
    }

    if (url.endsWith("/v0/inboxes/inbox-bmo/messages/send")) {
      const payload = JSON.parse(init.body);
      assert.deepEqual(payload.to, ["prismtek@agentmail.to"]);
      assert.deepEqual(payload.replyTo, ["prismtek@example.com"]);
      assert.match(payload.subject, /^\[Prismtek\.dev\] Need help/);
      return new Response(
        JSON.stringify({
          messageId: "message-123",
          threadId: "thread-456"
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json"
          }
        }
      );
    }

    throw new Error(`Unexpected fetch: ${url}`);
  };

  try {
    const createResponse = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/contact", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          name: "Cody",
          email: "prismtek@example.com",
          subject: "Need help",
          message: "Please email me back.",
          source: "test-contact"
        })
      }),
      {
        PRISMTEK_DB: sqliteDb,
        AGENTMAIL_API_KEY: "agentmail-test-key"
      }
    );

    assert.equal(createResponse.status, 201);
    const createPayload = await createResponse.json();
    assert.equal(createPayload.message.delivery.delivered, true);
    assert.equal(createPayload.message.delivery.status, "sent");
    assert.equal(createPayload.message.delivery.messageId, "message-123");
    assert.equal(createPayload.message.delivery.threadId, "thread-456");
    assert.equal(calls.filter((call) => call.url.endsWith("/v0/inboxes?limit=100")).length, 2);
    assert.equal(calls.some((call) => call.url.endsWith("/v0/inboxes/inbox-bmo/messages/send")), true);
  } finally {
    globalThis.fetch = originalFetch;
    sqliteDb.close();
  }
});

test("featured games point at the live scores API and include leaderboard UI", () => {
  const flappyHtml = fs.readFileSync(new URL("../memory-wall-react/pixel-games/flappy-pixel/index.html", import.meta.url), "utf8");
  const flappyRuntime = fs.readFileSync(
    new URL("../memory-wall-react/pixel-games/flappy-pixel/flappy-runtime.js", import.meta.url),
    "utf8"
  );
  const sharedPlatform = fs.readFileSync(
    new URL("../memory-wall-react/pixel-games/shared/platform.js", import.meta.url),
    "utf8"
  );
  const crossyHtml = fs.readFileSync(new URL("../memory-wall-react/pixel-games/crossy-pixel/index.html", import.meta.url), "utf8");
  const crossyRuntime = fs.readFileSync(
    new URL("../memory-wall-react/pixel-games/crossy-pixel/crossy-runtime.js", import.meta.url),
    "utf8"
  );

  assert.match(flappyRuntime, /platform\.submitRun/);
  assert.match(sharedPlatform, /\/wp-json\/prismtek\/v1\/scores/);
  assert.match(flappyHtml, /Live leaderboard/);
  assert.match(flappyHtml, /All modes share the wall/);
  assert.match(flappyHtml, /Async duels/);
  assert.match(flappyHtml, /shared\/platform\.js/);
  assert.match(crossyRuntime, /\/wp-json\/prismtek\/v1\/scores/);
  assert.match(crossyHtml, /Top hoppers/);
});

test("pixel snake live hook keeps effect events out of matchmaking dependencies", () => {
  const hookSource = fs.readFileSync(new URL("../src/arcade/games/pixel-snake/usePixelSnakeLive.ts", import.meta.url), "utf8");

  assert.match(hookSource, /useEffectEvent/);
  assert.match(hookSource, /\}, \[displayName, enabled, playerId, restartToken\]\);/);
  assert.doesNotMatch(hookSource, /\}, \[[^\]]*closeSocket[^\]]*\]\);/s);
  assert.doesNotMatch(hookSource, /\}, \[[^\]]*connectSocket[^\]]*\]\);/s);
});

test("mission control route redirects into the web workstation surface", async () => {
  const response = await onMissionControlRequest({
    request: new Request("https://prismtek.dev/mission-control/")
  });

  assert.equal(response.status, 302);
  assert.match(response.headers.get("location") || "", /\/mission-control-web\/\?source=mission-control$/);
});

test("flappy core exposes fair spawn and progression helpers", () => {
  assert.equal(selectDailyModifier(new Date("2026-03-27T12:00:00Z")).id.length > 0, true);
  assert.equal(createDefaultLoadout().body, "body:classic");
  assert.equal(createFairPipeTop({ height: 720, gap: 160, lastTop: 220, random: () => 0.4 }) > 0, true);
  const progression = unlockFlappyCosmetics({
    ...createDefaultProgression(),
    bestScore: 120
  });
  assert.equal(progression.unlocked.bodies.includes("body:arcade-ace"), true);
  assert.equal(summarizeRewards(20, 60).includes("Visor"), true);
});

test("frame-loop timing stays honest on high refresh displays", () => {
  const oneSecondAt60 = Array.from({ length: 60 }, () => toFrameDelta(IDEAL_FRAME_MS)).reduce(
    (total, value) => total + value,
    0
  );
  const oneSecondAt144 = Array.from({ length: 144 }, () => toFrameDelta(1000 / 144)).reduce(
    (total, value) => total + value,
    0
  );

  assert.ok(Math.abs(oneSecondAt60 - 60) < 0.5);
  assert.ok(Math.abs(oneSecondAt144 - 60) < 0.5);
  assert.ok(toFrameDelta(1000 / 144) < 0.6);
});

test("crossy runtime uses the shared animation-frame timing loop", () => {
  const crossyRuntime = fs.readFileSync(
    new URL("../memory-wall-react/pixel-games/crossy-pixel/crossy-runtime.js", import.meta.url),
    "utf8"
  );
  const crossyHtml = fs.readFileSync(
    new URL("../memory-wall-react/pixel-games/crossy-pixel/index.html", import.meta.url),
    "utf8"
  );

  assert.match(crossyRuntime, /requestAnimationFrame\(frame\)/);
  assert.match(crossyRuntime, /toFrameDelta/);
  assert.match(crossyHtml, /crossy-runtime\.js/);
});
