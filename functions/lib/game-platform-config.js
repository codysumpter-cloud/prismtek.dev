import gameCatalog from "../../src/data/game-catalog.js";

export const GAME_CATALOG = gameCatalog;
export const GAME_CATALOG_BY_SLUG = new Map(GAME_CATALOG.map((game) => [game.slug, game]));
export const LEADERBOARD_WINDOWS = ["daily", "weekly", "all-time"];

export function getGameCatalogEntry(slug) {
  if (typeof slug !== "string" || !slug) {
    return null;
  }

  return GAME_CATALOG_BY_SLUG.get(slug) ?? null;
}

export function getCatalogCategories() {
  return Array.from(new Set(GAME_CATALOG.flatMap((game) => game.categories))).sort((left, right) =>
    left.localeCompare(right)
  );
}

export function startOfLeaderboardWindow(window, now = new Date()) {
  const current = new Date(now);
  current.setMilliseconds(0);

  if (window === "daily") {
    current.setHours(0, 0, 0, 0);
    return current.toISOString();
  }

  if (window === "weekly") {
    const day = current.getUTCDay();
    const diff = day === 0 ? 6 : day - 1;
    current.setUTCDate(current.getUTCDate() - diff);
    current.setUTCHours(0, 0, 0, 0);
    return current.toISOString();
  }

  return null;
}

export function sanitizeLeaderboardWindow(value) {
  return LEADERBOARD_WINDOWS.includes(value) ? value : "all-time";
}

export function normalizeMode(mode, game) {
  if (typeof mode !== "string" || !mode.trim()) {
    return game?.competition?.modes?.[0] || "standard";
  }

  const normalized = mode.trim().toLowerCase();
  if (!game?.competition?.modes?.includes(normalized)) {
    return game?.competition?.modes?.[0] || normalized;
  }

  return normalized;
}

export function validateScorePayload(game, score, payload = {}) {
  const flags = [];

  if (!game) {
    return {
      accepted: false,
      flags: ["unknown-game"]
    };
  }

  if (!Number.isFinite(score) || score <= 0) {
    return {
      accepted: false,
      flags: ["invalid-score"]
    };
  }

  if (score > game.scoreValidation.maxScore) {
    flags.push("score-over-max");
  }

  const durationMs = Number.parseInt(String(payload.durationMs ?? 0), 10);
  if (Number.isFinite(durationMs) && durationMs > 0) {
    const scorePerMinute = Math.round(score / (durationMs / 60000));
    if (scorePerMinute > game.scoreValidation.maxPerMinute) {
      flags.push("score-rate-too-high");
    }
  }

  if (game.slug === "flappy-pixel") {
    const gatesCleared = Number.parseInt(String(payload.gatesCleared ?? score), 10);
    const taps = Number.parseInt(String(payload.taps ?? 0), 10);
    if (gatesCleared !== score) {
      flags.push("flappy-score-mismatch");
    }
    if (Number.isFinite(taps) && taps > 0 && taps < score) {
      flags.push("flappy-taps-too-low");
    }
  }

  return {
    accepted: flags.length === 0,
    flags
  };
}
