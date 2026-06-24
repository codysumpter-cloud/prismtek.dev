import { json } from "./legacy-origin.js";

const PLAYER_COOKIE_KEY = "prismtek_player_key";
const STATE_KEY = "__PRISMTEK_PRISMCADE_STATE__";
const SCHEMA_VERSION = "prismcade-game-v0";
const FIRST_TEMPLATE = "score-platformer-v0";
const MAX_TITLE_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 280;
const MAX_MANIFEST_JSON_LENGTH = 32000;
const MAX_REPORT_DETAILS_LENGTH = 1000;
const VALID_VISIBILITIES = new Set(["draft", "unlisted", "public"]);
const PUBLISHED_VISIBILITIES = new Set(["public", "unlisted"]);
const VALID_ENTITY_TYPES = new Set(["playerSpawn", "collectible", "hazard", "goal", "decor", "npc"]);
const VALID_WIN_CONDITIONS = new Set(["collect-all", "reach-goal", "survive-timer"]);
const VALID_FAIL_CONDITIONS = new Set(["lives-or-time", "time-only", "lives-only"]);
const VALID_REPORT_REASONS = new Set(["copyright", "unsafe-content", "abuse", "impersonation", "spam", "other"]);
const TILE_PATTERN = /^[.#PCHXG_~^\s]+$/;

function memoryState() {
  if (!globalThis[STATE_KEY]) {
    globalThis[STATE_KEY] = { games: [], versions: [], reports: [] };
  }
  return globalThis[STATE_KEY];
}

function createId(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function sanitizeString(value, { maxLength, fallback = "", allowEmpty = false } = {}) {
  if (typeof value !== "string") return fallback;
  const normalized = value.replace(/\s+/g, " ").trim().slice(0, maxLength);
  return normalized || allowEmpty ? normalized : fallback;
}

function sanitizeSlug(value, fallback = "prismcade-game") {
  const source = sanitizeString(value, { maxLength: 80, fallback });
  const slug = source.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 56);
  return slug || fallback;
}

function parseCookies(request) {
  const raw = request.headers.get("cookie") || "";
  return raw.split(";").map((entry) => entry.trim()).filter(Boolean).reduce((cookies, entry) => {
    const [key, ...rest] = entry.split("=");
    if (key) cookies[key] = decodeURIComponent(rest.join("="));
    return cookies;
  }, {});
}

function readPlayerCookie(request) {
  return sanitizeString(parseCookies(request)[PLAYER_COOKIE_KEY], { maxLength: 80, fallback: "", allowEmpty: true });
}

function buildPlayerCookie(playerKey) {
  return `${PLAYER_COOKIE_KEY}=${encodeURIComponent(playerKey)}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
}

function responseHeaders(setCookie) {
  if (!setCookie) return {};
  const headers = new Headers();
  headers.append("set-cookie", setCookie);
  return headers;
}

function resolvePlayer(request) {
  const fromCookie = readPlayerCookie(request);
  const playerKey = fromCookie || `player-${crypto.randomUUID()}`;
  return { playerKey, setCookie: fromCookie ? null : buildPlayerCookie(playerKey), fromCookie: Boolean(fromCookie) };
}

async function execSql(db, sql) {
  const statement = db.prepare(sql);
  if (typeof statement.run === "function") {
    await statement.run();
    return;
  }
  if (typeof db.exec === "function") await db.exec(sql);
}

export async function ensurePrismcadeSchema(db) {
  if (!db || typeof db.prepare !== "function") return;
  const statements = [
    `CREATE TABLE IF NOT EXISTS creator_games (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      owner_player_key TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      template TEXT NOT NULL,
      visibility TEXT NOT NULL,
      current_version_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS creator_game_versions (
      id TEXT PRIMARY KEY,
      game_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      schema_version TEXT NOT NULL,
      manifest_json TEXT NOT NULL,
      manifest_hash TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      published_at TEXT,
      UNIQUE(game_id, version)
    )`,
    `CREATE TABLE IF NOT EXISTS creator_game_reports (
      id TEXT PRIMARY KEY,
      game_id TEXT NOT NULL,
      game_version_id TEXT,
      reporter_player_key TEXT,
      reason TEXT NOT NULL,
      details TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      resolved_at TEXT
    )`,
    "CREATE INDEX IF NOT EXISTS idx_creator_games_owner ON creator_games (owner_player_key, updated_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_creator_games_visibility ON creator_games (visibility, updated_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_creator_game_versions_game ON creator_game_versions (game_id, version DESC)",
    "CREATE INDEX IF NOT EXISTS idx_creator_game_reports_game ON creator_game_reports (game_id, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_creator_game_reports_status ON creator_game_reports (status, created_at DESC)"
  ];
  for (const statement of statements) await execSql(db, statement);
}

function getDb(env) {
  return env?.PRISMTEK_DB && typeof env.PRISMTEK_DB.prepare === "function" ? env.PRISMTEK_DB : null;
}

function methodNotAllowed(methods) {
  return new Response(null, { status: 405, headers: { allow: methods.join(", "), "cache-control": "no-store" } });
}

function notFound(message = "Unknown Prismcade API route.") {
  return json({ ok: false, error: message }, 404);
}

async function parseJsonBody(request) {
  try {
    return await request.json();
  } catch {
    throw new Error("Request body must be valid JSON.");
  }
}

function clampInteger(value, { min, max, fallback }) {
  const numeric = Number.parseInt(String(value ?? fallback), 10);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(min, Math.min(max, numeric));
}

function scanForBlockedContent(value, path = "$", errors = []) {
  if (typeof value === "string") {
    const lower = value.toLowerCase();
    if (lower.includes("<script") || lower.includes("javascript:") || lower.includes("data:text/html") || lower.includes("onerror=") || lower.includes("onclick=") || /^https?:\/\//i.test(value.trim())) {
      errors.push(`${path} contains blocked script, HTML, or remote-code content.`);
    }
    return errors;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => scanForBlockedContent(entry, `${path}[${index}]`, errors));
    return errors;
  }
  if (value && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      const lowerKey = key.toLowerCase();
      if (["script", "scripts", "html", "iframe", "onclick", "onerror", "remoteurl", "code"].includes(lowerKey)) {
        errors.push(`${path}.${key} is not allowed in Prismcade MVP manifests.`);
      }
      scanForBlockedContent(entry, `${path}.${key}`, errors);
    }
  }
  return errors;
}

function normalizeEntities(entities, world, errors) {
  if (!Array.isArray(entities)) {
    errors.push("entities must be an array.");
    return [];
  }
  if (entities.length > 128) errors.push("entities cannot include more than 128 entries.");
  return entities.slice(0, 128).map((entity, index) => {
    const id = sanitizeSlug(entity?.id || `${entity?.type || "entity"}-${index + 1}`, `entity-${index + 1}`);
    const type = sanitizeString(entity?.type, { maxLength: 32, fallback: "" });
    if (!VALID_ENTITY_TYPES.has(type)) errors.push(`entities[${index}].type must be one of ${Array.from(VALID_ENTITY_TYPES).join(", ")}.`);
    const normalized = {
      id,
      type: VALID_ENTITY_TYPES.has(type) ? type : "decor",
      x: clampInteger(entity?.x, { min: 0, max: world.width - 1, fallback: 0 }),
      y: clampInteger(entity?.y, { min: 0, max: world.height - 1, fallback: 0 })
    };
    if (normalized.type === "collectible") normalized.score = clampInteger(entity?.score, { min: 1, max: 10000, fallback: 100 });
    return normalized;
  });
}

function normalizeWorld(world, errors) {
  if (!world || typeof world !== "object" || Array.isArray(world)) errors.push("world must be an object.");
  const width = clampInteger(world?.width, { min: 4, max: 64, fallback: 16 });
  const height = clampInteger(world?.height, { min: 4, max: 48, fallback: 12 });
  const tileSize = [8, 16, 24, 32].includes(Number(world?.tileSize)) ? Number(world.tileSize) : 16;
  const rawTiles = Array.isArray(world?.tiles) ? world.tiles : [];
  const tiles = [];
  if (rawTiles.length !== height) errors.push(`world.tiles must include exactly ${height} rows.`);
  for (let index = 0; index < height; index += 1) {
    const row = typeof rawTiles[index] === "string" ? rawTiles[index] : "";
    if (row.length !== width) errors.push(`world.tiles[${index}] must be exactly ${width} characters wide.`);
    if (row && !TILE_PATTERN.test(row)) errors.push(`world.tiles[${index}] contains unsupported tile characters.`);
    tiles.push((row || ".".repeat(width)).padEnd(width, ".").slice(0, width));
  }
  return { width, height, tileSize, tiles };
}

export function validatePrismcadeManifest(input) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, errors: ["Manifest must be a JSON object."], manifest: null };
  if (JSON.stringify(input).length > MAX_MANIFEST_JSON_LENGTH) errors.push("Manifest is too large for the MVP validator.");
  scanForBlockedContent(input, "$", errors);
  if (input.schemaVersion !== SCHEMA_VERSION) errors.push(`schemaVersion must be ${SCHEMA_VERSION}.`);
  if (input.template !== FIRST_TEMPLATE) errors.push(`template must be ${FIRST_TEMPLATE}.`);

  const title = sanitizeString(input.title, { maxLength: MAX_TITLE_LENGTH, fallback: "" });
  if (!title) errors.push("title is required.");
  const description = sanitizeString(input.description, { maxLength: MAX_DESCRIPTION_LENGTH, fallback: "", allowEmpty: true });
  const world = normalizeWorld(input.world, errors);
  const entities = normalizeEntities(input.entities, world, errors);
  const rules = input.rules && typeof input.rules === "object" && !Array.isArray(input.rules) ? input.rules : {};
  const scoring = input.scoring && typeof input.scoring === "object" && !Array.isArray(input.scoring) ? input.scoring : {};
  const leaderboards = Array.isArray(input.leaderboards) ? input.leaderboards : [];
  const winCondition = VALID_WIN_CONDITIONS.has(rules.winCondition) ? rules.winCondition : "collect-all";
  const failCondition = VALID_FAIL_CONDITIONS.has(rules.failCondition) ? rules.failCondition : "lives-or-time";
  if (!VALID_WIN_CONDITIONS.has(rules.winCondition)) errors.push(`rules.winCondition must be one of ${Array.from(VALID_WIN_CONDITIONS).join(", ")}.`);
  if (!VALID_FAIL_CONDITIONS.has(rules.failCondition)) errors.push(`rules.failCondition must be one of ${Array.from(VALID_FAIL_CONDITIONS).join(", ")}.`);

  const normalized = {
    schemaVersion: SCHEMA_VERSION,
    template: FIRST_TEMPLATE,
    title,
    description,
    visibility: VALID_VISIBILITIES.has(input.visibility) ? input.visibility : "draft",
    world,
    palette: {
      background: sanitizeSlug(input.palette?.background || "midnight-grid"),
      tileset: sanitizeSlug(input.palette?.tileset || "prismcade-basic-v0")
    },
    entities,
    rules: {
      timeLimitSeconds: clampInteger(rules.timeLimitSeconds, { min: 10, max: 600, fallback: 90 }),
      lives: clampInteger(rules.lives, { min: 1, max: 9, fallback: 3 }),
      winCondition,
      failCondition
    },
    scoring: {
      baseScore: clampInteger(scoring.baseScore, { min: 0, max: 100000, fallback: 0 }),
      collectibleScore: clampInteger(scoring.collectibleScore, { min: 0, max: 10000, fallback: 100 }),
      timeBonusPerSecond: clampInteger(scoring.timeBonusPerSecond, { min: 0, max: 1000, fallback: 5 }),
      damagePenalty: clampInteger(scoring.damagePenalty, { min: 0, max: 1000, fallback: 25 })
    },
    leaderboards: leaderboards.length
      ? leaderboards.slice(0, 4).map((leaderboard, index) => ({
          mode: sanitizeSlug(leaderboard?.mode || `mode-${index + 1}`, "default"),
          periods: ["daily", "weekly", "all-time"].filter((period) => leaderboard?.periods?.includes(period)),
          sort: leaderboard?.sort === "time-asc" ? "time-asc" : "score-desc"
        }))
      : [{ mode: "default", periods: ["daily", "weekly", "all-time"], sort: "score-desc" }],
    permissions: {
      allowRemix: input.permissions?.allowRemix === true,
      allowComments: input.permissions?.allowComments !== false,
      schoolSafe: input.permissions?.schoolSafe !== false
    }
  };
  if (!entities.some((entity) => entity.type === "playerSpawn")) errors.push("At least one playerSpawn entity is required.");
  return { ok: errors.length === 0, errors, manifest: errors.length === 0 ? normalized : null };
}

async function hashManifest(manifest) {
  const bytes = new TextEncoder().encode(JSON.stringify(manifest));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
}

function serializeGame(row) {
  return {
    id: row.id,
    slug: row.slug,
    ownerPlayerKey: row.owner_player_key ?? row.ownerPlayerKey,
    title: row.title,
    description: row.description,
    template: row.template,
    visibility: row.visibility,
    currentVersionId: row.current_version_id ?? row.currentVersionId ?? null,
    createdAt: row.created_at ?? row.createdAt,
    updatedAt: row.updated_at ?? row.updatedAt
  };
}

function serializeVersion(row) {
  return {
    id: row.id,
    gameId: row.game_id ?? row.gameId,
    version: Number(row.version),
    schemaVersion: row.schema_version ?? row.schemaVersion,
    manifest: row.manifest_json ? JSON.parse(row.manifest_json) : row.manifest,
    manifestHash: row.manifest_hash ?? row.manifestHash,
    status: row.status,
    createdAt: row.created_at ?? row.createdAt,
    publishedAt: row.published_at ?? row.publishedAt ?? null
  };
}

function serializeReport(row) {
  return {
    id: row.id,
    gameId: row.game_id ?? row.gameId,
    gameVersionId: row.game_version_id ?? row.gameVersionId ?? null,
    reporterPlayerKey: row.reporter_player_key ?? row.reporterPlayerKey ?? null,
    reason: row.reason,
    details: row.details,
    status: row.status,
    createdAt: row.created_at ?? row.createdAt,
    resolvedAt: row.resolved_at ?? row.resolvedAt ?? null
  };
}

async function listCreatorGames(env, { ownerPlayerKey = "", visibility = "" } = {}) {
  const db = getDb(env);
  if (db) {
    await ensurePrismcadeSchema(db);
    let sql = `SELECT id, slug, owner_player_key, title, description, template, visibility, current_version_id, created_at, updated_at FROM creator_games`;
    const clauses = [];
    const bindings = [];
    if (ownerPlayerKey) { clauses.push("owner_player_key = ?"); bindings.push(ownerPlayerKey); }
    if (visibility) { clauses.push("visibility = ?"); bindings.push(visibility); }
    if (clauses.length) sql += ` WHERE ${clauses.join(" AND ")}`;
    sql += " ORDER BY updated_at DESC LIMIT 100";
    const response = await db.prepare(sql).bind(...bindings).all();
    return (response.results || []).map(serializeGame);
  }
  return memoryState().games
    .filter((game) => (!ownerPlayerKey ? true : game.ownerPlayerKey === ownerPlayerKey))
    .filter((game) => (!visibility ? true : game.visibility === visibility))
    .slice(0, 100);
}

async function readCreatorGame(env, idOrSlug) {
  const safe = sanitizeString(idOrSlug, { maxLength: 96, fallback: "", allowEmpty: true });
  if (!safe) return null;
  const db = getDb(env);
  if (db) {
    await ensurePrismcadeSchema(db);
    const row = await db.prepare(`SELECT id, slug, owner_player_key, title, description, template, visibility, current_version_id, created_at, updated_at FROM creator_games WHERE id = ? OR slug = ? LIMIT 1`).bind(safe, safe).first();
    return row ? serializeGame(row) : null;
  }
  return memoryState().games.find((game) => game.id === safe || game.slug === safe) || null;
}

async function createCreatorGame(env, request, body) {
  const { playerKey, setCookie } = resolvePlayer(request);
  const timestamp = new Date().toISOString();
  const title = sanitizeString(body?.title, { maxLength: MAX_TITLE_LENGTH, fallback: "Untitled Prismcade Game" });
  const slugBase = sanitizeSlug(body?.slug || title);
  const game = {
    id: createId("creator-game"),
    slug: `${slugBase}-${crypto.randomUUID().slice(0, 8)}`,
    ownerPlayerKey: playerKey,
    title,
    description: sanitizeString(body?.description, { maxLength: MAX_DESCRIPTION_LENGTH, fallback: "", allowEmpty: true }),
    template: FIRST_TEMPLATE,
    visibility: "draft",
    currentVersionId: null,
    createdAt: timestamp,
    updatedAt: timestamp
  };
  const db = getDb(env);
  if (db) {
    await ensurePrismcadeSchema(db);
    await db.prepare(`INSERT INTO creator_games (id, slug, owner_player_key, title, description, template, visibility, current_version_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(game.id, game.slug, game.ownerPlayerKey, game.title, game.description, game.template, game.visibility, game.currentVersionId, game.createdAt, game.updatedAt).run();
  } else {
    memoryState().games.unshift(game);
  }
  return { game, setCookie };
}

async function listVersions(env, gameId) {
  const db = getDb(env);
  if (db) {
    await ensurePrismcadeSchema(db);
    const response = await db.prepare(`SELECT id, game_id, version, schema_version, manifest_json, manifest_hash, status, created_at, published_at FROM creator_game_versions WHERE game_id = ? ORDER BY version DESC`).bind(gameId).all();
    return (response.results || []).map(serializeVersion);
  }
  return memoryState().versions.filter((version) => version.gameId === gameId).sort((left, right) => right.version - left.version);
}

async function readVersion(env, versionId) {
  if (!versionId) return null;
  const db = getDb(env);
  if (db) {
    await ensurePrismcadeSchema(db);
    const row = await db.prepare(`SELECT id, game_id, version, schema_version, manifest_json, manifest_hash, status, created_at, published_at FROM creator_game_versions WHERE id = ? LIMIT 1`).bind(versionId).first();
    return row ? serializeVersion(row) : null;
  }
  return memoryState().versions.find((version) => version.id === versionId) || null;
}

async function publishCreatorGame(env, request, gameId, body) {
  const { playerKey, setCookie } = resolvePlayer(request);
  const game = await readCreatorGame(env, gameId);
  if (!game) throw new Error("Creator game not found.");
  if (game.ownerPlayerKey !== playerKey) {
    return { statusCode: 403, response: { ok: false, error: "Only the creator can publish this game." }, setCookie };
  }
  const validation = validatePrismcadeManifest(body?.manifest ?? body);
  if (!validation.ok) return { statusCode: 400, response: { ok: false, error: "Manifest validation failed.", validation }, setCookie };
  const existingVersions = await listVersions(env, game.id);
  const versionNumber = existingVersions.length ? Math.max(...existingVersions.map((entry) => entry.version)) + 1 : 1;
  const timestamp = new Date().toISOString();
  const version = {
    id: createId("creator-version"),
    gameId: game.id,
    version: versionNumber,
    schemaVersion: SCHEMA_VERSION,
    manifest: validation.manifest,
    manifestHash: await hashManifest(validation.manifest),
    status: "published",
    createdAt: timestamp,
    publishedAt: timestamp
  };
  const nextVisibility = VALID_VISIBILITIES.has(body?.visibility) && body.visibility !== "draft" ? body.visibility : "public";
  const db = getDb(env);
  if (db) {
    await ensurePrismcadeSchema(db);
    await db.prepare(`INSERT INTO creator_game_versions (id, game_id, version, schema_version, manifest_json, manifest_hash, status, created_at, published_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(version.id, version.gameId, version.version, version.schemaVersion, JSON.stringify(version.manifest), version.manifestHash, version.status, version.createdAt, version.publishedAt).run();
    await db.prepare(`UPDATE creator_games SET title = ?, description = ?, template = ?, visibility = ?, current_version_id = ?, updated_at = ? WHERE id = ?`).bind(validation.manifest.title, validation.manifest.description, validation.manifest.template, nextVisibility, version.id, timestamp, game.id).run();
  } else {
    memoryState().versions.unshift(version);
    memoryState().games = memoryState().games.map((entry) => entry.id === game.id ? { ...entry, title: validation.manifest.title, description: validation.manifest.description, template: validation.manifest.template, visibility: nextVisibility, currentVersionId: version.id, updatedAt: timestamp } : entry);
  }
  const updatedGame = await readCreatorGame(env, game.id);
  return { statusCode: 201, response: { ok: true, game: updatedGame, version, leaderboardKey: `ugc:${game.id}:${version.id}:default:all-time` }, setCookie };
}

async function readPublishedGame(env, slug) {
  const game = await readCreatorGame(env, slug);
  if (!game || !PUBLISHED_VISIBILITIES.has(game.visibility) || !game.currentVersionId) return null;
  const version = await readVersion(env, game.currentVersionId);
  return version && version.status === "published" ? { game, version } : null;
}

async function createReport(env, request, body) {
  const { playerKey, setCookie } = resolvePlayer(request);
  const game = await readCreatorGame(env, body?.gameId || body?.slug);
  if (!game) throw new Error("Creator game not found.");
  const report = {
    id: createId("creator-report"),
    gameId: game.id,
    gameVersionId: sanitizeString(body?.gameVersionId || game.currentVersionId, { maxLength: 96, fallback: "", allowEmpty: true }) || null,
    reporterPlayerKey: playerKey,
    reason: VALID_REPORT_REASONS.has(body?.reason) ? body.reason : "other",
    details: sanitizeString(body?.details, { maxLength: MAX_REPORT_DETAILS_LENGTH, fallback: "", allowEmpty: true }),
    status: "open",
    createdAt: new Date().toISOString(),
    resolvedAt: null
  };
  const db = getDb(env);
  if (db) {
    await ensurePrismcadeSchema(db);
    await db.prepare(`INSERT INTO creator_game_reports (id, game_id, game_version_id, reporter_player_key, reason, details, status, created_at, resolved_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(report.id, report.gameId, report.gameVersionId, report.reporterPlayerKey, report.reason, report.details, report.status, report.createdAt, report.resolvedAt).run();
  } else {
    memoryState().reports.unshift(report);
  }
  return { report, setCookie };
}

function prismcadePathParts(request) {
  const url = new URL(request.url);
  const parts = url.pathname.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
  const prismcadeIndex = parts.indexOf("prismcade");
  return prismcadeIndex >= 0 ? parts.slice(prismcadeIndex + 1) : parts;
}

function canReadGame(request, game) {
  if (PUBLISHED_VISIBILITIES.has(game.visibility)) return true;
  return readPlayerCookie(request) === game.ownerPlayerKey;
}

export async function handlePrismcadeApi(request, env = {}) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { allow: "GET, POST, DELETE, OPTIONS", "cache-control": "no-store" } });
  const db = getDb(env);
  if (db) await ensurePrismcadeSchema(db);
  const url = new URL(request.url);
  const parts = prismcadePathParts(request);
  const resource = parts[0] || "";
  const resourceId = parts[1] || "";
  const action = parts[2] || "";
  try {
    if (!resource) {
      return json({ ok: true, namespace: "prismcade/v1", status: "scaffold", templates: [FIRST_TEMPLATE], endpoints: ["/api/prismcade/games", "/api/prismcade/games/:id", "/api/prismcade/games/:id/versions", "/api/prismcade/games/:id/publish", "/api/prismcade/published/:slug", "/api/prismcade/validate", "/api/prismcade/reports"] }, 200);
    }
    if (resource === "validate") {
      if (request.method !== "POST") return methodNotAllowed(["POST", "OPTIONS"]);
      const body = await parseJsonBody(request);
      const validation = validatePrismcadeManifest(body?.manifest ?? body);
      return json({ ok: validation.ok, validation }, validation.ok ? 200 : 400);
    }
    if (resource === "games") {
      if (request.method === "GET" && !resourceId) {
        const cookiePlayerKey = readPlayerCookie(request);
        const requestedOwner = sanitizeString(url.searchParams.get("ownerPlayerKey"), { maxLength: 80, fallback: "", allowEmpty: true });
        const requestedVisibility = VALID_VISIBILITIES.has(url.searchParams.get("visibility")) ? url.searchParams.get("visibility") : "";
        const owner = requestedOwner && requestedOwner === cookiePlayerKey ? requestedOwner : "";
        const visibility = owner ? requestedVisibility : "public";
        return json({ ok: true, games: await listCreatorGames(env, { ownerPlayerKey: owner, visibility }) }, 200);
      }
      if (request.method === "POST" && !resourceId) {
        const body = await parseJsonBody(request);
        const result = await createCreatorGame(env, request, body);
        return json({ ok: true, game: result.game }, 201, responseHeaders(result.setCookie));
      }
      const game = await readCreatorGame(env, resourceId);
      if (!game) return notFound("Creator game not found.");
      if (request.method === "GET" && !canReadGame(request, game)) return notFound("Creator game not found.");
      if (request.method === "GET" && !action) {
        const currentVersion = game.currentVersionId ? await readVersion(env, game.currentVersionId) : null;
        return json({ ok: true, game, currentVersion }, 200);
      }
      if (request.method === "GET" && action === "versions") return json({ ok: true, game, versions: await listVersions(env, game.id) }, 200);
      if (request.method === "POST" && action === "publish") {
        const body = await parseJsonBody(request);
        const result = await publishCreatorGame(env, request, game.id, body);
        return json(result.response, result.statusCode, responseHeaders(result.setCookie));
      }
      return methodNotAllowed(["GET", "POST", "OPTIONS"]);
    }
    if (resource === "published") {
      if (request.method !== "GET") return methodNotAllowed(["GET", "OPTIONS"]);
      const published = await readPublishedGame(env, resourceId);
      return published ? json({ ok: true, ...published }, 200) : notFound("Published Prismcade game not found.");
    }
    if (resource === "reports") {
      if (request.method !== "POST") return methodNotAllowed(["POST", "OPTIONS"]);
      const body = await parseJsonBody(request);
      const result = await createReport(env, request, body);
      return json({ ok: true, report: serializeReport(result.report) }, 201, responseHeaders(result.setCookie));
    }
    return notFound();
  } catch (error) {
    return json({ ok: false, error: error instanceof Error ? error.message : "Prismcade request failed." }, 400);
  }
}
