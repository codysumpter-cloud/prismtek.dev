export const PIXEL_SNAKE_MODE_LIVE_RANKED = "live-ranked";
export const PIXEL_SNAKE_MODE_PRACTICE = "practice-bots";
export const PIXEL_SNAKE_MODE_LEGACY_ARENA = "arena";
export const PIXEL_SNAKE_DEFAULT_SURFACED_MODE = PIXEL_SNAKE_MODE_LIVE_RANKED;

const pixelSnakeSchemaReady = new WeakSet();
const pixelSnakeSchemaInFlight = new WeakMap();

const PIXEL_SNAKE_MODE_SET = new Set([
  PIXEL_SNAKE_MODE_LIVE_RANKED,
  PIXEL_SNAKE_MODE_PRACTICE,
  PIXEL_SNAKE_MODE_LEGACY_ARENA
]);

function createId(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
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

function parseJson(text, fallback = null) {
  if (typeof text !== "string" || !text) {
    return fallback;
  }

  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

export function createPixelSnakeMatchSummaryId() {
  return createId("pixel-snake-summary");
}

export function normalizePixelSnakeLiveMode(mode) {
  if (typeof mode !== "string") {
    return PIXEL_SNAKE_DEFAULT_SURFACED_MODE;
  }

  const normalized = mode.trim().toLowerCase();
  return PIXEL_SNAKE_MODE_SET.has(normalized) ? normalized : PIXEL_SNAKE_DEFAULT_SURFACED_MODE;
}

export async function ensurePixelSnakeLiveSchema(db) {
  if (!db) {
    return;
  }

  if (pixelSnakeSchemaReady.has(db)) {
    return;
  }

  const inFlight = pixelSnakeSchemaInFlight.get(db);
  if (inFlight) {
    await inFlight;
    return;
  }

  const bootstrap = (async () => {
    const statements = [
      `
        CREATE TABLE IF NOT EXISTS pixel_snake_match_summaries (
          id TEXT PRIMARY KEY,
          match_id TEXT NOT NULL,
          room_id TEXT NOT NULL,
          player_key TEXT NOT NULL,
          display_name TEXT NOT NULL,
          mode TEXT NOT NULL,
          score INTEGER NOT NULL,
          placement INTEGER NOT NULL,
          player_count INTEGER NOT NULL,
          started_at TEXT NOT NULL,
          ended_at TEXT NOT NULL,
          summary_json TEXT NOT NULL,
          claimed_run_id TEXT,
          created_at TEXT NOT NULL
        )
      `,
      "CREATE INDEX IF NOT EXISTS idx_pixel_snake_match_summaries_player_ended_at ON pixel_snake_match_summaries (player_key, ended_at DESC)",
      "CREATE INDEX IF NOT EXISTS idx_pixel_snake_match_summaries_claimed_run_id ON pixel_snake_match_summaries (claimed_run_id)"
    ];

    for (const statement of statements) {
      await execSql(db, statement);
    }

    await ensureTableColumn(db, "pixel_snake_match_summaries", "claimed_run_id", "TEXT");
    pixelSnakeSchemaReady.add(db);
  })();

  pixelSnakeSchemaInFlight.set(db, bootstrap);

  try {
    await bootstrap;
  } finally {
    pixelSnakeSchemaInFlight.delete(db);
  }
}

export function normalizePixelSnakeMatchSummaryRow(row) {
  if (!row) {
    return null;
  }

  const summary = parseJson(row.summary_json ?? row.summaryJson, {});
  return {
    id: row.id,
    matchId: row.match_id ?? row.matchId,
    roomId: row.room_id ?? row.roomId,
    playerKey: row.player_key ?? row.playerKey,
    displayName: row.display_name ?? row.displayName,
    mode: row.mode,
    score: Number(row.score ?? summary.score ?? 0),
    placement: Number(row.placement ?? summary.placement ?? 0),
    playerCount: Number(row.player_count ?? row.playerCount ?? summary.playerCount ?? 0),
    startedAt: row.started_at ?? row.startedAt,
    endedAt: row.ended_at ?? row.endedAt,
    claimedRunId: row.claimed_run_id ?? row.claimedRunId ?? null,
    createdAt: row.created_at ?? row.createdAt,
    summary
  };
}

export async function savePixelSnakeMatchSummary(db, summary) {
  if (!db) {
    throw new Error("Pixel Snake summaries require D1.");
  }

  await ensurePixelSnakeLiveSchema(db);
  await db
    .prepare(
      `
        INSERT INTO pixel_snake_match_summaries (
          id, match_id, room_id, player_key, display_name, mode, score,
          placement, player_count, started_at, ended_at, summary_json, claimed_run_id, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
    )
    .bind(
      summary.id,
      summary.matchId,
      summary.roomId,
      summary.playerKey,
      summary.displayName,
      normalizePixelSnakeLiveMode(summary.mode),
      Number(summary.score || 0),
      Number(summary.placement || 0),
      Number(summary.playerCount || 0),
      summary.startedAt,
      summary.endedAt,
      JSON.stringify(summary.summary || {}),
      summary.claimedRunId || null,
      summary.createdAt
    )
    .run();
}

export async function findPixelSnakeMatchSummary(db, proofRef, playerKey) {
  if (!db || typeof proofRef !== "string" || !proofRef.trim() || typeof playerKey !== "string" || !playerKey.trim()) {
    return null;
  }

  await ensurePixelSnakeLiveSchema(db);
  const row = await db
    .prepare(
      `
        SELECT id, match_id, room_id, player_key, display_name, mode, score, placement,
               player_count, started_at, ended_at, summary_json, claimed_run_id, created_at
        FROM pixel_snake_match_summaries
        WHERE id = ? AND player_key = ?
        LIMIT 1
      `
    )
    .bind(proofRef.trim(), playerKey.trim())
    .first();

  return normalizePixelSnakeMatchSummaryRow(row);
}

export async function claimPixelSnakeMatchSummary(db, proofRef, playerKey, runId) {
  if (!db) {
    throw new Error("Pixel Snake summaries require D1.");
  }

  const summary = await findPixelSnakeMatchSummary(db, proofRef, playerKey);
  if (!summary) {
    return null;
  }

  if (summary.claimedRunId && summary.claimedRunId !== runId) {
    return {
      ...summary,
      claimConflict: true
    };
  }

  if (!summary.claimedRunId) {
    await db
      .prepare(
        `
          UPDATE pixel_snake_match_summaries
          SET claimed_run_id = ?
          WHERE id = ? AND player_key = ?
        `
      )
      .bind(runId, summary.id, summary.playerKey)
      .run();
  }

  return {
    ...summary,
    claimedRunId: runId,
    claimConflict: false
  };
}
