import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequestPost } from "../functions/api/chat.js";
import { onRequestGet } from "../functions/api/runtime-status.js";
import { onRequestGet as onAgentMailStatusGet } from "../functions/api/agentmail-status.js";
import { onRequest as onMissionControlRequest } from "../functions/mission-control/index.js";
import { buildBmoMessages, extractAiText, MAX_MESSAGE_CHARS } from "../functions/lib/bmo-chat.js";
import { ensureSchema, handlePrismtekApi } from "../functions/lib/prismtek-api.js";
import { proxyToApp } from "../functions/lib/legacy-origin.js";
import {
  createDefaultLoadout,
  createFairPipeTop,
  createDefaultProgression,
  selectDailyModifier,
  summarizeRewards,
  unlockFlappyCosmetics
} from "../memory-wall-react/pixel-games/flappy-pixel/flappy-core.js";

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

test("buildBmoMessages switches prompts for pixel studio mode", () => {
  const messages = buildBmoMessages([{ role: "user", content: "Help me with a slime sprite." }], "pixel-studio");
  assert.match(messages[0].content, /Pixel Studio copilot/);
});

test("buildBmoMessages switches prompts for builder studio mode", () => {
  const messages = buildBmoMessages([{ role: "user", content: "Update the hero copy." }], "builder-studio");
  assert.match(messages[0].content, /Builder Studio copilot/);
  assert.match(messages[0].content, /respond with valid JSON only/i);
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

test("wp-json site-builder endpoint stores and returns a builder draft", async () => {
  const sqliteDb = createSqliteD1();

  const createResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/site-builder", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: "prismtek_player_key=player-builder"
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

  assert.equal(createResponse.status, 200);
  const createPayload = await createResponse.json();
  assert.equal(createPayload.draft.hero.title, "Builder-led title");

  const getResponse = await handlePrismtekApi(
    new Request("https://prismtek.dev/wp-json/prismtek/v1/site-builder", {
      headers: {
        cookie: "prismtek_player_key=player-builder"
      }
    }),
    {
      PRISMTEK_DB: sqliteDb
    }
  );

  assert.equal(getResponse.status, 200);
  const getPayload = await getResponse.json();
  assert.equal(getPayload.playerKey, "player-builder");
  assert.equal(getPayload.draft.hero.title, "Builder-led title");
  assert.equal(getPayload.draft.contact.ownerEmail, "prismtek@agentmail.to");
  sqliteDb.close();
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
    assert.equal(payload.storage.driver, "memory-fallback");
    assert.equal(payload.builder.mode, "d1-drafts");
    assert.equal(payload.mail.provider, "agentmail");
    assert.equal(payload.mail.relayReady, false);
    assert.equal(payload.legacyConsole.healthy, false);
    assert.equal(Array.isArray(payload.continuity.snapshots), true);
    assert.equal(payload.continuity.snapshots.some((entry) => entry.surface === "website"), true);
  } finally {
    globalThis.fetch = originalFetch;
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

  assert.match(flappyRuntime, /platform\.submitRun/);
  assert.match(sharedPlatform, /\/wp-json\/prismtek\/v1\/scores/);
  assert.match(flappyHtml, /Top pilots/);
  assert.match(flappyHtml, /Async duels/);
  assert.match(flappyHtml, /shared\/platform\.js/);
  assert.match(crossyHtml, /\/wp-json\/prismtek\/v1\/scores/);
  assert.match(crossyHtml, /Top hoppers/);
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
