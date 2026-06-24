import test from "node:test";
import assert from "node:assert/strict";

import { ensurePrismcadeSchema, handlePrismcadeApi, validatePrismcadeManifest } from "../functions/lib/prismcade.js";
import { onRequest as onPrismcadeApiRequest } from "../functions/api/prismcade/[[path]].js";
import { onRequest as onPrismcadeWpJsonRequest } from "../functions/wp-json/prismtek/v1/prismcade/[[path]].js";

function createRecordingD1() {
  const createdTables = new Set();
  const createdIndexes = new Set();
  const statements = [];
  return {
    createdTables,
    createdIndexes,
    statements,
    prepare(sql) {
      const text = String(sql);
      const statement = {
        bind() { return statement; },
        run() {
          statements.push(text);
          const tableMatch = text.match(/CREATE TABLE IF NOT EXISTS\s+([a-z_]+)/i);
          if (tableMatch) createdTables.add(tableMatch[1]);
          const indexMatch = text.match(/CREATE INDEX IF NOT EXISTS\s+([a-z_]+)/i);
          if (indexMatch) createdIndexes.add(indexMatch[1]);
          return { success: true };
        },
        all() { return { results: [] }; },
        first() { return null; }
      };
      return statement;
    }
  };
}

function validManifest(overrides = {}) {
  return {
    schemaVersion: "prismcade-game-v0",
    template: "score-platformer-v0",
    title: "Berry Dash",
    description: "Collect berries, dodge hazards, and finish fast.",
    visibility: "draft",
    world: { width: 8, height: 5, tileSize: 16, tiles: ["........", "..P..C..", "........", "..H..G..", "########"] },
    palette: { background: "midnight-grid", tileset: "prismcade-basic-v0" },
    entities: [
      { id: "player-start", type: "playerSpawn", x: 2, y: 1 },
      { id: "berry-1", type: "collectible", x: 5, y: 1, score: 100 },
      { id: "spike-1", type: "hazard", x: 2, y: 3 },
      { id: "goal-1", type: "goal", x: 5, y: 3 }
    ],
    rules: { timeLimitSeconds: 90, lives: 3, winCondition: "collect-all", failCondition: "lives-or-time" },
    scoring: { baseScore: 0, collectibleScore: 100, timeBonusPerSecond: 5, damagePenalty: 25 },
    leaderboards: [{ mode: "default", periods: ["daily", "weekly", "all-time"], sort: "score-desc" }],
    permissions: { allowRemix: false, allowComments: true, schoolSafe: true },
    ...overrides
  };
}

function cookieFrom(response) {
  const value = response.headers.get("set-cookie");
  assert.ok(value, "expected response to set player cookie");
  return value.split(";")[0];
}

test("Prismcade schema creates the MVP creator tables", async () => {
  const db = createRecordingD1();
  await ensurePrismcadeSchema(db);
  assert.deepEqual([...db.createdTables].sort(), ["creator_game_reports", "creator_game_versions", "creator_games"]);
  assert.equal(db.createdIndexes.has("idx_creator_games_owner"), true);
  assert.equal(db.createdIndexes.has("idx_creator_game_versions_game"), true);
});

test("Prismcade manifest validator accepts the first score-platformer template", () => {
  const result = validatePrismcadeManifest(validManifest());
  assert.equal(result.ok, true);
  assert.equal(result.manifest.schemaVersion, "prismcade-game-v0");
  assert.equal(result.manifest.template, "score-platformer-v0");
  assert.equal(result.manifest.entities.some((entity) => entity.type === "playerSpawn"), true);
});

test("Prismcade manifest validator rejects arbitrary code and remote URLs", () => {
  const result = validatePrismcadeManifest(validManifest({ scripts: ["alert('nope')"], description: "javascript:alert(1)", world: { width: 8, height: 5, tileSize: 16, tiles: ["........", "........", "........", "........", "########"] } }));
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /not allowed|blocked/i);
});

test("Prismcade API creates, publishes, reads, versions, and reports a creator game", async () => {
  const env = {};
  const createResponse = await handlePrismcadeApi(new Request("https://prismtek.dev/api/prismcade/games", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ playerKey: "ignored-client-key", title: "Berry Dash", description: "A tiny first Prismcade game." }) }), env);
  assert.equal(createResponse.status, 201);
  const creatorCookie = cookieFrom(createResponse);
  const createPayload = await createResponse.json();
  assert.match(createPayload.game.ownerPlayerKey, /^player-/);
  assert.notEqual(createPayload.game.ownerPlayerKey, "ignored-client-key");
  assert.equal(createPayload.game.visibility, "draft");

  const spoofResponse = await handlePrismcadeApi(new Request(`https://prismtek.dev/api/prismcade/games/${createPayload.game.id}/publish`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ playerKey: createPayload.game.ownerPlayerKey, visibility: "public", manifest: validManifest() }) }), env);
  assert.equal(spoofResponse.status, 403);

  const publishResponse = await handlePrismcadeApi(new Request(`https://prismtek.dev/api/prismcade/games/${createPayload.game.id}/publish`, { method: "POST", headers: { "content-type": "application/json", cookie: creatorCookie }, body: JSON.stringify({ visibility: "public", manifest: validManifest() }) }), env);
  assert.equal(publishResponse.status, 201);
  const publishPayload = await publishResponse.json();
  assert.equal(publishPayload.game.visibility, "public");
  assert.equal(publishPayload.version.version, 1);
  assert.match(publishPayload.leaderboardKey, /^ugc:creator-game-/);

  const publishedResponse = await handlePrismcadeApi(new Request(`https://prismtek.dev/api/prismcade/published/${publishPayload.game.slug}`), env);
  assert.equal(publishedResponse.status, 200);
  const publishedPayload = await publishedResponse.json();
  assert.equal(publishedPayload.version.manifest.title, "Berry Dash");

  const versionsResponse = await handlePrismcadeApi(new Request(`https://prismtek.dev/api/prismcade/games/${createPayload.game.id}/versions`, { headers: { cookie: creatorCookie } }), env);
  assert.equal(versionsResponse.status, 200);
  const versionsPayload = await versionsResponse.json();
  assert.equal(versionsPayload.versions.length, 1);

  const reportResponse = await handlePrismcadeApi(new Request("https://prismtek.dev/api/prismcade/reports", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ gameId: publishPayload.game.id, gameVersionId: publishPayload.version.id, reason: "unsafe-content", details: "Testing the report scaffold." }) }), env);
  assert.equal(reportResponse.status, 201);
  const reportPayload = await reportResponse.json();
  assert.equal(reportPayload.report.status, "open");
  assert.equal(reportPayload.report.reason, "unsafe-content");
});

test("Prismcade API defaults anonymous game lists to public games", async () => {
  const env = {};
  const createResponse = await handlePrismcadeApi(new Request("https://prismtek.dev/api/prismcade/games", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: "Private Draft" }) }), env);
  assert.equal(createResponse.status, 201);
  const creatorCookie = cookieFrom(createResponse);
  const createPayload = await createResponse.json();

  const anonymousList = await handlePrismcadeApi(new Request("https://prismtek.dev/api/prismcade/games"), env);
  const anonymousPayload = await anonymousList.json();
  assert.equal(anonymousList.status, 200);
  assert.equal(anonymousPayload.games.some((game) => game.id === createPayload.game.id), false);

  const ownerList = await handlePrismcadeApi(new Request(`https://prismtek.dev/api/prismcade/games?ownerPlayerKey=${encodeURIComponent(createPayload.game.ownerPlayerKey)}`, { headers: { cookie: creatorCookie } }), env);
  const ownerPayload = await ownerList.json();
  assert.equal(ownerPayload.games.some((game) => game.id === createPayload.game.id), true);
});

test("Prismcade route wrappers expose the same scaffold namespace", async () => {
  const apiResponse = await onPrismcadeApiRequest({ request: new Request("https://prismtek.dev/api/prismcade"), env: {} });
  assert.equal(apiResponse.status, 200);
  const apiPayload = await apiResponse.json();
  assert.equal(apiPayload.namespace, "prismcade/v1");

  const wpJsonResponse = await onPrismcadeWpJsonRequest({ request: new Request("https://prismtek.dev/wp-json/prismtek/v1/prismcade"), env: {} });
  assert.equal(wpJsonResponse.status, 200);
  const wpJsonPayload = await wpJsonResponse.json();
  assert.equal(wpJsonPayload.namespace, "prismcade/v1");
});
