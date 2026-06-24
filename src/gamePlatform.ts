import rawCatalog from "./data/game-catalog.js";

export type LeaderboardWindow = "daily" | "weekly" | "all-time";

export type GameCatalogEntry = {
  slug: string;
  name: string;
  tag: string;
  summary: string;
  description: string;
  featured: boolean;
  categories: string[];
  schoolSafe: boolean;
  compatibility: {
    desktop: boolean;
    mobile: boolean;
    chromebook: boolean;
    keyboard: boolean;
    touch: boolean;
    mouse: boolean;
    controller: boolean;
    lowSpec: boolean;
  };
  competition: {
    metric: string;
    metricLabel: string;
    asyncChallenges: boolean;
    realtime: boolean;
    modes: string[];
  };
  scoreValidation: {
    maxScore: number;
    maxPerMinute: number;
  };
};

export type PlayerProfile = {
  playerKey: string;
  displayName: string;
  cosmeticsInventory: string[];
  unlockedCosmetics: string[];
  loadouts: Record<string, string>;
  equippedLoadout: string | null;
  achievements: string[];
  progression: {
    totalRuns: number;
    totalScore: number;
    favoriteGame: string | null;
  };
};

export type LeaderboardEntry = {
  id: string;
  game: string;
  mode: string;
  playerKey: string;
  playerName: string;
  score: number;
  validationStatus: "accepted" | "flagged";
  proofRef: string | null;
  createdAt: string;
};

export type ChallengeEntry = {
  id: string;
  game: string;
  mode: string;
  challengerKey: string;
  challengerName: string;
  targetKey: string | null;
  targetName: string | null;
  scoreToBeat: number;
  state: "open" | "won" | "expired";
  winnerKey: string | null;
  winnerName: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
};

export type CatalogApiPayload = {
  ok: boolean;
  games: GameCatalogEntry[];
  featured: GameCatalogEntry[];
  categories: string[];
  schoolSafe: GameCatalogEntry[];
  popular: GameCatalogEntry[];
  recent: GameCatalogEntry[];
};

export type ProfileApiPayload = {
  ok: boolean;
  profile: PlayerProfile;
};

export type LeaderboardsApiPayload = {
  ok: boolean;
  game?: string;
  mode?: string;
  window: LeaderboardWindow;
  entries: LeaderboardEntry[];
  leaderboardsByMode: Record<string, LeaderboardEntry[]>;
};

export type ChallengesApiPayload = {
  ok: boolean;
  challenges: ChallengeEntry[];
};

export const gameCatalog = rawCatalog as GameCatalogEntry[];
export const featuredGameCatalog = gameCatalog.filter((game) => game.featured);
export const schoolSafeCatalog = gameCatalog.filter((game) => game.schoolSafe);
export const gameCatalogBySlug = new Map(gameCatalog.map((game) => [game.slug, game]));
export const catalogCategories = Array.from(
  new Set(gameCatalog.flatMap((game) => game.categories))
).sort((left, right) => left.localeCompare(right));

export function getGameCatalogEntry(slug: string | null | undefined) {
  if (!slug) {
    return null;
  }

  return gameCatalogBySlug.get(slug) ?? null;
}

export function formatWindowLabel(window: LeaderboardWindow) {
  switch (window) {
    case "daily":
      return "Daily";
    case "weekly":
      return "Weekly";
    default:
      return "All time";
  }
}

export function formatModeLabel(mode: string) {
  return mode
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function getLegacyGamePath(slug: string) {
  return `/memory-wall-react/pixel-games/${slug}/`;
}

export function getGameRoute(slug: string) {
  return `/play/${slug}/`;
}

export function filterCatalogGames(
  games: GameCatalogEntry[],
  {
    search,
    category,
    schoolSafeOnly
  }: {
    search: string;
    category: string;
    schoolSafeOnly?: boolean;
  }
) {
  const normalizedSearch = search.trim().toLowerCase();

  return games.filter((game) => {
    if (schoolSafeOnly && !game.schoolSafe) {
      return false;
    }

    if (category !== "all" && !game.categories.includes(category)) {
      return false;
    }

    if (!normalizedSearch) {
      return true;
    }

    return [game.name, game.summary, game.description, ...game.categories]
      .join(" ")
      .toLowerCase()
      .includes(normalizedSearch);
  });
}
