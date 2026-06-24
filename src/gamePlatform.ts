import rawCatalog from "./data/game-catalog.js";
import gameGuides, { type CabinetGuide } from "./data/game-guides";

export type LeaderboardWindow = "daily" | "weekly" | "all-time";

export type GameCatalogEntry = {
  slug: string;
  name: string;
  tag: string;
  summary: string;
  description: string;
  featured: boolean;
  nativeOnly?: boolean;
  aliases?: string[];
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

export type CabinetBadge = {
  label: string;
  tone: "arcade" | "play" | "warn" | "muted";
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

export function getGameRuntimePath(slug: string, options?: { embed?: boolean }) {
  const search = new URLSearchParams();
  if (options?.embed) {
    search.set("embed", "1");
  }

  const query = search.toString();
  return `/memory-wall-react/pixel-games/${slug}/${query ? `?${query}` : ""}`;
}

export function getLegacyGamePath(slug: string) {
  return getGameRuntimePath(slug);
}

export function getGameRoute(slug: string) {
  return `/play/${slug}/`;
}

export function getCabinetGuide(game: GameCatalogEntry): CabinetGuide {
  const guide = gameGuides[game.slug];
  if (guide) {
    return guide;
  }

  return {
    objective: `Push a strong ${game.competition.metricLabel} run without wasting resets.`,
    startPrompt: "Start the game, choose the controls that feel best, and get a clean first run on the board.",
    masteryPrompt: "Strong arcade runs come from reading the next beat early instead of correcting late.",
    leaderboardPrompt: `The wall tracks ${game.competition.metricLabel}, so clean consistency climbs faster than chaotic hero plays.`
  };
}

export function getSupportedInputLabels(game: GameCatalogEntry) {
  const labels = [];
  if (game.compatibility.keyboard) {
    labels.push("Keyboard");
  }
  if (game.compatibility.mouse) {
    labels.push("Mouse");
  }
  if (game.compatibility.touch) {
    labels.push("Touch");
  }
  if (game.compatibility.controller) {
    labels.push("Controller");
  }
  return labels;
}

export function getDeviceLabels(game: GameCatalogEntry) {
  const labels = [];
  if (game.compatibility.mobile) {
    labels.push("Mobile");
  }
  if (game.compatibility.desktop) {
    labels.push("Desktop");
  }
  if (game.compatibility.chromebook) {
    labels.push("Chromebook");
  }
  if (game.compatibility.lowSpec) {
    labels.push("Low-spec");
  }
  return labels;
}

export function buildCabinetBadges(game: GameCatalogEntry): CabinetBadge[] {
  const badges: CabinetBadge[] = [
    {
      label: game.schoolSafe ? "School safe" : "Arcade",
      tone: game.schoolSafe ? "play" : "muted"
    },
    {
      label: game.competition.asyncChallenges ? "Async duels" : "Solo runs",
      tone: "arcade"
    }
  ];

  if (game.competition.realtime) {
    badges.push({
      label: "Realtime PvP",
      tone: "warn"
    });
  }

  if (game.compatibility.chromebook) {
    badges.push({
      label: "Chromebook-ready",
      tone: "muted"
    });
  }

  return badges;
}

export function getCabinetTempo(game: GameCatalogEntry) {
  if (game.categories.includes("runner") || game.categories.includes("arcade")) {
    return "Quick retries";
  }
  if (game.categories.includes("puzzle") || game.categories.includes("strategy")) {
    return "Calm reads";
  }
  if (game.categories.includes("survival")) {
    return "Endurance push";
  }
  return "Fast sessions";
}

export function getQuickStartSteps(game: GameCatalogEntry) {
  const controlLabels = getSupportedInputLabels(game);
  const guide = getCabinetGuide(game);
  const startWith = controlLabels.length
    ? `Start the game, then use ${controlLabels.slice(0, 2).join(" or ")} to make your first move.`
    : "Start the game and make your first move.";

  const steps = [guide.startPrompt, startWith];

  if (game.competition.metricLabel) {
    steps.push(`Your best runs post to the ${game.competition.metricLabel} boards automatically.`);
  }

  if (game.competition.asyncChallenges) {
    steps.push("Open a duel after a strong run to challenge friends asynchronously.");
  } else {
    steps.push("Use the live boards to chase personal bests and site-wide rank.");
  }

  return steps;
}

export function getCabinetSummary(game: GameCatalogEntry) {
  const inputs = getSupportedInputLabels(game).join(", ");
  const modes =
    game.competition.modes.length === 1
      ? formatModeLabel(game.competition.modes[0])
      : `${game.competition.modes.length} modes`;

  return `${getCabinetTempo(game)} | ${modes}${inputs ? ` | ${inputs}` : ""}`;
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
