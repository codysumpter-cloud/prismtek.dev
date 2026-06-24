import { json, proxyToApp } from "./legacy-origin.js";
import {
  GAME_CATALOG,
  getCatalogCategories,
  getGameCatalogEntry,
  normalizeMode,
  sanitizeLeaderboardWindow,
  startOfLeaderboardWindow,
  validateScorePayload
} from "./game-platform-config.js";

const FALLBACK_STATE_KEY = "__PRISMTEK_SITE_STATE__";
const PLAYER_COOKIE_KEY = "prismtek_player_key";
const MAX_PIXEL_DATA_URL_LENGTH = 350000;
const MAX_NOTE_LENGTH = 240;
const MAX_NAME_LENGTH = 40;
const MAX_TITLE_LENGTH = 80;
const MAX_CHAT_MESSAGE_LENGTH = 320;
const MAX_ROOM_LENGTH = 32;
const MAX_PROFILE_TEXT_LENGTH = 64;
const MAX_CONTINUITY_SUMMARY_LENGTH = 220;
const MAX_CONTINUITY_LABEL_LENGTH = 40;
const MAX_CONTINUITY_DETAILS_LENGTH = 240;
const DEFAULT_LIMIT = 20;
const CONTINUITY_SURFACES = ["repo", "macbook", "website", "openclaw", "codex"];
const CONTINUITY_STATUSES = ["ok", "warn", "error", "stale"];

function fallbackState() {
  if (!globalThis[FALLBACK_STATE_KEY]) {
    globalThis[FALLBACK_STATE_KEY] = {
      wallPosts: [],
      runs: [],
      chatroomMessages: [],
      profiles: new Map(),
      challenges: [],
      continuitySnapshots: new Map()
    };
  }

  return globalThis[FALLBACK_STATE_KEY];
}

function sanitizeString(value, { maxLength, fallback = "", allowEmpty = false } = {}) {
  if (typeof value !== "string") {
    return fallback;
  }

  const normalized = value.replace(/\s+/g, " ").trim().slice(0, maxLength);
  if (!normalized && !allowEmpty) {
    return fallback;
  }

  return normalized;
}

function sanitizeRoom(value) {
  const room = sanitizeString(value, {
    maxLength: MAX_ROOM_LENGTH,
    fallback: "lobby"
  }).toLowerCase();

  return room.replace(/[^a-z0-9-_]/g, "") || "lobby";
}

function sanitizeLimit(value, fallback = DEFAULT_LIMIT, max = 50) {
  const numeric = Number.parseInt(String(value ?? fallback), 10);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return fallback;
  }

  return Math.min(numeric, max);
}

function sanitizeScore(value) {
  const numeric = Number.parseInt(String(value ?? 0), 10);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return 0;
  }

  return Math.min(numeric, 9999999);
}

function sanitizeContinuitySurface(value) {
  const surface = sanitizeString(value, {
    maxLength: 24,
    fallback: "website"
  }).toLowerCase();

  return CONTINUITY_SURFACES.includes(surface) ? surface : "website";
}

function sanitizeContinuityStatus(value) {
  const status = sanitizeString(value, {
    maxLength: 16,
    fallback: "warn"
  }).toLowerCase();

  return CONTINUITY_STATUSES.includes(status) ? status : "warn";
}

function sanitizeOptionalUrl(value) {
  const text = sanitizeString(value, {
    maxLength: 220,
    fallback: "",
    allowEmpty: true
  });

  if (!text) {
    return null;
  }

  try {
    const url = new URL(text);
    return url.toString();
  } catch {
    return null;
  }
}

function isPngDataUrl(value) {
  return typeof value === "string" && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(value);
}

function createId(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function getDb(env) {
  return env?.PRISMTEK_DB && typeof env.PRISMTEK_DB.prepare === "function" ? env.PRISMTEK_DB : null;
}

async function execSql(db, sql) {
  const statement = db.prepare(sql);
  if (typeof statement.run === "function") {
    await statement.run();
    return;
  }

  if (typeof db.exec === "function") {
    await db.exec(sql);
  }
}

export async function ensureSchema(db) {
  if (!db) {
    return;
  }

  const statements = [
    `
      CREATE TABLE IF NOT EXISTS pixel_wall_posts (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        note TEXT NOT NULL,
        author TEXT NOT NULL,
        image_data_url TEXT NOT NULL,
        created_at TEXT NOT NULL,
        source TEXT NOT NULL
      )
    `,
    `
      CREATE TABLE IF NOT EXISTS game_runs (
        id TEXT PRIMARY KEY,
        game TEXT NOT NULL,
        mode TEXT NOT NULL,
        leaderboard_window TEXT NOT NULL,
        player_name TEXT NOT NULL,
        player_key TEXT NOT NULL,
        score INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        validation_status TEXT NOT NULL,
        suspicious_flags_json TEXT NOT NULL,
        proof_ref TEXT,
        created_at TEXT NOT NULL
      )
    `,
    `
      CREATE TABLE IF NOT EXISTS chatroom_messages (
        id TEXT PRIMARY KEY,
        room TEXT NOT NULL,
        author TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `,
    `
      CREATE TABLE IF NOT EXISTS player_profiles (
        player_key TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        cosmetics_json TEXT NOT NULL,
        unlocked_cosmetics_json TEXT NOT NULL,
        loadouts_json TEXT NOT NULL,
        equipped_loadout TEXT,
        achievements_json TEXT NOT NULL,
        progression_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `,
    `
      CREATE TABLE IF NOT EXISTS game_challenges (
        id TEXT PRIMARY KEY,
        game TEXT NOT NULL,
        mode TEXT NOT NULL,
        challenger_key TEXT NOT NULL,
        challenger_name TEXT NOT NULL,
        target_key TEXT,
        target_name TEXT,
        score_to_beat INTEGER NOT NULL,
        state TEXT NOT NULL,
        winner_key TEXT,
        winner_name TEXT,
        expires_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `,
    `
      CREATE TABLE IF NOT EXISTS continuity_snapshots (
        surface TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        status TEXT NOT NULL,
        summary TEXT NOT NULL,
        details TEXT NOT NULL,
        branch TEXT,
        commit_sha TEXT,
        source_url TEXT,
        payload_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `,
    "CREATE INDEX IF NOT EXISTS idx_pixel_wall_posts_created_at ON pixel_wall_posts (created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_game_runs_game_mode_score ON game_runs (game, mode, score DESC, created_at ASC)",
    "CREATE INDEX IF NOT EXISTS idx_game_runs_created_at ON game_runs (created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_chatroom_messages_room_created_at ON chatroom_messages (room, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_game_challenges_game_state ON game_challenges (game, state, updated_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_continuity_snapshots_updated_at ON continuity_snapshots (updated_at DESC)"
  ];

  for (const statement of statements) {
    await execSql(db, statement);
  }
}

function parseCookies(request) {
  const raw = request.headers.get("cookie") || "";
  return raw
    .split(";")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .reduce((accumulator, entry) => {
      const [key, ...rest] = entry.split("=");
      if (key) {
        accumulator[key] = decodeURIComponent(rest.join("="));
      }
      return accumulator;
    }, {});
}

function buildPlayerCookie(playerKey) {
  return `${PLAYER_COOKIE_KEY}=${encodeURIComponent(playerKey)}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
}

function extractPlayerKey(request, body) {
  const cookies = parseCookies(request);
  const fromCookie = sanitizeString(cookies[PLAYER_COOKIE_KEY], {
    maxLength: 80,
    fallback: "",
    allowEmpty: true
  });
  const fromBody = sanitizeString(body?.playerKey, {
    maxLength: 80,
    fallback: "",
    allowEmpty: true
  });

  const playerKey = fromCookie || fromBody || `player-${crypto.randomUUID()}`;
  return {
    playerKey,
    setCookie: fromCookie ? null : buildPlayerCookie(playerKey)
  };
}

function parseJsonRecord(value, fallback) {
  try {
    if (typeof value !== "string") {
      return fallback;
    }
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function defaultProfile(playerKey, displayName = "Guest") {
  return {
    playerKey,
    displayName,
    cosmeticsInventory: ["body:classic", "palette:sunrise", "trail:none"],
    unlockedCosmetics: ["body:classic", "palette:sunrise", "trail:none"],
    loadouts: {
      starter: JSON.stringify({
        body: "body:classic",
        palette: "palette:sunrise",
        accessory: "accessory:none",
        trail: "trail:none",
        emote: "emote:cheer"
      })
    },
    equippedLoadout: "starter",
    achievements: [],
    progression: {
      totalRuns: 0,
      totalScore: 0,
      favoriteGame: null
    }
  };
}

function serializeProfile(profile) {
  return {
    playerKey: profile.playerKey,
    displayName: profile.displayName,
    cosmeticsInventory: profile.cosmeticsInventory,
    unlockedCosmetics: profile.unlockedCosmetics,
    loadouts: profile.loadouts,
    equippedLoadout: profile.equippedLoadout,
    achievements: profile.achievements,
    progression: profile.progression
  };
}

async function readProfile(env, playerKey) {
  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    const row = await db
      .prepare(
        `
          SELECT player_key, display_name, cosmetics_json, unlocked_cosmetics_json, loadouts_json,
                 equipped_loadout, achievements_json, progression_json
          FROM player_profiles
          WHERE player_key = ?
          LIMIT 1
        `
      )
      .bind(playerKey)
      .first();

    if (!row) {
      return defaultProfile(playerKey);
    }

    return {
      playerKey: row.player_key,
      displayName: row.display_name,
      cosmeticsInventory: Array.isArray(parseJsonRecord(row.cosmetics_json, []))
        ? parseJsonRecord(row.cosmetics_json, [])
        : [],
      unlockedCosmetics: Array.isArray(parseJsonRecord(row.unlocked_cosmetics_json, []))
        ? parseJsonRecord(row.unlocked_cosmetics_json, [])
        : [],
      loadouts: parseJsonRecord(row.loadouts_json, {}),
      equippedLoadout: row.equipped_loadout || null,
      achievements: Array.isArray(parseJsonRecord(row.achievements_json, []))
        ? parseJsonRecord(row.achievements_json, [])
        : [],
      progression: parseJsonRecord(row.progression_json, defaultProfile(playerKey).progression)
    };
  }

  const state = fallbackState();
  return state.profiles.get(playerKey) || defaultProfile(playerKey);
}

async function upsertProfile(env, profile) {
  const nextProfile = serializeProfile(profile);
  const db = getDb(env);
  const timestamp = new Date().toISOString();

  if (db) {
    await ensureSchema(db);
    await db
      .prepare(
        `
          INSERT INTO player_profiles (
            player_key, display_name, cosmetics_json, unlocked_cosmetics_json, loadouts_json,
            equipped_loadout, achievements_json, progression_json, created_at, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(player_key) DO UPDATE SET
            display_name = excluded.display_name,
            cosmetics_json = excluded.cosmetics_json,
            unlocked_cosmetics_json = excluded.unlocked_cosmetics_json,
            loadouts_json = excluded.loadouts_json,
            equipped_loadout = excluded.equipped_loadout,
            achievements_json = excluded.achievements_json,
            progression_json = excluded.progression_json,
            updated_at = excluded.updated_at
        `
      )
      .bind(
        nextProfile.playerKey,
        nextProfile.displayName,
        JSON.stringify(nextProfile.cosmeticsInventory),
        JSON.stringify(nextProfile.unlockedCosmetics),
        JSON.stringify(nextProfile.loadouts),
        nextProfile.equippedLoadout,
        JSON.stringify(nextProfile.achievements),
        JSON.stringify(nextProfile.progression),
        timestamp,
        timestamp
      )
      .run();

    return nextProfile;
  }

  fallbackState().profiles.set(nextProfile.playerKey, nextProfile);
  return nextProfile;
}

async function updateProfile(env, playerKey, body) {
  const current = await readProfile(env, playerKey);
  const displayName = sanitizeString(body?.displayName, {
    maxLength: MAX_PROFILE_TEXT_LENGTH,
    fallback: current.displayName || "Guest"
  });

  const nextProfile = {
    ...current,
    displayName
  };

  if (Array.isArray(body?.unlockedCosmetics)) {
    nextProfile.unlockedCosmetics = Array.from(
      new Set(
        body.unlockedCosmetics
          .map((entry) => sanitizeString(entry, { maxLength: 48, fallback: "", allowEmpty: true }))
          .filter(Boolean)
      )
    );
  }

  if (Array.isArray(body?.cosmeticsInventory)) {
    nextProfile.cosmeticsInventory = Array.from(
      new Set(
        body.cosmeticsInventory
          .map((entry) => sanitizeString(entry, { maxLength: 48, fallback: "", allowEmpty: true }))
          .filter(Boolean)
      )
    );
  }

  if (body?.loadouts && typeof body.loadouts === "object" && !Array.isArray(body.loadouts)) {
    const nextLoadouts = {};
    for (const [key, value] of Object.entries(body.loadouts)) {
      const safeKey = sanitizeString(key, { maxLength: 48, fallback: "", allowEmpty: true });
      if (!safeKey || typeof value !== "string") {
        continue;
      }
      nextLoadouts[safeKey] = value.slice(0, 2000);
    }
    nextProfile.loadouts = nextLoadouts;
  }

  if (typeof body?.equippedLoadout === "string") {
    nextProfile.equippedLoadout = sanitizeString(body.equippedLoadout, {
      maxLength: 48,
      fallback: nextProfile.equippedLoadout || "starter"
    });
  }

  return upsertProfile(env, nextProfile);
}

function buildSessionPayload(profile) {
  return {
    ok: true,
    loggedIn: false,
    playerName: profile.displayName,
    playerKey: profile.playerKey,
    profile,
    capabilities: {
      memoryWallUpload: true,
      leaderboardPosting: true,
      challengePosting: true,
      chatroom: true,
      publicBmoChat: true,
      schoolSafeCatalog: true,
      cosmetics: true,
      missionControl: true,
      continuityRead: true
    }
  };
}

function normalizeContinuitySnapshot(entry) {
  const surface = sanitizeContinuitySurface(entry?.surface);
  return {
    surface,
    label: sanitizeString(entry?.label, {
      maxLength: MAX_CONTINUITY_LABEL_LENGTH,
      fallback: surface.charAt(0).toUpperCase() + surface.slice(1)
    }),
    status: sanitizeContinuityStatus(entry?.status),
    summary: sanitizeString(entry?.summary, {
      maxLength: MAX_CONTINUITY_SUMMARY_LENGTH,
      fallback: "No continuity summary has been published yet."
    }),
    details: sanitizeString(entry?.details, {
      maxLength: MAX_CONTINUITY_DETAILS_LENGTH,
      fallback: "",
      allowEmpty: true
    }),
    branch: sanitizeString(entry?.branch, {
      maxLength: 64,
      fallback: "",
      allowEmpty: true
    }),
    commit: sanitizeString(entry?.commit, {
      maxLength: 64,
      fallback: "",
      allowEmpty: true
    }),
    sourceUrl: sanitizeOptionalUrl(entry?.sourceUrl),
    payload: entry?.payload && typeof entry.payload === "object" ? entry.payload : {},
    updatedAt:
      typeof entry?.updatedAt === "string" && entry.updatedAt.trim()
        ? entry.updatedAt
        : new Date().toISOString()
  };
}

function readContinuityFallbackSnapshots() {
  const entries = Array.from(fallbackState().continuitySnapshots.values()).map((entry) =>
    normalizeContinuitySnapshot(entry)
  );

  entries.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  return entries;
}

export async function listContinuitySnapshots(env) {
  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    const { results = [] } = await db
      .prepare(
        `
          SELECT surface, label, status, summary, details, branch, commit_sha, source_url, payload_json, updated_at
          FROM continuity_snapshots
          ORDER BY updated_at DESC
        `
      )
      .all();

    return results.map((entry) =>
      normalizeContinuitySnapshot({
        surface: entry.surface,
        label: entry.label,
        status: entry.status,
        summary: entry.summary,
        details: entry.details,
        branch: entry.branch,
        commit: entry.commit_sha,
        sourceUrl: entry.source_url,
        payload: parseJsonRecord(entry.payload_json, {}),
        updatedAt: entry.updated_at
      })
    );
  }

  return readContinuityFallbackSnapshots();
}

export function buildContinuityDigest(snapshots) {
  const normalized = Array.isArray(snapshots) ? snapshots.map(normalizeContinuitySnapshot) : [];
  if (normalized.length === 0) {
    return "No repo or machine continuity snapshots have been published yet.";
  }

  return normalized
    .slice(0, 4)
    .map((entry) => {
      const extras = [entry.branch, entry.commit ? entry.commit.slice(0, 7) : ""].filter(Boolean).join(" @ ");
      return `${entry.label}: ${entry.status.toUpperCase()} - ${entry.summary}${extras ? ` (${extras})` : ""}`;
    })
    .join("\n");
}

async function upsertContinuitySnapshot(env, request, body) {
  const expectedToken = sanitizeString(env?.CONTINUITY_WRITE_TOKEN, {
    maxLength: 256,
    fallback: "",
    allowEmpty: true
  });
  const authHeader = request.headers.get("authorization") || "";
  const receivedToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (!expectedToken || receivedToken !== expectedToken) {
    throw new Error("Continuity write token is missing or invalid.");
  }

  const snapshot = normalizeContinuitySnapshot(body);
  const db = getDb(env);

  if (db) {
    await ensureSchema(db);
    await db
      .prepare(
        `
          INSERT INTO continuity_snapshots (
            surface, label, status, summary, details, branch, commit_sha, source_url, payload_json, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(surface) DO UPDATE SET
            label = excluded.label,
            status = excluded.status,
            summary = excluded.summary,
            details = excluded.details,
            branch = excluded.branch,
            commit_sha = excluded.commit_sha,
            source_url = excluded.source_url,
            payload_json = excluded.payload_json,
            updated_at = excluded.updated_at
        `
      )
      .bind(
        snapshot.surface,
        snapshot.label,
        snapshot.status,
        snapshot.summary,
        snapshot.details,
        snapshot.branch || null,
        snapshot.commit || null,
        snapshot.sourceUrl,
        JSON.stringify(snapshot.payload),
        snapshot.updatedAt
      )
      .run();
  } else {
    fallbackState().continuitySnapshots.set(snapshot.surface, snapshot);
  }

  return snapshot;
}

async function listWallPosts(env, limit) {
  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    const response = await db
      .prepare(
        `
          SELECT id, title, note, author, image_data_url, created_at, source
          FROM pixel_wall_posts
          ORDER BY created_at DESC
          LIMIT ?
        `
      )
      .bind(limit)
      .all();

    return (response.results || []).map((row) => ({
      id: row.id,
      title: row.title,
      note: row.note,
      author: row.author,
      imageDataUrl: row.image_data_url,
      createdAt: row.created_at,
      source: row.source
    }));
  }

  return fallbackState().wallPosts.slice(0, limit);
}

async function createWallPost(env, body) {
  const author = sanitizeString(body?.author ?? body?.name, {
    maxLength: MAX_NAME_LENGTH,
    fallback: "Guest"
  });
  const title = sanitizeString(body?.title, {
    maxLength: MAX_TITLE_LENGTH,
    fallback: "Untitled pixel"
  });
  const note = sanitizeString(body?.note ?? body?.caption, {
    maxLength: MAX_NOTE_LENGTH,
    fallback: "",
    allowEmpty: true
  });
  const imageDataUrl = body?.imageDataUrl ?? body?.image ?? body?.pngDataUrl;

  if (!isPngDataUrl(imageDataUrl) || imageDataUrl.length > MAX_PIXEL_DATA_URL_LENGTH) {
    throw new Error("Pixel uploads must be PNG data URLs under 350KB.");
  }

  const post = {
    id: createId("wall"),
    title,
    note,
    author,
    imageDataUrl,
    createdAt: new Date().toISOString(),
    source: sanitizeString(body?.source, {
      maxLength: 24,
      fallback: "pixel-studio"
    })
  };

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    await db
      .prepare(
        `
          INSERT INTO pixel_wall_posts (id, title, note, author, image_data_url, created_at, source)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `
      )
      .bind(post.id, post.title, post.note, post.author, post.imageDataUrl, post.createdAt, post.source)
      .run();
    return post;
  }

  fallbackState().wallPosts.unshift(post);
  fallbackState().wallPosts = fallbackState().wallPosts.slice(0, 50);
  return post;
}

function normalizeRun(row) {
  return {
    id: row.id,
    game: row.game,
    mode: row.mode,
    playerName: row.player_name ?? row.playerName,
    playerKey: row.player_key ?? row.playerKey,
    score: row.score,
    validationStatus: row.validation_status ?? row.validationStatus,
    suspiciousFlags: parseJsonRecord(row.suspicious_flags_json ?? row.suspiciousFlags, []),
    payload: parseJsonRecord(row.payload_json ?? row.payload, {}),
    proofRef: row.proof_ref ?? row.proofRef ?? null,
    createdAt: row.created_at ?? row.createdAt
  };
}

async function createRun(env, request, body) {
  const game = getGameCatalogEntry(
    sanitizeString(body?.game, {
      maxLength: 48,
      fallback: ""
    })
  );
  const { playerKey } = extractPlayerKey(request, body);
  const profile = await readProfile(env, playerKey);
  const mode = normalizeMode(body?.mode, game);
  const score = sanitizeScore(body?.score);
  const payload = body?.payload && typeof body.payload === "object" ? body.payload : {};
  const proofRef = sanitizeString(body?.proofRef, {
    maxLength: 120,
    fallback: "",
    allowEmpty: true
  });
  const validated = validateScorePayload(game, score, {
    ...payload,
    durationMs: body?.durationMs ?? payload.durationMs,
    gatesCleared: body?.gatesCleared ?? payload.gatesCleared,
    taps: body?.taps ?? payload.taps
  });

  if (!game) {
    throw new Error("Unknown game.");
  }

  if (score <= 0) {
    throw new Error("Scores must be greater than zero.");
  }

  const createdAt = new Date().toISOString();
  const run = {
    id: createId("run"),
    game: game.slug,
    mode,
    leaderboardWindow: "all-time",
    playerName: sanitizeString(body?.name ?? body?.playerName ?? profile.displayName, {
      maxLength: MAX_NAME_LENGTH,
      fallback: profile.displayName || "Guest"
    }),
    playerKey,
    score,
    payload,
    validationStatus: validated.accepted ? "accepted" : "flagged",
    suspiciousFlags: validated.flags,
    proofRef: proofRef || null,
    createdAt
  };

  const nextProfile = {
    ...profile,
    displayName: run.playerName,
    progression: {
      totalRuns: Number(profile.progression?.totalRuns || 0) + 1,
      totalScore: Number(profile.progression?.totalScore || 0) + run.score,
      favoriteGame: game.slug
    }
  };
  await upsertProfile(env, nextProfile);

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    await db
      .prepare(
        `
          INSERT INTO game_runs (
            id, game, mode, leaderboard_window, player_name, player_key, score,
            payload_json, validation_status, suspicious_flags_json, proof_ref, created_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
      )
      .bind(
        run.id,
        run.game,
        run.mode,
        run.leaderboardWindow,
        run.playerName,
        run.playerKey,
        run.score,
        JSON.stringify(run.payload),
        run.validationStatus,
        JSON.stringify(run.suspiciousFlags),
        run.proofRef,
        run.createdAt
      )
      .run();
    return run;
  }

  fallbackState().runs.push(run);
  return run;
}

function reduceLeaderboardEntries(runs, limit) {
  const seen = new Set();
  const entries = [];

  for (const run of runs) {
    if (run.validationStatus !== "accepted") {
      continue;
    }

    const key = `${run.playerKey}:${run.mode}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    entries.push({
      id: run.id,
      game: run.game,
      mode: run.mode,
      playerName: run.playerName,
      playerKey: run.playerKey,
      score: run.score,
      validationStatus: run.validationStatus,
      proofRef: run.proofRef,
      createdAt: run.createdAt
    });

    if (entries.length >= limit) {
      break;
    }
  }

  return entries;
}

async function listRunsForGame(env, { game, mode, window, limit }) {
  const normalizedGame = getGameCatalogEntry(game);
  if (!normalizedGame) {
    return [];
  }

  const normalizedMode = normalizeMode(mode, normalizedGame);
  const normalizedWindow = sanitizeLeaderboardWindow(window);
  const windowStart = startOfLeaderboardWindow(normalizedWindow);
  const db = getDb(env);

  if (db) {
    await ensureSchema(db);
    let sql = `
      SELECT id, game, mode, player_name, player_key, score, payload_json, validation_status,
             suspicious_flags_json, proof_ref, created_at
      FROM game_runs
      WHERE game = ? AND mode = ?
    `;
    const bindings = [normalizedGame.slug, normalizedMode];

    if (windowStart) {
      sql += " AND created_at >= ?";
      bindings.push(windowStart);
    }

    sql += " ORDER BY score DESC, created_at ASC LIMIT ?";
    bindings.push(Math.max(limit * 6, 100));

    const response = await db.prepare(sql).bind(...bindings).all();
    return (response.results || []).map(normalizeRun);
  }

  return fallbackState().runs
    .filter((run) => run.game === normalizedGame.slug && run.mode === normalizedMode)
    .filter((run) => (!windowStart ? true : run.createdAt >= windowStart))
    .sort((left, right) => right.score - left.score || left.createdAt.localeCompare(right.createdAt));
}

async function listLeaderboards(env, { game, mode, window, limit }) {
  const normalizedGame = getGameCatalogEntry(game);
  if (!normalizedGame) {
    throw new Error("Unknown game.");
  }

  const targetModes = mode ? [normalizeMode(mode, normalizedGame)] : normalizedGame.competition.modes;
  const leaderboardsByMode = {};

  for (const targetMode of targetModes) {
    const runs = await listRunsForGame(env, {
      game: normalizedGame.slug,
      mode: targetMode,
      window,
      limit
    });
    leaderboardsByMode[targetMode] = reduceLeaderboardEntries(runs, limit);
  }

  const defaultMode = targetModes[0];
  return {
    ok: true,
    game: normalizedGame.slug,
    mode: defaultMode,
    window: sanitizeLeaderboardWindow(window),
    entries: leaderboardsByMode[defaultMode] || [],
    leaderboardsByMode
  };
}

async function listScores(env, { game, limit }) {
  if (game) {
    const leaderboard = await listLeaderboards(env, {
      game,
      mode: null,
      window: "all-time",
      limit
    });
    return {
      entries: leaderboard.entries,
      leaderboards: {}
    };
  }

  const leaderboards = {};
  for (const gameEntry of GAME_CATALOG) {
    const leaderboard = await listLeaderboards(env, {
      game: gameEntry.slug,
      mode: null,
      window: "all-time",
      limit
    });
    leaderboards[gameEntry.slug] = leaderboard.entries;
  }

  return {
    entries: [],
    leaderboards
  };
}

async function listChatroomMessages(env, { room, limit }) {
  const normalizedRoom = sanitizeRoom(room);
  const db = getDb(env);

  if (db) {
    await ensureSchema(db);
    const response = await db
      .prepare(
        `
          SELECT id, room, author, message, created_at
          FROM chatroom_messages
          WHERE room = ?
          ORDER BY created_at DESC
          LIMIT ?
        `
      )
      .bind(normalizedRoom, limit)
      .all();

    return (response.results || [])
      .map((row) => ({
        id: row.id,
        room: row.room,
        author: row.author,
        message: row.message,
        createdAt: row.created_at
      }))
      .reverse();
  }

  return fallbackState()
    .chatroomMessages.filter((entry) => entry.room === normalizedRoom)
    .slice(-limit);
}

async function createChatroomMessage(env, body) {
  const room = sanitizeRoom(body?.room);
  const author = sanitizeString(body?.author ?? body?.name, {
    maxLength: MAX_NAME_LENGTH,
    fallback: "Guest"
  });
  const message = sanitizeString(body?.message ?? body?.text, {
    maxLength: MAX_CHAT_MESSAGE_LENGTH,
    fallback: ""
  });

  if (!message) {
    throw new Error("Chat messages cannot be empty.");
  }

  const entry = {
    id: createId("chat"),
    room,
    author,
    message,
    createdAt: new Date().toISOString()
  };

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    await db
      .prepare(
        `
          INSERT INTO chatroom_messages (id, room, author, message, created_at)
          VALUES (?, ?, ?, ?, ?)
        `
      )
      .bind(entry.id, entry.room, entry.author, entry.message, entry.createdAt)
      .run();
    return entry;
  }

  fallbackState().chatroomMessages.push(entry);
  fallbackState().chatroomMessages = fallbackState().chatroomMessages.slice(-100);
  return entry;
}

async function readAllRuns(env, limit = 400) {
  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    const response = await db
      .prepare(
        `
          SELECT id, game, mode, player_name, player_key, score, payload_json, validation_status,
                 suspicious_flags_json, proof_ref, created_at
          FROM game_runs
          ORDER BY created_at DESC
          LIMIT ?
        `
      )
      .bind(limit)
      .all();
    return (response.results || []).map(normalizeRun);
  }

  return fallbackState().runs.slice(-limit);
}

async function listCatalog(env) {
  const runs = await readAllRuns(env, 600);
  const counts = new Map();

  for (const run of runs) {
    counts.set(run.game, Number(counts.get(run.game) || 0) + 1);
  }

  const popular = [...GAME_CATALOG]
    .sort((left, right) => Number(counts.get(right.slug) || 0) - Number(counts.get(left.slug) || 0))
    .slice(0, 8);
  const recent = [...GAME_CATALOG].sort((left, right) => left.name.localeCompare(right.name)).slice(0, 8);

  return {
    ok: true,
    games: GAME_CATALOG,
    featured: GAME_CATALOG.filter((game) => game.featured),
    categories: getCatalogCategories(),
    schoolSafe: GAME_CATALOG.filter((game) => game.schoolSafe),
    popular,
    recent
  };
}

async function listChallenges(env, { game, state, playerKey, limit }) {
  const normalizedGame = sanitizeString(game, {
    maxLength: 48,
    fallback: "",
    allowEmpty: true
  });
  const normalizedState = sanitizeString(state, {
    maxLength: 16,
    fallback: "",
    allowEmpty: true
  });
  const normalizedPlayerKey = sanitizeString(playerKey, {
    maxLength: 80,
    fallback: "",
    allowEmpty: true
  });
  const db = getDb(env);

  if (db) {
    await ensureSchema(db);
    const response = await db
      .prepare(
        `
          SELECT id, game, mode, challenger_key, challenger_name, target_key, target_name, score_to_beat,
                 state, winner_key, winner_name, expires_at, created_at, updated_at
          FROM game_challenges
          ORDER BY updated_at DESC
          LIMIT ?
        `
      )
      .bind(Math.max(limit * 4, 80))
      .all();

    return (response.results || [])
      .map((row) => ({
        id: row.id,
        game: row.game,
        mode: row.mode,
        challengerKey: row.challenger_key,
        challengerName: row.challenger_name,
        targetKey: row.target_key || null,
        targetName: row.target_name || null,
        scoreToBeat: row.score_to_beat,
        state: row.state,
        winnerKey: row.winner_key || null,
        winnerName: row.winner_name || null,
        expiresAt: row.expires_at || null,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }))
      .filter((challenge) => (!normalizedGame ? true : challenge.game === normalizedGame))
      .filter((challenge) => (!normalizedState ? true : challenge.state === normalizedState))
      .filter((challenge) =>
        !normalizedPlayerKey
          ? true
          : challenge.challengerKey === normalizedPlayerKey || challenge.targetKey === normalizedPlayerKey
      )
      .slice(0, limit);
  }

  return fallbackState().challenges
    .filter((challenge) => (!normalizedGame ? true : challenge.game === normalizedGame))
    .filter((challenge) => (!normalizedState ? true : challenge.state === normalizedState))
    .filter((challenge) =>
      !normalizedPlayerKey
        ? true
        : challenge.challengerKey === normalizedPlayerKey || challenge.targetKey === normalizedPlayerKey
    )
    .slice(0, limit);
}

async function createChallenge(env, request, body) {
  const game = getGameCatalogEntry(
    sanitizeString(body?.game, {
      maxLength: 48,
      fallback: ""
    })
  );
  if (!game) {
    throw new Error("Unknown game.");
  }

  const { playerKey } = extractPlayerKey(request, body);
  const challengerProfile = await readProfile(env, playerKey);
  const mode = normalizeMode(body?.mode, game);
  const scoreToBeat = sanitizeScore(body?.scoreToBeat ?? body?.score);
  const targetKey = sanitizeString(body?.targetKey, {
    maxLength: 80,
    fallback: "",
    allowEmpty: true
  });
  const targetName = sanitizeString(body?.targetName, {
    maxLength: MAX_NAME_LENGTH,
    fallback: "",
    allowEmpty: true
  });

  if (scoreToBeat <= 0) {
    throw new Error("Challenges need a score to beat.");
  }

  const challenge = {
    id: createId("challenge"),
    game: game.slug,
    mode,
    challengerKey: challengerProfile.playerKey,
    challengerName: challengerProfile.displayName,
    targetKey: targetKey || null,
    targetName: targetName || null,
    scoreToBeat,
    state: "open",
    winnerKey: null,
    winnerName: null,
    expiresAt: body?.expiresAt || null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    await db
      .prepare(
        `
          INSERT INTO game_challenges (
            id, game, mode, challenger_key, challenger_name, target_key, target_name, score_to_beat,
            state, winner_key, winner_name, expires_at, created_at, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
      )
      .bind(
        challenge.id,
        challenge.game,
        challenge.mode,
        challenge.challengerKey,
        challenge.challengerName,
        challenge.targetKey,
        challenge.targetName,
        challenge.scoreToBeat,
        challenge.state,
        challenge.winnerKey,
        challenge.winnerName,
        challenge.expiresAt,
        challenge.createdAt,
        challenge.updatedAt
      )
      .run();
    return challenge;
  }

  fallbackState().challenges.unshift(challenge);
  return challenge;
}

async function readChallenge(env, challengeId) {
  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    const row = await db
      .prepare(
        `
          SELECT id, game, mode, challenger_key, challenger_name, target_key, target_name, score_to_beat,
                 state, winner_key, winner_name, expires_at, created_at, updated_at
          FROM game_challenges
          WHERE id = ?
          LIMIT 1
        `
      )
      .bind(challengeId)
      .first();

    return row
      ? {
          id: row.id,
          game: row.game,
          mode: row.mode,
          challengerKey: row.challenger_key,
          challengerName: row.challenger_name,
          targetKey: row.target_key || null,
          targetName: row.target_name || null,
          scoreToBeat: row.score_to_beat,
          state: row.state,
          winnerKey: row.winner_key || null,
          winnerName: row.winner_name || null,
          expiresAt: row.expires_at || null,
          createdAt: row.created_at,
          updatedAt: row.updated_at
        }
      : null;
  }

  return fallbackState().challenges.find((challenge) => challenge.id === challengeId) || null;
}

async function saveChallenge(env, challenge) {
  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    await db
      .prepare(
        `
          UPDATE game_challenges
          SET state = ?, winner_key = ?, winner_name = ?, updated_at = ?
          WHERE id = ?
        `
      )
      .bind(challenge.state, challenge.winnerKey, challenge.winnerName, challenge.updatedAt, challenge.id)
      .run();
    return challenge;
  }

  const state = fallbackState();
  state.challenges = state.challenges.map((entry) => (entry.id === challenge.id ? challenge : entry));
  return challenge;
}

async function claimChallenge(env, request, challengeId, body) {
  const challenge = await readChallenge(env, challengeId);
  if (!challenge) {
    throw new Error("Challenge not found.");
  }

  if (challenge.state !== "open") {
    return challenge;
  }

  const { playerKey } = extractPlayerKey(request, body);
  const playerProfile = await readProfile(env, playerKey);
  if (challenge.targetKey && challenge.targetKey !== playerKey) {
    throw new Error("This challenge is assigned to a different player.");
  }

  const leaderboard = await listLeaderboards(env, {
    game: challenge.game,
    mode: challenge.mode,
    window: "all-time",
    limit: 25
  });
  const playerEntry = (leaderboard.entries || []).find((entry) => entry.playerKey === playerKey);

  if (playerEntry && playerEntry.score >= challenge.scoreToBeat) {
    const nextChallenge = {
      ...challenge,
      state: "won",
      winnerKey: playerKey,
      winnerName: playerProfile.displayName,
      updatedAt: new Date().toISOString()
    };
    return saveChallenge(env, nextChallenge);
  }

  return challenge;
}

async function parseJsonBody(request) {
  try {
    return await request.json();
  } catch {
    throw new Error("Request body must be valid JSON.");
  }
}

function methodNotAllowed(methods) {
  return new Response(null, {
    status: 405,
    headers: {
      allow: methods.join(", "),
      "cache-control": "no-store"
    }
  });
}

function notFound() {
  return json(
    {
      ok: false,
      error: "Unknown Prismtek API route."
    },
    404
  );
}

function responseHeaders(setCookie) {
  return setCookie ? { "set-cookie": setCookie } : {};
}

export async function handlePrismtekApi(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        allow: "GET, POST, OPTIONS",
        "cache-control": "no-store"
      }
    });
  }

  const url = new URL(request.url);
  const parts = url.pathname.replace(/^\/+|\/+$/g, "").split("/");
  const apiParts = parts[0] === "wp-json" ? parts.slice(1) : parts;

  if (apiParts.length === 0) {
    return json(
      {
        ok: true,
        namespace: "prismtek/v1",
        endpoints: [
          "/wp-json/prismtek/v1/session",
          "/wp-json/prismtek/v1/profile",
          "/wp-json/prismtek/v1/catalog",
          "/wp-json/prismtek/v1/leaderboards",
          "/wp-json/prismtek/v1/challenges",
          "/wp-json/prismtek/v1/continuity",
          "/wp-json/prismtek/v1/pixel-wall",
          "/wp-json/prismtek/v1/scores",
          "/wp-json/prismtek/v1/chatroom"
        ]
      },
      200
    );
  }

  if (apiParts[0] !== "prismtek" || apiParts[1] !== "v1") {
    return proxyToApp(request, {
      env,
      jsonFallback: {
        statusCode: 410,
        retired: true,
        message: "The old WordPress JSON surface has been retired."
      }
    });
  }

  const resource = apiParts[2] || "";
  const resourceId = apiParts[3] || "";
  const resourceAction = apiParts[4] || "";

  try {
    switch (resource) {
      case "session": {
        if (request.method !== "GET") {
          return methodNotAllowed(["GET", "OPTIONS"]);
        }

        const { playerKey, setCookie } = extractPlayerKey(request);
        const profile = await upsertProfile(env, await readProfile(env, playerKey));
        return json(buildSessionPayload(profile), 200, responseHeaders(setCookie));
      }
      case "profile": {
        const { playerKey, setCookie } = extractPlayerKey(request);
        if (request.method === "GET") {
          const profile = await upsertProfile(env, await readProfile(env, playerKey));
          return json({ ok: true, profile }, 200, responseHeaders(setCookie));
        }

        if (request.method === "POST") {
          const body = await parseJsonBody(request);
          const profile = await updateProfile(env, playerKey, body);
          return json({ ok: true, profile }, 200, responseHeaders(setCookie));
        }

        return methodNotAllowed(["GET", "POST", "OPTIONS"]);
      }
      case "catalog": {
        if (request.method !== "GET") {
          return methodNotAllowed(["GET", "OPTIONS"]);
        }

        return json(await listCatalog(env), 200);
      }
      case "leaderboards": {
        if (request.method !== "GET") {
          return methodNotAllowed(["GET", "OPTIONS"]);
        }

        const limit = sanitizeLimit(url.searchParams.get("limit"), 10, 25);
        const game = url.searchParams.get("game");
        const mode = url.searchParams.get("mode");
        const window = url.searchParams.get("window");
        return json(await listLeaderboards(env, { game, mode, window, limit }), 200);
      }
      case "challenges": {
        const { playerKey, setCookie } = extractPlayerKey(request);
        if (request.method === "GET") {
          const limit = sanitizeLimit(url.searchParams.get("limit"), 12, 40);
          const game = url.searchParams.get("game");
          const state = url.searchParams.get("state");
          const player = url.searchParams.get("playerKey") || playerKey;
          const challenges = await listChallenges(env, {
            game,
            state,
            playerKey: player,
            limit
          });
          return json({ ok: true, challenges }, 200, responseHeaders(setCookie));
        }

        if (request.method === "POST" && resourceId && resourceAction === "claim") {
          const body = await parseJsonBody(request);
          const challenge = await claimChallenge(env, request, resourceId, body);
          return json({ ok: true, challenge }, 200, responseHeaders(setCookie));
        }

        if (request.method === "POST") {
          const body = await parseJsonBody(request);
          const challenge = await createChallenge(env, request, body);
          return json({ ok: true, challenge }, 201, responseHeaders(setCookie));
        }

        return methodNotAllowed(["GET", "POST", "OPTIONS"]);
      }
      case "continuity": {
        if (request.method === "GET") {
          return json(
            {
              ok: true,
              snapshots: await listContinuitySnapshots(env)
            },
            200
          );
        }

        if (request.method === "POST") {
          const body = await parseJsonBody(request);
          const snapshot = await upsertContinuitySnapshot(env, request, body);
          return json({ ok: true, snapshot }, 201);
        }

        return methodNotAllowed(["GET", "POST", "OPTIONS"]);
      }
      case "pixel-wall": {
        if (request.method === "GET") {
          const limit = sanitizeLimit(url.searchParams.get("limit"));
          const posts = await listWallPosts(env, limit);
          return json(
            {
              ok: true,
              posts,
              items: posts,
              total: posts.length
            },
            200
          );
        }

        if (request.method === "POST") {
          const body = await parseJsonBody(request);
          const post = await createWallPost(env, body);
          return json({ ok: true, post }, 201);
        }

        return methodNotAllowed(["GET", "POST", "OPTIONS"]);
      }
      case "scores": {
        const { setCookie } = extractPlayerKey(request);
        if (request.method === "GET") {
          const limit = sanitizeLimit(url.searchParams.get("limit"), 10, 25);
          const game = url.searchParams.get("game");
          const payload = await listScores(env, { game, limit });
          return json({ ok: true, ...payload }, 200, responseHeaders(setCookie));
        }

        if (request.method === "POST") {
          const body = await parseJsonBody(request);
          const entry = await createRun(env, request, body);
          return json({ ok: true, entry }, 201, responseHeaders(setCookie));
        }

        return methodNotAllowed(["GET", "POST", "OPTIONS"]);
      }
      case "chatroom": {
        if (request.method === "GET") {
          const limit = sanitizeLimit(url.searchParams.get("limit"), 25, 60);
          const room = url.searchParams.get("room");
          const messages = await listChatroomMessages(env, { room, limit });
          return json(
            {
              ok: true,
              room: sanitizeRoom(room),
              messages
            },
            200
          );
        }

        if (request.method === "POST") {
          const body = await parseJsonBody(request);
          const message = await createChatroomMessage(env, body);
          return json({ ok: true, message }, 201);
        }

        return methodNotAllowed(["GET", "POST", "OPTIONS"]);
      }
      default:
        return notFound();
    }
  } catch (error) {
    return json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Prismtek API request failed."
      },
      400
    );
  }
}
