import { json, proxyToApp } from "./legacy-origin.js";
import { relayContactMessage } from "./agentmail.js";
import {
  GAME_CATALOG,
  getCatalogCategories,
  getGameCatalogEntry,
  normalizeMode,
  sanitizeLeaderboardWindow,
  startOfLeaderboardWindow,
  validateScorePayload
} from "./game-platform-config.js";
import {
  ACTIVE_ARCADE_GAME_IDS,
  cleanDisplayNameInput,
  computeCanonicalScore,
  describeArcadeRun,
  getDailyChallenge,
  getFeaturedChallenge,
  normalizeArcadeMode,
  normalizeDisplayNameCandidate,
  validateArcadeSubmission
} from "./arcade-shared.js";
import {
  claimPixelSnakeRankedSummary,
  getPixelSnakeLiveMode,
  pixelSnakeStatsEqual,
  proxyPixelSnakeSocketUpgrade,
  readPixelSnakeMatchSummary,
  reservePixelSnakeLiveRoom,
  validatePixelSnakeSocketUpgrade
} from "./pixel-snake-live.js";
import {
  PIXEL_SNAKE_DEFAULT_SURFACED_MODE,
  PIXEL_SNAKE_MODE_LIVE_RANKED,
  ensurePixelSnakeLiveSchema
} from "./pixel-snake-live-shared.js";

const FALLBACK_STATE_KEY = "__PRISMTEK_SITE_STATE__";
const PLAYER_COOKIE_KEY = "prismtek_player_key";
const ACCOUNT_SESSION_COOKIE_KEY = "prismtek_account_session";
const MAX_PIXEL_DATA_URL_LENGTH = 350000;
const MAX_NOTE_LENGTH = 240;
const MAX_NAME_LENGTH = 40;
const MAX_TITLE_LENGTH = 80;
const MAX_CHAT_MESSAGE_LENGTH = 320;
const MAX_ROOM_LENGTH = 32;
const MAX_PROFILE_TEXT_LENGTH = 64;
const MAX_CONTACT_MESSAGE_LENGTH = 2400;
const MAX_CONTACT_SUBJECT_LENGTH = 120;
const MAX_CONTACT_EMAIL_LENGTH = 120;
const MAX_SITE_BUILDER_JSON_LENGTH = 32000;
const MAX_ACCOUNT_PASSWORD_LENGTH = 160;
const MAX_BOOTSTRAP_TOKEN_LENGTH = 200;
const MAX_CONTINUITY_SUMMARY_LENGTH = 220;
const MAX_CONTINUITY_LABEL_LENGTH = 40;
const MAX_CONTINUITY_DETAILS_LENGTH = 240;
const PUBLIC_SITE_BUILDER_KEY = "public-site";
const DEFAULT_LIMIT = 20;
const ACCOUNT_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
export const ACCOUNT_PBKDF2_ITERATIONS = 100000;
const CONTINUITY_SURFACES = ["repo", "macbook", "website", "openclaw", "codex"];
const CONTINUITY_STATUSES = ["ok", "warn", "error", "stale"];
const ARCADE_RUN_SOURCE = "arcade-react-v1";
const ARCADE_RATE_LIMIT_WINDOW_MS = 60_000;
const ARCADE_RATE_LIMIT_MAX = 20;
const schemaReadyByDb = new WeakSet();
const schemaBootstrapByDb = new WeakMap();

function fallbackState() {
  if (!globalThis[FALLBACK_STATE_KEY]) {
    globalThis[FALLBACK_STATE_KEY] = {
      wallPosts: [],
      runs: [],
      chatroomMessages: [],
      profiles: new Map(),
      challenges: [],
      continuitySnapshots: new Map(),
      contactMessages: [],
      siteBuilderDrafts: new Map(),
      accounts: [],
      accountSessions: new Map()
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

function sanitizeEmail(value) {
  const normalized = sanitizeString(value, {
    maxLength: MAX_CONTACT_EMAIL_LENGTH,
    fallback: "",
    allowEmpty: true
  }).toLowerCase();

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ? normalized : "";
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

async function ensureTableColumn(db, tableName, columnName, definition) {
  const response = await db.prepare(`PRAGMA table_info(${tableName})`).all();
  const columns = Array.isArray(response?.results) ? response.results : [];
  if (columns.some((column) => column.name === columnName)) {
    return;
  }

  await execSql(db, `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
}

export async function ensureSchema(db) {
  if (!db) {
    return;
  }

  if (schemaReadyByDb.has(db)) {
    return;
  }

  const inFlight = schemaBootstrapByDb.get(db);
  if (inFlight) {
    await inFlight;
    return;
  }

  const bootstrap = (async () => {
    const statements = [
      `
        CREATE TABLE IF NOT EXISTS pixel_wall_posts (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          note TEXT NOT NULL,
          author TEXT NOT NULL,
          player_key TEXT,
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
          player_key TEXT,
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
        CREATE TABLE IF NOT EXISTS accounts (
          account_id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          display_name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          password_salt TEXT NOT NULL,
          role TEXT NOT NULL,
          player_key TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS account_sessions (
          session_token TEXT PRIMARY KEY,
          account_id TEXT NOT NULL,
          created_at TEXT NOT NULL,
          expires_at TEXT NOT NULL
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
      `
        CREATE TABLE IF NOT EXISTS contact_messages (
          id TEXT PRIMARY KEY,
          sender_name TEXT NOT NULL,
          sender_email TEXT NOT NULL,
          subject TEXT NOT NULL,
          message TEXT NOT NULL,
          delivery_json TEXT NOT NULL,
          source TEXT NOT NULL,
          created_at TEXT NOT NULL
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS site_builder_drafts (
          player_key TEXT PRIMARY KEY,
          draft_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )
      `,
      "CREATE INDEX IF NOT EXISTS idx_pixel_wall_posts_created_at ON pixel_wall_posts (created_at DESC)",
      "CREATE INDEX IF NOT EXISTS idx_game_runs_game_mode_score ON game_runs (game, mode, score DESC, created_at ASC)",
      "CREATE INDEX IF NOT EXISTS idx_game_runs_created_at ON game_runs (created_at DESC)",
      "CREATE INDEX IF NOT EXISTS idx_chatroom_messages_room_created_at ON chatroom_messages (room, created_at DESC)",
      "CREATE INDEX IF NOT EXISTS idx_accounts_email ON accounts (email)",
      "CREATE INDEX IF NOT EXISTS idx_account_sessions_account_id ON account_sessions (account_id)",
      "CREATE INDEX IF NOT EXISTS idx_account_sessions_expires_at ON account_sessions (expires_at DESC)",
      "CREATE INDEX IF NOT EXISTS idx_game_challenges_game_state ON game_challenges (game, state, updated_at DESC)",
      "CREATE INDEX IF NOT EXISTS idx_continuity_snapshots_updated_at ON continuity_snapshots (updated_at DESC)",
      "CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at ON contact_messages (created_at DESC)"
    ];

    for (const statement of statements) {
      await execSql(db, statement);
    }

    await ensureTableColumn(db, "pixel_wall_posts", "player_key", "TEXT");
    await ensureTableColumn(db, "chatroom_messages", "player_key", "TEXT");
    await ensureTableColumn(db, "game_runs", "run_id", "TEXT");
    await ensureTableColumn(db, "game_runs", "source", "TEXT");
    await ensureTableColumn(db, "game_runs", "challenge_id", "TEXT");
    await ensureTableColumn(db, "game_runs", "ended_at", "TEXT");
    await ensureTableColumn(db, "game_runs", "client_version", "TEXT");
    await ensurePixelSnakeLiveSchema(db);
    schemaReadyByDb.add(db);
  })();

  schemaBootstrapByDb.set(db, bootstrap);

  try {
    await bootstrap;
  } finally {
    schemaBootstrapByDb.delete(db);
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

function clearPlayerCookie() {
  return `${PLAYER_COOKIE_KEY}=; Path=/; Max-Age=0; SameSite=Lax; Secure`;
}

function buildAccountSessionCookie(sessionToken) {
  return `${ACCOUNT_SESSION_COOKIE_KEY}=${encodeURIComponent(
    sessionToken
  )}; Path=/; HttpOnly; Max-Age=${ACCOUNT_SESSION_MAX_AGE_SECONDS}; SameSite=Lax; Secure`;
}

function clearAccountSessionCookie() {
  return `${ACCOUNT_SESSION_COOKIE_KEY}=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax; Secure`;
}

function buildMultiValueHeaders(...cookieValues) {
  const headers = new Headers();
  cookieValues.filter(Boolean).forEach((value) => {
    headers.append("set-cookie", value);
  });
  return headers;
}

function sanitizePassword(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().slice(0, MAX_ACCOUNT_PASSWORD_LENGTH);
}

function sanitizeSecretToken(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().slice(0, MAX_BOOTSTRAP_TOKEN_LENGTH);
}

function toHex(buffer) {
  return Array.from(buffer, (value) => value.toString(16).padStart(2, "0")).join("");
}

function fromHex(value) {
  if (typeof value !== "string" || value.length % 2 !== 0) {
    return new Uint8Array();
  }

  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < value.length; index += 2) {
    bytes[index / 2] = Number.parseInt(value.slice(index, index + 2), 16);
  }
  return bytes;
}

async function derivePasswordHash(password, saltHex) {
  const encoder = new TextEncoder();
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password.normalize("NFKC")),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: fromHex(saltHex),
      iterations: ACCOUNT_PBKDF2_ITERATIONS
    },
    material,
    256
  );
  return toHex(new Uint8Array(bits));
}

function timingSafeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string") {
    return false;
  }

  const encoder = new TextEncoder();
  const leftBytes = encoder.encode(left);
  const rightBytes = encoder.encode(right);
  const length = Math.max(leftBytes.length, rightBytes.length);
  let mismatch = leftBytes.length === rightBytes.length ? 0 : 1;

  for (let index = 0; index < length; index += 1) {
    mismatch |= (leftBytes[index] || 0) ^ (rightBytes[index] || 0);
  }

  return mismatch === 0;
}

function readAdminEmails(env) {
  const raw = typeof env?.PRISMTEK_ADMIN_EMAILS === "string" ? env.PRISMTEK_ADMIN_EMAILS : "";
  const configured = raw
    .split(",")
    .map((entry) => sanitizeEmail(entry))
    .filter(Boolean);

  return configured.length ? configured : ["prismtek@agentmail.to", "bmo-tron@agentmail.to"];
}

function isAdminEmailAllowlisted(email, env) {
  return readAdminEmails(env).includes(email);
}

function readAdminBootstrapToken(env) {
  return sanitizeSecretToken(env?.PRISMTEK_ADMIN_BOOTSTRAP_TOKEN);
}

function hasValidAdminBootstrapToken(providedToken, env) {
  const expected = readAdminBootstrapToken(env);
  const provided = sanitizeSecretToken(providedToken);

  return Boolean(expected && provided && timingSafeEqual(provided, expected));
}

function determineAccountRole(email, env, adminBootstrapToken) {
  if (isAdminEmailAllowlisted(email, env) && hasValidAdminBootstrapToken(adminBootstrapToken, env)) {
    return "admin";
  }

  return "member";
}

function serializeAccount(account) {
  return {
    accountId: account.accountId,
    email: account.email,
    displayName: account.displayName,
    role: account.role,
    playerKey: account.playerKey,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
    isAdmin: account.role === "admin"
  };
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

function buildSessionPayload(profile, accountSession = null) {
  const account = accountSession?.account ? serializeAccount(accountSession.account) : null;
  return {
    ok: true,
    loggedIn: Boolean(account),
    playerName: profile.displayName,
    playerKey: profile.playerKey,
    profile,
    account,
    capabilities: {
      memoryWallUpload: true,
      leaderboardPosting: true,
      challengePosting: true,
      chatroom: true,
      publicBmoChat: true,
      schoolSafeCatalog: true,
      cosmetics: true,
      deleteOwnContent: true,
      missionControl: account?.isAdmin === true,
      continuityRead: account?.isAdmin === true,
      siteBuilder: account?.isAdmin === true,
      deleteAnyContent: account?.isAdmin === true,
      contactForm: true,
      agentMailStatus: true,
      accountAuth: true
    }
  };
}

async function readAccountById(env, accountId) {
  if (!accountId) {
    return null;
  }

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    const row = await db
      .prepare(
        `
          SELECT account_id, email, display_name, password_hash, password_salt, role, player_key, created_at, updated_at
          FROM accounts
          WHERE account_id = ?
          LIMIT 1
        `
      )
      .bind(accountId)
      .first();

    if (!row) {
      return null;
    }

    return {
      accountId: row.account_id,
      email: row.email,
      displayName: row.display_name,
      passwordHash: row.password_hash,
      passwordSalt: row.password_salt,
      role: row.role,
      playerKey: row.player_key,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  return fallbackState().accounts.find((account) => account.accountId === accountId) || null;
}

async function readAccountByEmail(env, email) {
  if (!email) {
    return null;
  }

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    const row = await db
      .prepare(
        `
          SELECT account_id, email, display_name, password_hash, password_salt, role, player_key, created_at, updated_at
          FROM accounts
          WHERE email = ?
          LIMIT 1
        `
      )
      .bind(email)
      .first();

    if (!row) {
      return null;
    }

    return {
      accountId: row.account_id,
      email: row.email,
      displayName: row.display_name,
      passwordHash: row.password_hash,
      passwordSalt: row.password_salt,
      role: row.role,
      playerKey: row.player_key,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  return fallbackState().accounts.find((account) => account.email === email) || null;
}

async function saveAccount(env, account) {
  const timestamp = new Date().toISOString();
  const payload = {
    ...account,
    updatedAt: timestamp,
    createdAt: account.createdAt || timestamp
  };
  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    await db
      .prepare(
        `
          INSERT INTO accounts (
            account_id, email, display_name, password_hash, password_salt, role, player_key, created_at, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(account_id) DO UPDATE SET
            email = excluded.email,
            display_name = excluded.display_name,
            password_hash = excluded.password_hash,
            password_salt = excluded.password_salt,
            role = excluded.role,
            player_key = excluded.player_key,
            updated_at = excluded.updated_at
        `
      )
      .bind(
        payload.accountId,
        payload.email,
        payload.displayName,
        payload.passwordHash,
        payload.passwordSalt,
        payload.role,
        payload.playerKey,
        payload.createdAt,
        payload.updatedAt
      )
      .run();
    return payload;
  }

  const state = fallbackState();
  state.accounts = state.accounts.filter((entry) => entry.accountId !== payload.accountId);
  state.accounts.unshift(payload);
  return payload;
}

async function createStoredAccount(env, { email, password, displayName, playerKey, adminBootstrapToken }) {
  const normalizedEmail = sanitizeEmail(email);
  const normalizedPassword = sanitizePassword(password);
  const normalizedName = sanitizeString(displayName, {
    maxLength: MAX_PROFILE_TEXT_LENGTH,
    fallback: normalizedEmail.split("@")[0] || "Prismtek Player"
  });

  if (!normalizedEmail) {
    throw new Error("A valid email address is required.");
  }
  if (normalizedPassword.length < 8) {
    throw new Error("Passwords must be at least 8 characters.");
  }
  if (await readAccountByEmail(env, normalizedEmail)) {
    throw new Error("That email address already has a Prismtek account.");
  }

  if (
    isAdminEmailAllowlisted(normalizedEmail, env) &&
    sanitizeSecretToken(adminBootstrapToken) &&
    !hasValidAdminBootstrapToken(adminBootstrapToken, env)
  ) {
    throw new Error("The admin bootstrap token is invalid.");
  }

  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const passwordSalt = toHex(salt);
  const passwordHash = await derivePasswordHash(normalizedPassword, passwordSalt);

  return saveAccount(env, {
    accountId: createId("account"),
    email: normalizedEmail,
    displayName: normalizedName,
    passwordHash,
    passwordSalt,
    role: determineAccountRole(normalizedEmail, env, adminBootstrapToken),
    playerKey,
    createdAt: new Date().toISOString()
  });
}

async function promoteAccountToAdmin(env, request, body) {
  const accountSession = await readAccountSession(env, request);
  if (!accountSession?.account) {
    throw new Error("Sign in before requesting admin access.");
  }

  if (accountSession.account.role === "admin") {
    return {
      ...accountSession,
      account: serializeAccount(accountSession.account)
    };
  }

  if (!isAdminEmailAllowlisted(accountSession.account.email, env)) {
    throw new Error("This account is not allowlisted for admin access.");
  }

  if (!readAdminBootstrapToken(env)) {
    throw new Error("Admin bootstrap is not configured on this deployment.");
  }

  if (!hasValidAdminBootstrapToken(body?.adminBootstrapToken, env)) {
    throw new Error("A valid admin bootstrap token is required.");
  }

  const promotedAccount = await saveAccount(env, {
    ...accountSession.account,
    role: "admin"
  });

  return {
    ...accountSession,
    account: serializeAccount(promotedAccount)
  };
}

async function createAccountSession(env, account) {
  const session = {
    sessionToken: createId("session"),
    accountId: account.accountId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + ACCOUNT_SESSION_MAX_AGE_SECONDS * 1000).toISOString()
  };
  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    await db
      .prepare(
        `
          INSERT INTO account_sessions (session_token, account_id, created_at, expires_at)
          VALUES (?, ?, ?, ?)
        `
      )
      .bind(session.sessionToken, session.accountId, session.createdAt, session.expiresAt)
      .run();
  } else {
    fallbackState().accountSessions.set(session.sessionToken, session);
  }

  return {
    ...session,
    account: serializeAccount(account)
  };
}

async function readAccountSession(env, request) {
  const cookies = parseCookies(request);
  const sessionToken = sanitizeString(cookies[ACCOUNT_SESSION_COOKIE_KEY], {
    maxLength: 160,
    fallback: "",
    allowEmpty: true
  });

  if (!sessionToken) {
    return null;
  }

  const now = new Date().toISOString();
  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    const row = await db
      .prepare(
        `
          SELECT s.session_token, s.account_id, s.created_at, s.expires_at,
                 a.email, a.display_name, a.password_hash, a.password_salt, a.role, a.player_key, a.created_at AS account_created_at, a.updated_at AS account_updated_at
          FROM account_sessions s
          JOIN accounts a ON a.account_id = s.account_id
          WHERE s.session_token = ?
            AND s.expires_at > ?
          LIMIT 1
        `
      )
      .bind(sessionToken, now)
      .first();

    if (!row) {
      return null;
    }

    return {
      sessionToken: row.session_token,
      accountId: row.account_id,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      account: {
        accountId: row.account_id,
        email: row.email,
        displayName: row.display_name,
        passwordHash: row.password_hash,
        passwordSalt: row.password_salt,
        role: row.role,
        playerKey: row.player_key,
        createdAt: row.account_created_at,
        updatedAt: row.account_updated_at
      }
    };
  }

  const session = fallbackState().accountSessions.get(sessionToken);
  if (!session || session.expiresAt <= now) {
    return null;
  }

  const account = await readAccountById(env, session.accountId);
  return account
    ? {
        ...session,
        account
      }
    : null;
}

async function deleteAccountSession(env, sessionToken) {
  if (!sessionToken) {
    return;
  }

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    await db
      .prepare("DELETE FROM account_sessions WHERE session_token = ?")
      .bind(sessionToken)
      .run();
    return;
  }

  fallbackState().accountSessions.delete(sessionToken);
}

async function authenticateAccount(env, email, password) {
  const normalizedEmail = sanitizeEmail(email);
  const normalizedPassword = sanitizePassword(password);

  if (!normalizedEmail || normalizedPassword.length < 8) {
    throw new Error("Email and password are required.");
  }

  const account = await readAccountByEmail(env, normalizedEmail);
  if (!account) {
    throw new Error("Invalid email or password.");
  }

  const derived = await derivePasswordHash(normalizedPassword, account.passwordSalt);
  if (!timingSafeEqual(derived, account.passwordHash)) {
    throw new Error("Invalid email or password.");
  }

  return account;
}

async function resolveSessionContext(env, request, body) {
  const accountSession = await readAccountSession(env, request);
  if (accountSession?.account?.playerKey) {
    const cookies = parseCookies(request);
    const setCookie =
      cookies[PLAYER_COOKIE_KEY] === accountSession.account.playerKey
        ? null
        : buildPlayerCookie(accountSession.account.playerKey);
    return {
      playerKey: accountSession.account.playerKey,
      setCookie,
      accountSession
    };
  }

  const guest = extractPlayerKey(request, body);
  return {
    ...guest,
    accountSession: null
  };
}

export async function getViewerContext(env, request, body) {
  const session = await resolveSessionContext(env, request, body);
  return {
    ...session,
    isAdmin:
      hasValidOperatorToken(request, env) || session.accountSession?.account?.role === "admin"
  };
}

function canManageOwnedContent(viewer, ownerPlayerKey) {
  return Boolean(viewer?.isAdmin || (ownerPlayerKey && viewer?.playerKey === ownerPlayerKey));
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

function readOperatorToken(env) {
  return sanitizeString(env?.PRISMTEK_OPERATOR_TOKEN, {
    maxLength: 256,
    fallback: "",
    allowEmpty: true
  });
}

function hasValidOperatorToken(request, env) {
  const expected = readOperatorToken(env);
  if (!expected) {
    return false;
  }

  const authHeader = request.headers.get("authorization") || "";
  const headerToken = sanitizeString(request.headers.get("x-prismtek-operator-token"), {
    maxLength: 256,
    fallback: "",
    allowEmpty: true
  });
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  return expected === headerToken || expected === bearerToken;
}

async function hasPrivilegedAccess(request, env) {
  if (hasValidOperatorToken(request, env)) {
    return true;
  }

  const accountSession = await readAccountSession(env, request);
  return accountSession?.account?.role === "admin";
}

async function readBuilderDraft(env, playerKey) {
  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    const row = await db
      .prepare(
        `
          SELECT draft_json, updated_at
          FROM site_builder_drafts
          WHERE player_key = ?
          LIMIT 1
        `
      )
      .bind(playerKey)
      .first();

    if (!row) {
      return null;
    }

    return {
      playerKey,
      draft: parseJsonRecord(row.draft_json, {}),
      updatedAt: row.updated_at
    };
  }

  return fallbackState().siteBuilderDrafts.get(playerKey) || null;
}

async function saveBuilderDraft(env, playerKey, draft) {
  const serialized = JSON.stringify(draft || {});
  if (serialized.length > MAX_SITE_BUILDER_JSON_LENGTH) {
    throw new Error("Builder draft is too large.");
  }

  const timestamp = new Date().toISOString();
  const payload = {
    playerKey,
    draft: parseJsonRecord(serialized, {}),
    updatedAt: timestamp
  };
  const db = getDb(env);

  if (db) {
    await ensureSchema(db);
    await db
      .prepare(
        `
          INSERT INTO site_builder_drafts (player_key, draft_json, created_at, updated_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(player_key) DO UPDATE SET
            draft_json = excluded.draft_json,
            updated_at = excluded.updated_at
        `
      )
      .bind(playerKey, JSON.stringify(payload.draft), timestamp, timestamp)
      .run();
    return payload;
  }

  fallbackState().siteBuilderDrafts.set(playerKey, payload);
  return payload;
}

async function listContactMessages(env, limit) {
  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    const response = await db
      .prepare(
        `
          SELECT id, sender_name, sender_email, subject, message, delivery_json, source, created_at
          FROM contact_messages
          ORDER BY created_at DESC
          LIMIT ?
        `
      )
      .bind(limit)
      .all();

    return (response.results || []).map((row) => ({
      id: row.id,
      senderName: row.sender_name,
      senderEmail: row.sender_email,
      subject: row.subject,
      message: row.message,
      delivery: parseJsonRecord(row.delivery_json, {}),
      source: row.source,
      createdAt: row.created_at
    }));
  }

  return fallbackState().contactMessages.slice(0, limit);
}

async function createContactMessage(env, body) {
  const senderName = sanitizeString(body?.name ?? body?.senderName, {
    maxLength: MAX_NAME_LENGTH,
    fallback: "Guest"
  });
  const senderEmail = sanitizeEmail(body?.email ?? body?.senderEmail);
  const subject = sanitizeString(body?.subject, {
    maxLength: MAX_CONTACT_SUBJECT_LENGTH,
    fallback: "Website contact"
  });
  const message = sanitizeString(body?.message, {
    maxLength: MAX_CONTACT_MESSAGE_LENGTH,
    fallback: ""
  });
  const source = sanitizeString(body?.source, {
    maxLength: 48,
    fallback: "prismtek.dev-contact"
  });

  if (!senderEmail) {
    throw new Error("A valid email address is required.");
  }
  if (!message) {
    throw new Error("Contact messages cannot be empty.");
  }

  const entry = {
    id: createId("contact"),
    senderName,
    senderEmail,
    subject,
    message,
    source,
    createdAt: new Date().toISOString()
  };

  let delivery = {
    delivered: false,
    status: "stored-only",
    provider: "site"
  };

  try {
    const relay = await relayContactMessage(env, entry);
    delivery = relay?.delivered
      ? relay
      : {
          ...relay,
          delivered: false
        };
  } catch (error) {
    delivery = {
      delivered: false,
      status: "relay-error",
      provider: "agentmail",
      error: error instanceof Error ? error.message : "Unable to relay contact message."
    };
  }

  const stored = {
    ...entry,
    delivery
  };
  const db = getDb(env);

  if (db) {
    await ensureSchema(db);
    await db
      .prepare(
        `
          INSERT INTO contact_messages (
            id, sender_name, sender_email, subject, message, delivery_json, source, created_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `
      )
      .bind(
        stored.id,
        stored.senderName,
        stored.senderEmail,
        stored.subject,
        stored.message,
        JSON.stringify(stored.delivery),
        stored.source,
        stored.createdAt
      )
      .run();
    return stored;
  }

  fallbackState().contactMessages.unshift(stored);
  fallbackState().contactMessages = fallbackState().contactMessages.slice(0, 100);
  return stored;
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
          SELECT id, title, note, author, player_key, image_data_url, created_at, source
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
      playerKey: row.player_key || null,
      imageDataUrl: row.image_data_url,
      createdAt: row.created_at,
      source: row.source
    }));
  }

  return fallbackState().wallPosts.slice(0, limit);
}

function serializeWallPostForViewer(post, viewer) {
  return {
    id: post.id,
    title: post.title,
    note: post.note,
    author: post.author,
    imageDataUrl: post.imageDataUrl,
    createdAt: post.createdAt,
    source: post.source,
    canDelete: canManageOwnedContent(viewer, post.playerKey)
  };
}

async function readWallPost(env, postId) {
  if (!postId) {
    return null;
  }

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    const row = await db
      .prepare(
        `
          SELECT id, title, note, author, player_key, image_data_url, created_at, source
          FROM pixel_wall_posts
          WHERE id = ?
          LIMIT 1
        `
      )
      .bind(postId)
      .first();

    return row
      ? {
          id: row.id,
          title: row.title,
          note: row.note,
          author: row.author,
          playerKey: row.player_key || null,
          imageDataUrl: row.image_data_url,
          createdAt: row.created_at,
          source: row.source
        }
      : null;
  }

  return fallbackState().wallPosts.find((post) => post.id === postId) || null;
}

async function createWallPost(env, body, viewer) {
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
    playerKey: viewer?.playerKey || null,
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
          INSERT INTO pixel_wall_posts (id, title, note, author, player_key, image_data_url, created_at, source)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `
      )
      .bind(
        post.id,
        post.title,
        post.note,
        post.author,
        post.playerKey,
        post.imageDataUrl,
        post.createdAt,
        post.source
      )
      .run();
    return post;
  }

  fallbackState().wallPosts.unshift(post);
  fallbackState().wallPosts = fallbackState().wallPosts.slice(0, 50);
  return post;
}

async function deleteWallPost(env, postId, viewer) {
  const post = await readWallPost(env, postId);
  if (!post) {
    throw new Error("Wall post not found.");
  }

  if (!canManageOwnedContent(viewer, post.playerKey)) {
    throw new Error("Only the posting account or an admin can remove this wall post.");
  }

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    await db.prepare("DELETE FROM pixel_wall_posts WHERE id = ?").bind(postId).run();
    return post;
  }

  const state = fallbackState();
  state.wallPosts = state.wallPosts.filter((entry) => entry.id !== postId);
  return post;
}

function normalizeRun(row) {
  return {
    id: row.id,
    runId: row.run_id ?? row.runId ?? null,
    game: row.game,
    mode: row.mode,
    playerName: row.player_name ?? row.playerName,
    playerKey: row.player_key ?? row.playerKey,
    score: row.score,
    validationStatus: row.validation_status ?? row.validationStatus,
    suspiciousFlags: parseJsonRecord(row.suspicious_flags_json ?? row.suspiciousFlags, []),
    payload: parseJsonRecord(row.payload_json ?? row.payload, {}),
    proofRef: row.proof_ref ?? row.proofRef ?? null,
    createdAt: row.created_at ?? row.createdAt,
    source: row.source ?? null,
    challengeId: row.challenge_id ?? row.challengeId ?? null,
    endedAt: row.ended_at ?? row.endedAt ?? null,
    clientVersion: row.client_version ?? row.clientVersion ?? null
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

function sortRunsForLeaderboard(runs) {
  return [...runs].sort((left, right) => right.score - left.score || left.createdAt.localeCompare(right.createdAt));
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

  const requestedMode = typeof mode === "string" && mode.trim() ? normalizeMode(mode, normalizedGame) : null;
  const targetModes = requestedMode ? [requestedMode] : normalizedGame.competition.modes;
  const leaderboardsByMode = {};
  const combinedRuns = [];

  for (const targetMode of targetModes) {
    const runs = await listRunsForGame(env, {
      game: normalizedGame.slug,
      mode: targetMode,
      window,
      limit
    });
    leaderboardsByMode[targetMode] = reduceLeaderboardEntries(runs, limit);
    combinedRuns.push(...runs);
  }

  const entries = requestedMode
    ? leaderboardsByMode[requestedMode] || []
    : reduceLeaderboardEntries(sortRunsForLeaderboard(combinedRuns), limit);

  return {
    ok: true,
    game: normalizedGame.slug,
    mode: requestedMode || "all-modes",
    window: sanitizeLeaderboardWindow(window),
    entries,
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

function isActiveArcadeGameId(gameId) {
  return ACTIVE_ARCADE_GAME_IDS.includes(gameId);
}

function getArcadeSurfacedMode(gameId) {
  return gameId === "pixel-snake" ? PIXEL_SNAKE_DEFAULT_SURFACED_MODE : null;
}

function mapArcadeSubmissionRecord(run) {
  const payload = run.payload || {};
  const normalizedScore = Number(payload.canonicalScore ?? run.score ?? 0);
  const reasons = Array.isArray(run.suspiciousFlags) ? run.suspiciousFlags : [];
  return {
    id: run.id,
    runId: run.runId || run.id,
    proofRef: run.proofRef || payload.proofRef || null,
    gameId: run.game,
    playerId: run.playerKey,
    displayName: run.playerName,
    clientScore: Number(payload.clientScore ?? normalizedScore),
    score: normalizedScore,
    stats: payload.stats || {},
    createdAt: run.createdAt,
    endedAt: run.endedAt || payload.endedAt || run.createdAt,
    challengeId: run.challengeId || payload.challengeId || null,
    mode: run.mode,
    clientVersion: run.clientVersion || payload.clientVersion || "",
    validation: {
      accepted: run.validationStatus === "accepted",
      normalizedScore,
      reasons
    }
  };
}

function mapArcadeLeaderboardEntry(run, rank) {
  const payload = run.payload || {};
  return {
    rank,
    playerId: run.playerKey,
    displayName: run.playerName,
    gameId: run.game,
    score: run.score,
    createdAt: run.createdAt,
    challengeId: run.challengeId || payload.challengeId || null,
    detail: payload.detail || describeArcadeRun(run.game, payload.stats || {})
  };
}

function mapArcadeActivityEntry(run) {
  const payload = run.payload || {};
  return {
    id: run.id,
    gameId: run.game,
    displayName: run.playerName,
    score: run.score,
    createdAt: run.createdAt,
    detail: payload.detail || describeArcadeRun(run.game, payload.stats || {}),
    challengeId: run.challengeId || payload.challengeId || null
  };
}

function reduceArcadeLeaderboardEntries(runs, limit) {
  const seen = new Set();
  const entries = [];

  for (const run of runs) {
    if (run.validationStatus !== "accepted") {
      continue;
    }

    if (seen.has(run.playerKey)) {
      continue;
    }

    seen.add(run.playerKey);
    entries.push(mapArcadeLeaderboardEntry(run, entries.length + 1));
    if (entries.length >= limit) {
      break;
    }
  }

  return entries;
}

async function findArcadeRunByRunId(env, runId) {
  const normalizedRunId = sanitizeString(runId, {
    maxLength: 64,
    fallback: "",
    allowEmpty: true
  });
  if (!normalizedRunId) {
    return null;
  }

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    const row = await db
      .prepare(
        `
          SELECT id, run_id, game, mode, player_name, player_key, score, payload_json, validation_status,
                 suspicious_flags_json, proof_ref, created_at, source, challenge_id, ended_at, client_version
          FROM game_runs
          WHERE run_id = ? AND source = ?
          LIMIT 1
        `
      )
      .bind(normalizedRunId, ARCADE_RUN_SOURCE)
      .first();
    return row ? normalizeRun(row) : null;
  }

  return fallbackState().runs.find((run) => run.runId === normalizedRunId && run.source === ARCADE_RUN_SOURCE) || null;
}

async function listArcadeRuns(env, { gameId = null, mode = null, period = "all-time", limit = 200, playerKey = null, acceptedOnly = false } = {}) {
  const normalizedPeriod = sanitizeLeaderboardWindow(period);
  const windowStart = startOfLeaderboardWindow(normalizedPeriod);
  const normalizedLimit = Math.max(1, Math.min(Number(limit) || 200, 400));

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    let sql = `
      SELECT id, run_id, game, mode, player_name, player_key, score, payload_json, validation_status,
             suspicious_flags_json, proof_ref, created_at, source, challenge_id, ended_at, client_version
      FROM game_runs
      WHERE source = ?
    `;
    const bindings = [ARCADE_RUN_SOURCE];

    if (gameId) {
      sql += " AND game = ?";
      bindings.push(gameId);
    }

    if (mode) {
      sql += " AND mode = ?";
      bindings.push(mode);
    }

    if (playerKey) {
      sql += " AND player_key = ?";
      bindings.push(playerKey);
    }

    if (acceptedOnly) {
      sql += " AND validation_status = ?";
      bindings.push("accepted");
    }

    if (windowStart) {
      sql += " AND created_at >= ?";
      bindings.push(windowStart);
    }

    sql += " ORDER BY created_at DESC LIMIT ?";
    bindings.push(normalizedLimit);

    const response = await db.prepare(sql).bind(...bindings).all();
    return (response.results || []).map(normalizeRun);
  }

  return fallbackState().runs
    .filter((run) => run.source === ARCADE_RUN_SOURCE)
    .filter((run) => (!gameId ? true : run.game === gameId))
    .filter((run) => (!mode ? true : run.mode === mode))
    .filter((run) => (!playerKey ? true : run.playerKey === playerKey))
    .filter((run) => (!acceptedOnly ? true : run.validationStatus === "accepted"))
    .filter((run) => (!windowStart ? true : run.createdAt >= windowStart))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, normalizedLimit);
}

async function countRecentArcadeRuns(env, playerKey, now = Date.now()) {
  const since = new Date(now - ARCADE_RATE_LIMIT_WINDOW_MS).toISOString();
  const db = getDb(env);

  if (db) {
    await ensureSchema(db);
    const row = await db
      .prepare(
        `
          SELECT COUNT(*) AS total
          FROM game_runs
          WHERE source = ? AND player_key = ? AND created_at >= ?
        `
      )
      .bind(ARCADE_RUN_SOURCE, playerKey, since)
      .first();
    return Number(row?.total || 0);
  }

  return fallbackState().runs.filter(
    (run) => run.source === ARCADE_RUN_SOURCE && run.playerKey === playerKey && run.createdAt >= since
  ).length;
}

function sortArcadeRunsByScore(runs) {
  return [...runs].sort((left, right) => right.score - left.score || left.createdAt.localeCompare(right.createdAt));
}

function findRankForPlayer(entries, playerId) {
  const match = entries.find((entry) => entry.playerId === playerId);
  return match ? match.rank : null;
}

async function buildArcadeBootstrap(env, profile) {
  const acceptedRuns = sortArcadeRunsByScore(await listArcadeRuns(env, { acceptedOnly: true, limit: 400 }));
  const recentAcceptedRuns = await listArcadeRuns(env, { acceptedOnly: true, limit: 20 });
  const personalRuns = await listArcadeRuns(env, {
    acceptedOnly: true,
    playerKey: profile.playerKey,
    limit: 120
  });

  const personalBests = {};
  for (const gameId of ACTIVE_ARCADE_GAME_IDS) {
    const surfacedMode = getArcadeSurfacedMode(gameId);
    const bestRun =
      sortArcadeRunsByScore(personalRuns.filter((run) => run.game === gameId && (!surfacedMode || run.mode === surfacedMode)))[0] || null;
    if (bestRun) {
      personalBests[gameId] = bestRun.score;
    }
  }

  const topGlobal = reduceArcadeLeaderboardEntries(
    acceptedRuns.filter((run) => isActiveArcadeGameId(run.game) && (!getArcadeSurfacedMode(run.game) || run.mode === getArcadeSurfacedMode(run.game))),
    10
  );

  const gameSummaries = {};
  for (const gameId of ACTIVE_ARCADE_GAME_IDS) {
    const surfacedMode = getArcadeSurfacedMode(gameId);
    const allTimeRuns = acceptedRuns.filter((run) => run.game === gameId && (!surfacedMode || run.mode === surfacedMode));
    const dailyRuns = sortArcadeRunsByScore(
      (await listArcadeRuns(env, { gameId, mode: surfacedMode, period: "daily", acceptedOnly: true, limit: 120 })).filter(
        (run) => run.game === gameId
      )
    );
    gameSummaries[gameId] = {
      topDaily: reduceArcadeLeaderboardEntries(dailyRuns, 1)[0] || null,
      topAllTime: reduceArcadeLeaderboardEntries(allTimeRuns, 1)[0] || null,
      totalRuns: allTimeRuns.length,
      recentRuns: dailyRuns.length
    };
  }

  return {
    now: new Date().toISOString(),
    playerId: profile.playerKey,
    displayName: profile.displayName,
    featuredChallenge: getFeaturedChallenge(new Date()),
    personalBests,
    topGlobal,
    recentActivity: recentAcceptedRuns
      .filter((run) => isActiveArcadeGameId(run.game) && (!getArcadeSurfacedMode(run.game) || run.mode === getArcadeSurfacedMode(run.game)))
      .map(mapArcadeActivityEntry)
      .slice(0, 12),
    gameSummaries
  };
}

async function buildArcadeGameView(env, profile, gameId) {
  if (!isActiveArcadeGameId(gameId)) {
    throw new Error("Unknown arcade cabinet.");
  }

  const surfacedMode = getArcadeSurfacedMode(gameId);

  const [dailyRuns, weeklyRuns, allTimeRuns, recentRuns, personalRuns] = await Promise.all([
    listArcadeRuns(env, { gameId, mode: surfacedMode, period: "daily", acceptedOnly: true, limit: 120 }),
    listArcadeRuns(env, { gameId, mode: surfacedMode, period: "weekly", acceptedOnly: true, limit: 120 }),
    listArcadeRuns(env, { gameId, mode: surfacedMode, period: "all-time", acceptedOnly: true, limit: 160 }),
    listArcadeRuns(env, { gameId, mode: surfacedMode, period: "all-time", acceptedOnly: true, limit: 12 }),
    listArcadeRuns(env, { gameId, mode: surfacedMode, playerKey: profile.playerKey, acceptedOnly: true, limit: 50 })
  ]);

  const sortedAllTimeRuns = sortArcadeRunsByScore(allTimeRuns);
  const sortedWeeklyRuns = sortArcadeRunsByScore(weeklyRuns);
  const sortedDailyRuns = sortArcadeRunsByScore(dailyRuns);
  const bestPersonalRun = sortArcadeRunsByScore(personalRuns)[0] || null;

  return {
    gameId,
    challenge: getDailyChallenge(gameId, new Date()),
    personalBest: bestPersonalRun ? bestPersonalRun.score : null,
    leaderboard: {
      daily: reduceArcadeLeaderboardEntries(sortedDailyRuns, 10),
      weekly: reduceArcadeLeaderboardEntries(sortedWeeklyRuns, 10),
      "all-time": reduceArcadeLeaderboardEntries(sortedAllTimeRuns, 10)
    },
    recentActivity: recentRuns.map(mapArcadeActivityEntry).slice(0, 8)
  };
}

async function saveArcadeRun(env, run) {
  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    await db
      .prepare(
        `
          INSERT INTO game_runs (
            id, run_id, game, mode, leaderboard_window, player_name, player_key, score,
            payload_json, validation_status, suspicious_flags_json, proof_ref, created_at,
            source, challenge_id, ended_at, client_version
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
      )
      .bind(
        run.id,
        run.runId,
        run.game,
        run.mode,
        "all-time",
        run.playerName,
        run.playerKey,
        run.score,
        JSON.stringify(run.payload),
        run.validationStatus,
        JSON.stringify(run.suspiciousFlags),
        run.proofRef,
        run.createdAt,
        run.source,
        run.challengeId,
        run.endedAt,
        run.clientVersion
      )
      .run();
    return run;
  }

  fallbackState().runs.unshift(run);
  return run;
}

async function submitArcadeRun(env, request, body) {
  const requestedPlayerKey = sanitizeString(body?.playerId ?? body?.guestToken, {
    maxLength: 80,
    fallback: "",
    allowEmpty: true
  });
  const { playerKey, setCookie } = await resolveSessionContext(env, request, requestedPlayerKey ? { playerKey: requestedPlayerKey } : undefined);
  const profile = await upsertProfile(env, await readProfile(env, playerKey));
  const gameId = sanitizeString(body?.gameId, {
    maxLength: 48,
    fallback: "",
    allowEmpty: true
  });

  if (!isActiveArcadeGameId(gameId)) {
    throw new Error("Unknown arcade cabinet.");
  }

  const requestedRunId = sanitizeString(body?.runId, {
    maxLength: 64,
    fallback: createId("run"),
    allowEmpty: true
  });
  const duplicate = await findArcadeRunByRunId(env, requestedRunId);
  if (duplicate) {
    const gameView = await buildArcadeGameView(env, profile, gameId);
    return {
      statusCode: 200,
      setCookie,
      response: {
        status: "duplicate",
        duplicate: true,
        submission: mapArcadeSubmissionRecord(duplicate),
        ranks: {
          daily: findRankForPlayer(gameView.leaderboard.daily, duplicate.playerKey),
          weekly: findRankForPlayer(gameView.leaderboard.weekly, duplicate.playerKey),
          "all-time": findRankForPlayer(gameView.leaderboard["all-time"], duplicate.playerKey),
          global: findRankForPlayer((await buildArcadeBootstrap(env, profile)).topGlobal, duplicate.playerKey)
        },
        personalBest: gameView.personalBest ?? duplicate.score,
        personalBestDelta: 0,
        validation: mapArcadeSubmissionRecord(duplicate).validation
      }
    };
  }

  const profileDisplayName = normalizeDisplayNameCandidate(body?.displayName ?? profile.displayName, playerKey);
  const mode = normalizeArcadeMode(gameId, body?.mode);
  const clientVersion = sanitizeString(body?.clientVersion, {
    maxLength: 48,
    fallback: "",
    allowEmpty: true
  });
  let proofRef = sanitizeString(body?.proofRef, {
    maxLength: 120,
    fallback: "",
    allowEmpty: true
  }) || null;
  let stats = body?.stats && typeof body.stats === "object" ? body.stats : {};
  let endedAt = body?.endedAt;
  let authoritativeSummary = null;

  if (gameId === "pixel-snake" && mode === PIXEL_SNAKE_MODE_LIVE_RANKED) {
    if (!proofRef) {
      return {
        statusCode: 200,
        setCookie,
        response: {
          status: "rejected",
          duplicate: false,
          validation: {
            accepted: false,
            normalizedScore: 0,
            reasons: ["Pixel Snake live-ranked submissions require an authoritative match proof."]
          }
        }
      };
    }

    authoritativeSummary = await readPixelSnakeMatchSummary(env, proofRef, playerKey);
    if (!authoritativeSummary) {
      return {
        statusCode: 200,
        setCookie,
        response: {
          status: "rejected",
          duplicate: false,
          validation: {
            accepted: false,
            normalizedScore: 0,
            reasons: ["Pixel Snake live-ranked proof was missing or expired."]
          }
        }
      };
    }

    if (authoritativeSummary.claimedRunId && authoritativeSummary.claimedRunId !== requestedRunId) {
      return {
        statusCode: 200,
        setCookie,
        response: {
          status: "rejected",
          duplicate: false,
          validation: {
            accepted: false,
            normalizedScore: authoritativeSummary.score,
            reasons: ["This Pixel Snake live proof has already been claimed."]
          }
        }
      };
    }

    if (!pixelSnakeStatsEqual(stats, authoritativeSummary.summary?.stats)) {
      return {
        statusCode: 200,
        setCookie,
        response: {
          status: "rejected",
          duplicate: false,
          validation: {
            accepted: false,
            normalizedScore: authoritativeSummary.score,
            reasons: ["Client Pixel Snake stats did not match the authoritative live room summary."]
          }
        }
      };
    }

    stats = authoritativeSummary.summary?.stats || stats;
    endedAt = authoritativeSummary.endedAt;
    proofRef = authoritativeSummary.id;
  }

  const validation = validateArcadeSubmission({
    gameId,
    runId: requestedRunId,
    score: sanitizeScore(body?.score),
    stats,
    endedAt,
    clientVersion,
    mode
  });

  if (await countRecentArcadeRuns(env, playerKey) >= ARCADE_RATE_LIMIT_MAX) {
    return {
      statusCode: 200,
      setCookie,
      response: {
        status: "rejected",
        duplicate: false,
        validation: {
          accepted: false,
          normalizedScore: validation.normalizedScore,
          reasons: ["Too many runs were submitted too quickly. Slow down and try again in a minute."]
        }
      }
    };
  }

  if (!validation.accepted) {
    return {
      statusCode: 200,
      setCookie,
      response: {
        status: "rejected",
        duplicate: false,
        validation
      }
    };
  }

  if (authoritativeSummary) {
    const claimedSummary = await claimPixelSnakeRankedSummary(env, {
      proofRef,
      playerKey,
      runId: requestedRunId
    });

    if (!claimedSummary || claimedSummary.claimConflict) {
      return {
        statusCode: 200,
        setCookie,
        response: {
          status: "rejected",
          duplicate: false,
          validation: {
            accepted: false,
            normalizedScore: validation.normalizedScore,
            reasons: ["This Pixel Snake live proof has already been claimed."]
          }
        }
      };
    }
  }

  const priorBestRun = sortArcadeRunsByScore(
    await listArcadeRuns(env, {
      gameId,
      mode: gameId === "pixel-snake" ? getPixelSnakeLiveMode(mode) : null,
      playerKey,
      acceptedOnly: true,
      limit: 50
    })
  )[0] || null;
  const createdAt = new Date().toISOString();
  const run = {
    id: createId("arcade-run"),
    runId: requestedRunId,
    game: gameId,
    mode,
    playerName: profileDisplayName,
    playerKey,
    score: validation.normalizedScore,
    payload: {
      source: ARCADE_RUN_SOURCE,
      stats,
      detail: describeArcadeRun(gameId, stats),
      clientScore: sanitizeScore(body?.score),
      canonicalScore: validation.normalizedScore,
      proofRef,
      challengeId: sanitizeString(body?.challengeId, {
        maxLength: 64,
        fallback: "",
        allowEmpty: true
      }) || null,
      endedAt: endedAt || createdAt,
      clientVersion
    },
    validationStatus: "accepted",
    suspiciousFlags: [],
    proofRef,
    createdAt,
    source: ARCADE_RUN_SOURCE,
    challengeId: sanitizeString(body?.challengeId, {
      maxLength: 64,
      fallback: "",
      allowEmpty: true
    }) || null,
    endedAt: endedAt || createdAt,
    clientVersion
  };

  await saveArcadeRun(env, run);
  await upsertProfile(env, {
    ...profile,
    displayName: profileDisplayName,
    progression: {
      totalRuns: Number(profile.progression?.totalRuns || 0) + 1,
      totalScore: Number(profile.progression?.totalScore || 0) + run.score,
      favoriteGame: gameId
    }
  });

  const gameView = await buildArcadeGameView(env, { ...profile, playerKey, displayName: profileDisplayName }, gameId);
  const bootstrap = await buildArcadeBootstrap(env, { ...profile, playerKey, displayName: profileDisplayName });
  const personalBest = gameView.personalBest ?? run.score;

  return {
    statusCode: 201,
    setCookie,
    response: {
      status: "accepted",
      duplicate: false,
      submission: mapArcadeSubmissionRecord(run),
      ranks: {
        daily: findRankForPlayer(gameView.leaderboard.daily, playerKey),
        weekly: findRankForPlayer(gameView.leaderboard.weekly, playerKey),
        "all-time": findRankForPlayer(gameView.leaderboard["all-time"], playerKey),
        global: findRankForPlayer(bootstrap.topGlobal, playerKey)
      },
      personalBest,
      personalBestDelta: priorBestRun ? Math.max(0, run.score - priorBestRun.score) : run.score,
      validation
    }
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
          SELECT id, room, author, player_key, message, created_at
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
        playerKey: row.player_key || null,
        message: row.message,
        createdAt: row.created_at
      }))
      .reverse();
  }

  return fallbackState()
    .chatroomMessages.filter((entry) => entry.room === normalizedRoom)
    .slice(-limit);
}

function serializeChatroomMessageForViewer(entry, viewer) {
  return {
    id: entry.id,
    room: entry.room,
    author: entry.author,
    message: entry.message,
    createdAt: entry.createdAt,
    canDelete: canManageOwnedContent(viewer, entry.playerKey)
  };
}

async function readChatroomMessage(env, messageId) {
  if (!messageId) {
    return null;
  }

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    const row = await db
      .prepare(
        `
          SELECT id, room, author, player_key, message, created_at
          FROM chatroom_messages
          WHERE id = ?
          LIMIT 1
        `
      )
      .bind(messageId)
      .first();

    return row
      ? {
          id: row.id,
          room: row.room,
          author: row.author,
          playerKey: row.player_key || null,
          message: row.message,
          createdAt: row.created_at
        }
      : null;
  }

  return fallbackState().chatroomMessages.find((entry) => entry.id === messageId) || null;
}

async function createChatroomMessage(env, body, viewer) {
  const room = sanitizeRoom(body?.room);
  const author = sanitizeString(body?.author ?? body?.name, {
    maxLength: MAX_NAME_LENGTH,
    fallback: body?.playerName ?? "Guest"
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
    playerKey: viewer?.playerKey || null,
    message,
    createdAt: new Date().toISOString()
  };

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    await db
      .prepare(
        `
          INSERT INTO chatroom_messages (id, room, author, player_key, message, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `
      )
      .bind(entry.id, entry.room, entry.author, entry.playerKey, entry.message, entry.createdAt)
      .run();
    return entry;
  }

  fallbackState().chatroomMessages.push(entry);
  fallbackState().chatroomMessages = fallbackState().chatroomMessages.slice(-100);
  return entry;
}

async function deleteChatroomMessage(env, messageId, viewer) {
  const entry = await readChatroomMessage(env, messageId);
  if (!entry) {
    throw new Error("Chatroom message not found.");
  }

  if (!canManageOwnedContent(viewer, entry.playerKey)) {
    throw new Error("Only the posting account or an admin can remove this chatroom post.");
  }

  const db = getDb(env);
  if (db) {
    await ensureSchema(db);
    await db.prepare("DELETE FROM chatroom_messages WHERE id = ?").bind(messageId).run();
    return entry;
  }

  const state = fallbackState();
  state.chatroomMessages = state.chatroomMessages.filter((message) => message.id !== messageId);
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
  return setCookie ? buildMultiValueHeaders(setCookie) : {};
}

export async function handlePrismtekApi(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        allow: "GET, POST, DELETE, OPTIONS",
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
              "/wp-json/prismtek/v1/account/me",
              "/wp-json/prismtek/v1/account/register",
              "/wp-json/prismtek/v1/account/login",
              "/wp-json/prismtek/v1/account/elevate",
              "/wp-json/prismtek/v1/account/logout",
          "/wp-json/prismtek/v1/arcade-bootstrap",
          "/wp-json/prismtek/v1/arcade-games/:gameId",
          "/wp-json/prismtek/v1/arcade-submissions",
          "/wp-json/prismtek/v1/arcade-live/pixel-snake/join",
          "/wp-json/prismtek/v1/arcade-live/pixel-snake/socket",
          "/wp-json/prismtek/v1/catalog",
          "/wp-json/prismtek/v1/leaderboards",
          "/wp-json/prismtek/v1/challenges",
          "/wp-json/prismtek/v1/continuity",
          "/wp-json/prismtek/v1/pixel-wall",
          "/wp-json/prismtek/v1/scores",
          "/wp-json/prismtek/v1/chatroom",
          "/wp-json/prismtek/v1/contact",
          "/wp-json/prismtek/v1/site-builder"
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

        const { playerKey, setCookie, accountSession } = await resolveSessionContext(env, request);
        const profile = await upsertProfile(env, await readProfile(env, playerKey));
        return json(buildSessionPayload(profile, accountSession), 200, responseHeaders(setCookie));
      }
      case "profile": {
        const body = request.method === "POST" ? await parseJsonBody(request) : undefined;
        const { playerKey, setCookie } = await resolveSessionContext(env, request, body);
        if (request.method === "GET") {
          const profile = await upsertProfile(env, await readProfile(env, playerKey));
          return json({ ok: true, profile }, 200, responseHeaders(setCookie));
        }

        if (request.method === "POST") {
          const profile = await updateProfile(env, playerKey, body);
          return json({ ok: true, profile }, 200, responseHeaders(setCookie));
        }

        return methodNotAllowed(["GET", "POST", "OPTIONS"]);
      }
      case "account": {
        if (resourceId === "me") {
          if (request.method !== "GET") {
            return methodNotAllowed(["GET", "OPTIONS"]);
          }

          const { playerKey, setCookie, accountSession } = await resolveSessionContext(env, request);
          const profile = await upsertProfile(env, await readProfile(env, playerKey));
          return json(buildSessionPayload(profile, accountSession), 200, responseHeaders(setCookie));
        }

        if (resourceId === "register") {
          if (request.method !== "POST") {
            return methodNotAllowed(["POST", "OPTIONS"]);
          }

          const body = await parseJsonBody(request);
          const { playerKey, setCookie } = extractPlayerKey(request, body);
          const account = await createStoredAccount(env, {
            email: body?.email,
            password: body?.password,
            displayName: body?.displayName,
            playerKey,
            adminBootstrapToken: body?.adminBootstrapToken
          });
          await upsertProfile(env, await updateProfile(env, playerKey, { displayName: account.displayName }));
          const accountSession = await createAccountSession(env, account);
          const profile = await upsertProfile(env, await readProfile(env, playerKey));
          return json(
            buildSessionPayload(profile, accountSession),
            201,
            buildMultiValueHeaders(setCookie, buildAccountSessionCookie(accountSession.sessionToken))
          );
        }

        if (resourceId === "login") {
          if (request.method !== "POST") {
            return methodNotAllowed(["POST", "OPTIONS"]);
          }

          const body = await parseJsonBody(request);
          const account = await authenticateAccount(env, body?.email, body?.password);
          const accountSession = await createAccountSession(env, account);
          const profile = await upsertProfile(env, await readProfile(env, account.playerKey));
          return json(
            buildSessionPayload(profile, accountSession),
            200,
            buildMultiValueHeaders(
              buildPlayerCookie(account.playerKey),
              buildAccountSessionCookie(accountSession.sessionToken)
            )
          );
        }

        if (resourceId === "elevate") {
          if (request.method !== "POST") {
            return methodNotAllowed(["POST", "OPTIONS"]);
          }

          const body = await parseJsonBody(request);
          const accountSession = await promoteAccountToAdmin(env, request, body);
          const profile = await upsertProfile(env, await readProfile(env, accountSession.account.playerKey));
          return json(buildSessionPayload(profile, accountSession), 200);
        }

        if (resourceId === "logout") {
          if (request.method !== "POST") {
            return methodNotAllowed(["POST", "OPTIONS"]);
          }

          const accountSession = await readAccountSession(env, request);
          if (accountSession?.sessionToken) {
            await deleteAccountSession(env, accountSession.sessionToken);
          }

          return json(
            {
              ok: true,
              loggedIn: false
            },
            200,
            buildMultiValueHeaders(clearAccountSessionCookie())
          );
        }

        return notFound();
      }
      case "arcade-bootstrap": {
        if (request.method !== "GET") {
          return methodNotAllowed(["GET", "OPTIONS"]);
        }

        const requestedPlayerKey = sanitizeString(url.searchParams.get("playerId"), {
          maxLength: 80,
          fallback: "",
          allowEmpty: true
        });
        const { playerKey, setCookie } = await resolveSessionContext(
          env,
          request,
          requestedPlayerKey ? { playerKey: requestedPlayerKey } : undefined
        );
        const profile = await upsertProfile(env, await readProfile(env, playerKey));
        return json(await buildArcadeBootstrap(env, profile), 200, responseHeaders(setCookie));
      }
      case "arcade-games": {
        if (request.method !== "GET") {
          return methodNotAllowed(["GET", "OPTIONS"]);
        }

        const requestedPlayerKey = sanitizeString(url.searchParams.get("playerId"), {
          maxLength: 80,
          fallback: "",
          allowEmpty: true
        });
        const { playerKey, setCookie } = await resolveSessionContext(
          env,
          request,
          requestedPlayerKey ? { playerKey: requestedPlayerKey } : undefined
        );
        const profile = await upsertProfile(env, await readProfile(env, playerKey));
        return json(await buildArcadeGameView(env, profile, resourceId), 200, responseHeaders(setCookie));
      }
      case "arcade-submissions": {
        if (request.method !== "POST") {
          return methodNotAllowed(["POST", "OPTIONS"]);
        }

        const body = await parseJsonBody(request);
        const result = await submitArcadeRun(env, request, body);
        return json(result.response, result.statusCode, responseHeaders(result.setCookie));
      }
      case "arcade-live": {
        if (resourceId !== "pixel-snake") {
          return notFound();
        }

        if (resourceAction === "join") {
          if (request.method !== "POST") {
            return methodNotAllowed(["POST", "OPTIONS"]);
          }

          const body = await parseJsonBody(request);
          const requestedPlayerKey = sanitizeString(body?.playerId ?? body?.guestToken, {
            maxLength: 80,
            fallback: "",
            allowEmpty: true
          });
          const { playerKey, setCookie } = await resolveSessionContext(
            env,
            request,
            requestedPlayerKey ? { playerKey: requestedPlayerKey } : undefined
          );
          const profile = await upsertProfile(env, await readProfile(env, playerKey));
          const room = await reservePixelSnakeLiveRoom(env, {
            playerKey,
            displayName: normalizeDisplayNameCandidate(body?.displayName ?? profile.displayName, playerKey),
            roomCode: sanitizeString(body?.roomCode, {
              maxLength: 8,
              fallback: "",
              allowEmpty: true
            }) || null
          });

          return json(
            {
              ok: true,
              mode: PIXEL_SNAKE_MODE_LIVE_RANKED,
              playerId: playerKey,
              displayName: profile.displayName,
              room
            },
            200,
            responseHeaders(setCookie)
          );
        }

        if (resourceAction === "socket") {
          if (request.method !== "GET") {
            return methodNotAllowed(["GET", "OPTIONS"]);
          }
          if (!validatePixelSnakeSocketUpgrade(request)) {
            return json({ ok: false, error: "WebSocket upgrade required." }, 426);
          }

          const roomId = sanitizeString(url.searchParams.get("roomId"), {
            maxLength: 64,
            fallback: "",
            allowEmpty: true
          });
          const sessionId = sanitizeString(url.searchParams.get("sessionId"), {
            maxLength: 80,
            fallback: "",
            allowEmpty: true
          });
          const joinToken = sanitizeString(url.searchParams.get("token"), {
            maxLength: 120,
            fallback: "",
            allowEmpty: true
          });

          if (!roomId || !sessionId || !joinToken) {
            return json({ ok: false, error: "Room id, session id, and join token are required." }, 400);
          }

          return proxyPixelSnakeSocketUpgrade(env, { roomId, sessionId, joinToken });
        }

        return notFound();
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
          if (!(await hasPrivilegedAccess(request, env))) {
            return json({ ok: false, error: "Admin access is required." }, 403);
          }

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
      case "site-builder": {
        if (request.method === "GET") {
          const draft = await readBuilderDraft(env, PUBLIC_SITE_BUILDER_KEY);
          return json(
            {
              ok: true,
              playerKey: PUBLIC_SITE_BUILDER_KEY,
              draft: draft?.draft || {},
              updatedAt: draft?.updatedAt || null,
              editable: await hasPrivilegedAccess(request, env)
            },
            200
          );
        }

        if (request.method === "POST") {
          if (!(await hasPrivilegedAccess(request, env))) {
            return json({ ok: false, error: "Admin access is required." }, 403);
          }

          const body = await parseJsonBody(request);
          const draft = await saveBuilderDraft(env, PUBLIC_SITE_BUILDER_KEY, body?.draft ?? body);
          return json(
            {
              ok: true,
              playerKey: PUBLIC_SITE_BUILDER_KEY,
              draft: draft.draft,
              updatedAt: draft.updatedAt,
              editable: true
            },
            200
          );
        }

        return methodNotAllowed(["GET", "POST", "OPTIONS"]);
      }
      case "contact": {
        if (request.method === "GET") {
          if (!(await hasPrivilegedAccess(request, env))) {
            return json({ ok: false, error: "Admin access is required." }, 403);
          }

          const limit = sanitizeLimit(url.searchParams.get("limit"), 20, 60);
          return json({ ok: true, messages: await listContactMessages(env, limit) }, 200);
        }

        if (request.method === "POST") {
          const body = await parseJsonBody(request);
          const message = await createContactMessage(env, body);
          return json({ ok: true, message }, 201);
        }

        return methodNotAllowed(["GET", "POST", "OPTIONS"]);
      }
      case "pixel-wall": {
        const viewer = await getViewerContext(env, request);
        if (request.method === "GET") {
          const limit = sanitizeLimit(url.searchParams.get("limit"));
          const posts = await listWallPosts(env, limit);
          return json(
            {
              ok: true,
              posts: posts.map((post) => serializeWallPostForViewer(post, viewer)),
              items: posts.map((post) => serializeWallPostForViewer(post, viewer)),
              total: posts.length
            },
            200,
            responseHeaders(viewer.setCookie)
          );
        }

        if (request.method === "POST") {
          const body = await parseJsonBody(request);
          const postingViewer = await getViewerContext(env, request, body);
          const post = await createWallPost(env, body, postingViewer);
          return json({ ok: true, post: serializeWallPostForViewer(post, postingViewer) }, 201, responseHeaders(postingViewer.setCookie));
        }

        if (request.method === "DELETE" && resourceId) {
          const removed = await deleteWallPost(env, resourceId, viewer);
          return json({ ok: true, post: serializeWallPostForViewer(removed, viewer) }, 200, responseHeaders(viewer.setCookie));
        }

        return methodNotAllowed(["GET", "POST", "DELETE", "OPTIONS"]);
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
        const viewer = await getViewerContext(env, request);
        if (request.method === "GET") {
          const limit = sanitizeLimit(url.searchParams.get("limit"), 25, 60);
          const room = url.searchParams.get("room");
          const messages = await listChatroomMessages(env, { room, limit });
          return json(
            {
              ok: true,
              room: sanitizeRoom(room),
              messages: messages.map((message) => serializeChatroomMessageForViewer(message, viewer))
            },
            200,
            responseHeaders(viewer.setCookie)
          );
        }

        if (request.method === "POST") {
          const body = await parseJsonBody(request);
          const postingViewer = await getViewerContext(env, request, body);
          const message = await createChatroomMessage(env, body, postingViewer);
          return json({ ok: true, message: serializeChatroomMessageForViewer(message, postingViewer) }, 201, responseHeaders(postingViewer.setCookie));
        }

        if (request.method === "DELETE" && resourceId) {
          const message = await deleteChatroomMessage(env, resourceId, viewer);
          return json({ ok: true, message: serializeChatroomMessageForViewer(message, viewer) }, 200, responseHeaders(viewer.setCookie));
        }

        return methodNotAllowed(["GET", "POST", "DELETE", "OPTIONS"]);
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
