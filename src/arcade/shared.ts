export const APP_CLIENT_VERSION = "arcade-react-v1";

export const ACTIVE_ARCADE_GAME_IDS = [
  "flappy-pixel",
  "crossy-pixel",
  "pixel-snake",
  "neon-brick-breaker",
  "pixel-stacker"
] as const;

export type GameId = (typeof ACTIVE_ARCADE_GAME_IDS)[number];
export type LeaderboardPeriod = "daily" | "weekly" | "all-time";
export type SubmissionStatus = "accepted" | "duplicate" | "rejected";

export type GameDefinition = {
  id: GameId;
  slug: string;
  name: string;
  shortPitch: string;
  longPitch: string;
  accent: string;
  atmosphere: string;
  controls: string[];
  defaultMode: string;
  modes: Array<{
    id: string;
    label: string;
    description: string;
  }>;
  challengeCopy: string;
};

export const ACTIVE_ARCADE_GAMES: Record<GameId, GameDefinition> = {
  "flappy-pixel": {
    id: "flappy-pixel",
    slug: "flappy-pixel",
    name: "Flappy Pixel",
    shortPitch: "Snap through the skyline, chase medals, and race your best ghost.",
    longPitch:
      "A crisp one-button flyer with fair hitboxes, better pacing, medal tiers, a daily seed, and a replay loop that stays fast on desktop and mobile.",
    accent: "#75ffbb",
    atmosphere: "Sunrise skyline | medal chase | glassy CRT clouds",
    controls: [
      "Tap, click, or press Space to flap",
      "P pauses instantly",
      "Ghost replay follows your best local run"
    ],
    defaultMode: "daily",
    modes: [
      {
        id: "arcade",
        label: "Arcade",
        description: "Open score attack with escalating pipe pressure."
      },
      {
        id: "daily",
        label: "Daily seed",
        description: "A shared seeded obstacle order for public score racing."
      }
    ],
    challengeCopy: "Beat the shared skyline seed before the day rolls over."
  },
  "crossy-pixel": {
    id: "crossy-pixel",
    slug: "crossy-pixel",
    name: "Crossy Pixel",
    shortPitch: "Climb a chaotic castle tower room by room.",
    longPitch:
      "A vertical room-based climber with moving platforms, crushers, cannons, bounce pads, risky doors, collectible relics, and checkpoint-friendly public score chasing.",
    accent: "#ffd166",
    atmosphere: "Moonstone keep | trap gears | tower climb",
    controls: [
      "Move with Arrow keys or touch buttons",
      "Jump with Space or tap jump",
      "Castle mode favors reading the full room before moving"
    ],
    defaultMode: "castle",
    modes: [
      {
        id: "castle",
        label: "Castle",
        description: "Room-to-room tower climb with hazards and route choices."
      }
    ],
    challengeCopy: "Scale the tower-of-the-day and outlast the hazard churn."
  },
  "pixel-snake": {
    id: "pixel-snake",
    slug: "pixel-snake",
    name: "Pixel Snake",
    shortPitch: "Live PvP snake with boost cuts, death drops, and real browser arenas.",
    longPitch:
      "A live multiplayer Snake.io-style arena with server-authoritative movement, real human opponents, readable pixel combat, comeback drops, and ranked runs that only land from verified room summaries.",
    accent: "#ff7b7b",
    atmosphere: "Noon neon | hazard tape | live arena",
    controls: [
      "Move with Arrow keys, WASD, or drag to aim",
      "Hold Shift or boost to trade mass for speed",
      "Cut live opponents, steal death drops, and own the room"
    ],
    defaultMode: "live-ranked",
    modes: [
      {
        id: "live-ranked",
        label: "Live ranked",
        description: "Server-authoritative PvP against other people in a live arena."
      },
      {
        id: "arena",
        label: "Legacy arena",
        description: "Legacy local bot-mode runs kept separate for backward compatibility."
      }
    ],
    challengeCopy: "Queue into the live arena and turn scraps into streaks."
  },
  "neon-brick-breaker": {
    id: "neon-brick-breaker",
    slug: "neon-brick-breaker",
    name: "Neon Brick Breaker",
    shortPitch: "Fast paddle control, clean waves, and modifier spikes.",
    longPitch:
      "A short-session brick breaker with responsive paddle reads, multiball bursts, width boosts, and wave clears tuned for public leaderboard chasing.",
    accent: "#7ce2ff",
    atmosphere: "Circuit bricks | glassy neon | arcade burst",
    controls: [
      "Move with pointer, touch, or Arrow keys",
      "Tap, click, or press Space to launch",
      "Catch wide and multiball powerups to push deeper waves"
    ],
    defaultMode: "survival",
    modes: [
      {
        id: "survival",
        label: "Survival",
        description: "Wave clears and combo value under rising pressure."
      }
    ],
    challengeCopy: "Clear one more wave before the stack collapses."
  },
  "pixel-stacker": {
    id: "pixel-stacker",
    slug: "pixel-stacker",
    name: "Pixel Stacker",
    shortPitch: "Snap moving slabs into a wobbling tower and hold your nerve.",
    longPitch:
      "A replay-heavy timing game where perfect drops keep width, bad trims shrink the tower, and every steady run turns into a clean public score chase.",
    accent: "#c9a4ff",
    atmosphere: "Candy lights | dusk skyline | impossible towers",
    controls: [
      "Tap, click, or press Space to lock each layer",
      "Perfect drops keep your width and stability",
      "Misses trim the tower and increase wobble pressure"
    ],
    defaultMode: "tower",
    modes: [
      {
        id: "tower",
        label: "Tower",
        description: "Pure stacking score attack with escalating pace."
      }
    ],
    challengeCopy: "Build higher than the wobble can handle."
  }
};

export const ACTIVE_ARCADE_GAME_ORDER = ACTIVE_ARCADE_GAME_IDS.map((id) => ACTIVE_ARCADE_GAMES[id]);

export function getActiveArcadeGame(slug: string | null | undefined) {
  if (!slug) {
    return null;
  }

  return ACTIVE_ARCADE_GAME_ORDER.find((game) => game.slug === slug) || null;
}

export function getActiveArcadeGamePath(gameId: GameId) {
  return `/play/${ACTIVE_ARCADE_GAMES[gameId].slug}/`;
}

const BLOCKED_DISPLAY_TERMS = [
  /f+u+c+k+/i,
  /s+h+i+t+/i,
  /b+i+t+c+h+/i,
  /a+s+s+h+o+l+e+/i,
  /d+i+c+k+/i,
  /c+u+n+t+/i,
  /n+i+g+/i,
  /f+a+g+/i
];

export function cleanDisplayNameInput(value: string | undefined) {
  return (value ?? "")
    .replace(/[^\p{L}\p{N} ._-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 18);
}

export function isDisplayNameAllowed(value: string | undefined) {
  const cleaned = cleanDisplayNameInput(value);
  return cleaned.length >= 3 && !BLOCKED_DISPLAY_TERMS.some((pattern) => pattern.test(cleaned));
}

export function normalizeDisplayNameCandidate(value: string | undefined, playerId = "guest") {
  const cleaned = cleanDisplayNameInput(value);
  if (isDisplayNameAllowed(cleaned)) {
    return cleaned;
  }

  const suffix = playerId.replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase() || "0000";
  return `Guest-${suffix}`;
}

type FlappyStats = {
  durationMs: number;
  flaps: number;
  gates: number;
  bonusStars: number;
  nearMisses: number;
  chainPeak: number;
  collisions: number;
  seed: string;
};

type CrossyStats = {
  durationMs: number;
  floors: number;
  coins: number;
  stomps: number;
  doors: number;
  heartsLeft: number;
  checkpoints: number;
  seed: string;
  mode: "castle";
};

type SnakeStats = {
  mode?: "live-ranked" | "arena" | "practice-bots";
  proofType?: "pixel-snake-match-summary";
  durationMs: number;
  pellets: number;
  kills: number;
  boostBursts: number;
  boostFrames?: number;
  topLength: number;
  deathDropsClaimed: number;
  placement?: number;
  playerCount?: number;
  botsSurvived?: number;
};

type BrickBreakerStats = {
  durationMs: number;
  bricksBroken: number;
  combos: number;
  powerups: number;
  levelsCleared: number;
  livesLeft: number;
};

type StackerStats = {
  durationMs: number;
  layersPlaced: number;
  perfectPlacements: number;
  stabilityBonuses: number;
  towerHeight: number;
  wobbles: number;
};

export interface GameStatsMap {
  "flappy-pixel": FlappyStats;
  "crossy-pixel": CrossyStats;
  "pixel-snake": SnakeStats;
  "neon-brick-breaker": BrickBreakerStats;
  "pixel-stacker": StackerStats;
}

export interface ValidationResult {
  accepted: boolean;
  normalizedScore: number;
  reasons: string[];
}

export interface ScoreSubmissionPayload<G extends GameId = GameId> {
  gameId: G;
  runId: string;
  proofRef?: string;
  playerId?: string;
  guestToken?: string;
  displayName?: string;
  score: number;
  stats: GameStatsMap[G];
  clientVersion: string;
  endedAt: string;
  challengeId?: string;
  mode?: string;
}

export interface ArcadeSubmissionRecord<G extends GameId = GameId> {
  id: string;
  runId: string;
  proofRef?: string;
  gameId: G;
  playerId: string;
  displayName: string;
  clientScore: number;
  score: number;
  stats: GameStatsMap[G];
  createdAt: string;
  endedAt: string;
  challengeId?: string;
  mode?: string;
  clientVersion: string;
  validation: ValidationResult;
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  displayName: string;
  gameId: GameId;
  score: number;
  createdAt: string;
  challengeId?: string;
  detail: string;
}

export interface ActivityEntry {
  id: string;
  gameId: GameId;
  displayName: string;
  score: number;
  createdAt: string;
  detail: string;
  challengeId?: string;
}

export interface DailyChallenge {
  id: string;
  gameId: GameId;
  title: string;
  description: string;
  seed: string;
}

export interface ArcadeBootstrapResponse {
  now: string;
  playerId: string;
  displayName: string;
  featuredChallenge: DailyChallenge;
  personalBests: Partial<Record<GameId, number>>;
  topGlobal: LeaderboardEntry[];
  recentActivity: ActivityEntry[];
  gameSummaries: Record<
    GameId,
    {
      topDaily: LeaderboardEntry | null;
      topAllTime: LeaderboardEntry | null;
      totalRuns: number;
      recentRuns: number;
    }
  >;
}

export interface GameLeaderboardResponse {
  gameId: GameId;
  challenge: DailyChallenge;
  personalBest: number | null;
  leaderboard: Record<LeaderboardPeriod, LeaderboardEntry[]>;
  recentActivity: ActivityEntry[];
}

export interface ScoreSubmissionResponse {
  status: SubmissionStatus;
  duplicate: boolean;
  submission?: ArcadeSubmissionRecord;
  ranks?: Partial<Record<LeaderboardPeriod | "global", number>>;
  personalBest?: number;
  personalBestDelta?: number;
  validation: ValidationResult;
}

function asFiniteNumber(value: number) {
  return Number.isFinite(value) ? value : 0;
}

function floorInt(value: number) {
  return Math.max(0, Math.floor(asFiniteNumber(value)));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function computeSnakePlacementBonus(placement: number | undefined, playerCount: number | undefined) {
  const safePlayerCount = clamp(floorInt(playerCount ?? 1), 1, 12);
  const safePlacement = clamp(floorInt(placement ?? safePlayerCount), 1, safePlayerCount);
  const outranked = Math.max(0, safePlayerCount - safePlacement);
  return outranked * 140 + (safePlacement === 1 ? 320 : 0);
}

export function computeCanonicalScore<G extends GameId>(gameId: G, stats: GameStatsMap[G]) {
  switch (gameId) {
    case "flappy-pixel": {
      const typed = stats as FlappyStats;
      return floorInt(typed.gates) * 100 + floorInt(typed.bonusStars) * 40 + floorInt(typed.nearMisses) * 15 + floorInt(typed.chainPeak) * 20;
    }
    case "crossy-pixel": {
      const typed = stats as CrossyStats;
      return floorInt(typed.floors) * 120 + floorInt(typed.coins) * 18 + floorInt(typed.stomps) * 35 + floorInt(typed.doors) * 30 + floorInt(typed.checkpoints) * 50 + floorInt(typed.heartsLeft) * 40;
    }
    case "pixel-snake": {
      const typed = stats as SnakeStats;
      if (typed.mode === "live-ranked") {
        return (
          floorInt(typed.durationMs / 1000) * 4 +
          floorInt(typed.pellets) * 8 +
          floorInt(typed.kills) * 240 +
          Math.max(0, floorInt(typed.topLength) - 18) * 20 +
          floorInt(typed.deathDropsClaimed) * 45 +
          floorInt((typed.boostFrames ?? 0) / 30) +
          computeSnakePlacementBonus(typed.placement, typed.playerCount)
        );
      }
      return (
        floorInt(typed.durationMs / 1000) +
        floorInt(typed.pellets) * 10 +
        floorInt(typed.kills) * 220 +
        Math.max(0, floorInt(typed.topLength) - 8) * 18 +
        floorInt(typed.deathDropsClaimed) * 60 +
        floorInt(typed.botsSurvived ?? 0) * 5
      );
    }
    case "neon-brick-breaker": {
      const typed = stats as BrickBreakerStats;
      return floorInt(typed.bricksBroken) * 18 + floorInt(typed.combos) * 40 + floorInt(typed.powerups) * 35 + floorInt(typed.levelsCleared) * 200 + floorInt(typed.livesLeft) * 120;
    }
    case "pixel-stacker": {
      const typed = stats as StackerStats;
      return Math.max(
        0,
        floorInt(typed.layersPlaced) * 60 +
          floorInt(typed.perfectPlacements) * 90 +
          floorInt(typed.stabilityBonuses) * 55 +
          floorInt(typed.towerHeight) * 4 -
          floorInt(typed.wobbles) * 10
      );
    }
  }
}

export function validateScoreSubmission<G extends GameId>(payload: ScoreSubmissionPayload<G>): ValidationResult {
  const normalizedScore = computeCanonicalScore(payload.gameId, payload.stats);
  const reasons: string[] = [];
  const clientScore = floorInt(payload.score);

  if (!payload.runId || payload.runId.trim().length < 6) {
    reasons.push("Run id is missing or too short.");
  }
  if (!payload.clientVersion) {
    reasons.push("Client version is missing.");
  }
  if (!payload.endedAt || Number.isNaN(Date.parse(payload.endedAt))) {
    reasons.push("Ended-at timestamp is invalid.");
  }
  if (Math.abs(clientScore - normalizedScore) > 0) {
    reasons.push("Client score did not match the canonical score.");
  }

  switch (payload.gameId) {
    case "flappy-pixel": {
      const stats = payload.stats as FlappyStats;
      if (stats.durationMs < 750 || stats.durationMs > 10 * 60_000) {
        reasons.push("Flappy duration fell outside the allowed range.");
      }
      if (stats.flaps < stats.gates + 1 || stats.flaps > stats.durationMs / 25) {
        reasons.push("Flap count is implausible for the run length.");
      }
      if (stats.collisions > 1 || stats.collisions < 0) {
        reasons.push("Collision count is invalid.");
      }
      if (stats.gates > Math.ceil(stats.durationMs / 620)) {
        reasons.push("Too many gates were claimed for the run duration.");
      }
      if (stats.bonusStars > stats.gates || stats.nearMisses > stats.gates * 2) {
        reasons.push("Bonus counts exceeded the run envelope.");
      }
      if (stats.chainPeak > stats.gates) {
        reasons.push("Chain peak exceeded gates passed.");
      }
      break;
    }
    case "crossy-pixel": {
      const stats = payload.stats as CrossyStats;
      if (stats.mode !== "castle") {
        reasons.push("Crossy mode was not recognized.");
      }
      if (stats.durationMs < 2_000 || stats.durationMs > 15 * 60_000) {
        reasons.push("Crossy duration fell outside the allowed range.");
      }
      if (stats.floors > Math.ceil(stats.durationMs / 750)) {
        reasons.push("Floor count is too high for the elapsed time.");
      }
      if (stats.coins > stats.floors * 3 + 12) {
        reasons.push("Coin count exceeded what the rooms could generate.");
      }
      if (stats.stomps > stats.floors * 2 + 6) {
        reasons.push("Stomp count exceeded the tower envelope.");
      }
      if (stats.doors > stats.floors || stats.checkpoints > stats.floors) {
        reasons.push("Door or checkpoint counts were inconsistent.");
      }
      if (stats.heartsLeft < 0 || stats.heartsLeft > 3) {
        reasons.push("Heart count was invalid.");
      }
      break;
    }
    case "pixel-snake": {
      const stats = payload.stats as SnakeStats;
      const snakeMode = payload.mode ?? stats.mode ?? "arena";
      if (snakeMode === "live-ranked") {
        if (stats.mode !== "live-ranked") {
          reasons.push("Snake ranked mode was not recognized.");
        }
        if (stats.proofType !== "pixel-snake-match-summary") {
          reasons.push("Snake ranked proof type was missing.");
        }
        if (stats.durationMs < 2_500 || stats.durationMs > 20 * 60_000) {
          reasons.push("Snake ranked duration fell outside the allowed range.");
        }
        if (stats.playerCount === undefined || floorInt(stats.playerCount) < 1 || floorInt(stats.playerCount) > 12) {
          reasons.push("Snake ranked player count was invalid.");
        }
        if (
          stats.placement === undefined ||
          floorInt(stats.placement) < 1 ||
          floorInt(stats.placement) > Math.max(1, floorInt(stats.playerCount ?? 1))
        ) {
          reasons.push("Snake ranked placement was invalid.");
        }
        if (stats.kills < 0 || stats.kills > 48) {
          reasons.push("Snake ranked kill count was outside the allowed range.");
        }
        if ((stats.boostFrames ?? 0) > stats.durationMs * 1.1) {
          reasons.push("Snake ranked boost usage exceeded the run duration.");
        }
        if (stats.boostBursts > stats.durationMs / 180) {
          reasons.push("Snake ranked boost bursts were too frequent.");
        }
        if (stats.topLength > 18 + stats.pellets * 3 + stats.deathDropsClaimed * 5 + stats.kills * 18) {
          reasons.push("Snake ranked top length exceeded the available growth budget.");
        }
        if (stats.deathDropsClaimed > stats.pellets + stats.kills * 14 + 80) {
          reasons.push("Snake ranked death-drop count exceeded the arena envelope.");
        }
        break;
      }

      if (stats.durationMs < 3_000 || stats.durationMs > 15 * 60_000) {
        reasons.push("Snake duration fell outside the allowed range.");
      }
      if (stats.kills < 0 || stats.kills > 24) {
        reasons.push("Kill count was outside the allowed range.");
      }
      if (stats.boostBursts > stats.durationMs / 350) {
        reasons.push("Boost bursts were too frequent for the run time.");
      }
      if (stats.topLength > 8 + stats.pellets + stats.kills * 6 + stats.deathDropsClaimed * 4) {
        reasons.push("Top length exceeded the available growth budget.");
      }
      if (stats.pellets > stats.durationMs / 45) {
        reasons.push("Pellet count exceeded the arena spawn envelope.");
      }
      break;
    }
    case "neon-brick-breaker": {
      const stats = payload.stats as BrickBreakerStats;
      if (stats.durationMs < 2_000 || stats.durationMs > 15 * 60_000) {
        reasons.push("Brick Breaker duration fell outside the allowed range.");
      }
      if (stats.bricksBroken > stats.levelsCleared * 48 + 48) {
        reasons.push("Too many bricks were broken for the cleared wave count.");
      }
      if (stats.combos > stats.bricksBroken) {
        reasons.push("Combo count exceeded broken bricks.");
      }
      if (stats.powerups > Math.floor(stats.bricksBroken / 3) + 4) {
        reasons.push("Powerup count exceeded the expected drop budget.");
      }
      if (stats.livesLeft < 0 || stats.livesLeft > 3) {
        reasons.push("Lives left was invalid.");
      }
      break;
    }
    case "pixel-stacker": {
      const stats = payload.stats as StackerStats;
      if (stats.durationMs < 1_000 || stats.durationMs > 12 * 60_000) {
        reasons.push("Stacker duration fell outside the allowed range.");
      }
      if (stats.perfectPlacements > stats.layersPlaced) {
        reasons.push("Perfect placements exceeded placed layers.");
      }
      if (stats.stabilityBonuses > stats.layersPlaced) {
        reasons.push("Stability bonuses exceeded placed layers.");
      }
      if (stats.towerHeight > stats.layersPlaced * 18) {
        reasons.push("Tower height exceeded the layer stack envelope.");
      }
      if (stats.wobbles > stats.layersPlaced) {
        reasons.push("Wobble count exceeded placed layers.");
      }
      break;
    }
  }

  return {
    accepted: reasons.length === 0,
    normalizedScore,
    reasons
  };
}

export function describeRun<G extends GameId>(gameId: G, stats: GameStatsMap[G]) {
  switch (gameId) {
    case "flappy-pixel":
      return `${(stats as FlappyStats).gates} gates | ${(stats as FlappyStats).bonusStars} stars`;
    case "crossy-pixel":
      return `floor ${(stats as CrossyStats).floors} | ${(stats as CrossyStats).coins} relics`;
    case "pixel-snake":
      return (stats as SnakeStats).mode === "live-ranked"
        ? `place #${(stats as SnakeStats).placement ?? "--"} | ${(stats as SnakeStats).kills} takedowns | mass ${Math.round(
            (stats as SnakeStats).topLength
          )}`
        : `${(stats as SnakeStats).kills} takedowns | length ${(stats as SnakeStats).topLength}`;
    case "neon-brick-breaker":
      return `${(stats as BrickBreakerStats).levelsCleared} waves | ${(stats as BrickBreakerStats).bricksBroken} bricks`;
    case "pixel-stacker":
      return `${(stats as StackerStats).layersPlaced} layers | ${(stats as StackerStats).perfectPlacements} perfects`;
  }
}

function challengeSeedForDate(gameId: GameId, isoDay: string) {
  let hash = 0;
  const source = `${isoDay}:${gameId}`;
  for (let index = 0; index < source.length; index += 1) {
    hash = (hash * 31 + source.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

export function getDailyChallenge(gameId: GameId, date = new Date()): DailyChallenge {
  const day = date.toISOString().slice(0, 10);
  const definition = ACTIVE_ARCADE_GAMES[gameId];
  return {
    id: `${gameId}:${day}`,
    gameId,
    title: `${definition.name} Daily Challenge`,
    description: definition.challengeCopy,
    seed: challengeSeedForDate(gameId, day)
  };
}

export function getFeaturedChallenge(date = new Date()) {
  const dayNumber = Number(date.toISOString().slice(8, 10));
  const gameId = ACTIVE_ARCADE_GAME_IDS[dayNumber % ACTIVE_ARCADE_GAME_IDS.length];
  return getDailyChallenge(gameId, date);
}

export function nextBackoffDelay(attempts: number) {
  const cappedAttempts = clamp(attempts, 1, 6);
  return 1_000 * 2 ** (cappedAttempts - 1);
}

export function createRunId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  }

  return `run${Math.random().toString(36).slice(2, 14)}`;
}
