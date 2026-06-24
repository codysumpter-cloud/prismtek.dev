export const ACTIVE_ARCADE_GAMES = {
  "flappy-pixel": {
    defaultMode: "daily",
    modes: ["arcade", "daily"],
    challengeCopy: "Beat the shared skyline seed before the day rolls over."
  },
  "crossy-pixel": {
    defaultMode: "castle",
    modes: ["castle"],
    challengeCopy: "Scale the tower-of-the-day and outlast the hazard churn."
  },
  "pixel-snake": {
    defaultMode: "live-ranked",
    modes: ["live-ranked", "arena"],
    challengeCopy: "Queue into the live arena and turn scraps into streaks."
  },
  "neon-brick-breaker": {
    defaultMode: "survival",
    modes: ["survival"],
    challengeCopy: "Clear one more wave before the stack collapses."
  },
  "pixel-stacker": {
    defaultMode: "tower",
    modes: ["tower"],
    challengeCopy: "Build higher than the wobble can handle."
  }
};

export const ACTIVE_ARCADE_GAME_IDS = Object.keys(ACTIVE_ARCADE_GAMES);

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

function asFiniteNumber(value) {
  return Number.isFinite(value) ? value : 0;
}

function floorInt(value) {
  return Math.max(0, Math.floor(asFiniteNumber(value)));
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function computeSnakePlacementBonus(placement, playerCount) {
  const safePlayerCount = clamp(floorInt(playerCount ?? 1), 1, 12);
  const safePlacement = clamp(floorInt(placement ?? safePlayerCount), 1, safePlayerCount);
  const outranked = Math.max(0, safePlayerCount - safePlacement);
  return outranked * 140 + (safePlacement === 1 ? 320 : 0);
}

export function getActiveArcadeGame(gameId) {
  return typeof gameId === "string" && ACTIVE_ARCADE_GAMES[gameId] ? ACTIVE_ARCADE_GAMES[gameId] : null;
}

export function normalizeArcadeMode(gameId, mode) {
  const game = getActiveArcadeGame(gameId);
  if (!game) {
    return null;
  }

  if (typeof mode !== "string" || !mode.trim()) {
    return game.defaultMode;
  }

  const normalized = mode.trim().toLowerCase();
  return game.modes.includes(normalized) ? normalized : game.defaultMode;
}

export function cleanDisplayNameInput(value) {
  return String(value ?? "")
    .replace(/[^\p{L}\p{N} ._-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 18);
}

export function normalizeDisplayNameCandidate(value, playerId = "guest") {
  const cleaned = cleanDisplayNameInput(value);
  if (cleaned.length >= 3 && !BLOCKED_DISPLAY_TERMS.some((pattern) => pattern.test(cleaned))) {
    return cleaned;
  }

  const suffix = String(playerId).replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase() || "0000";
  return `Guest-${suffix}`;
}

export function computeCanonicalScore(gameId, stats) {
  switch (gameId) {
    case "flappy-pixel":
      return floorInt(stats.gates) * 100 + floorInt(stats.bonusStars) * 40 + floorInt(stats.nearMisses) * 15 + floorInt(stats.chainPeak) * 20;
    case "crossy-pixel":
      return floorInt(stats.floors) * 120 + floorInt(stats.coins) * 18 + floorInt(stats.stomps) * 35 + floorInt(stats.doors) * 30 + floorInt(stats.checkpoints) * 50 + floorInt(stats.heartsLeft) * 40;
    case "pixel-snake":
      if (stats.mode === "live-ranked") {
        return (
          floorInt(stats.durationMs / 1000) * 4 +
          floorInt(stats.pellets) * 8 +
          floorInt(stats.kills) * 240 +
          Math.max(0, floorInt(stats.topLength) - 18) * 20 +
          floorInt(stats.deathDropsClaimed) * 45 +
          floorInt((stats.boostFrames ?? 0) / 30) +
          computeSnakePlacementBonus(stats.placement, stats.playerCount)
        );
      }
      return floorInt(stats.durationMs / 1000) + floorInt(stats.pellets) * 10 + floorInt(stats.kills) * 220 + Math.max(0, floorInt(stats.topLength) - 8) * 18 + floorInt(stats.deathDropsClaimed) * 60 + floorInt(stats.botsSurvived ?? 0) * 5;
    case "neon-brick-breaker":
      return floorInt(stats.bricksBroken) * 18 + floorInt(stats.combos) * 40 + floorInt(stats.powerups) * 35 + floorInt(stats.levelsCleared) * 200 + floorInt(stats.livesLeft) * 120;
    case "pixel-stacker":
      return Math.max(
        0,
        floorInt(stats.layersPlaced) * 60 +
          floorInt(stats.perfectPlacements) * 90 +
          floorInt(stats.stabilityBonuses) * 55 +
          floorInt(stats.towerHeight) * 4 -
          floorInt(stats.wobbles) * 10
      );
    default:
      return 0;
  }
}

export function validateArcadeSubmission(payload) {
  const normalizedScore = computeCanonicalScore(payload.gameId, payload.stats);
  const reasons = [];
  const clientScore = floorInt(Number(payload.score));

  if (!payload.runId || String(payload.runId).trim().length < 6) {
    reasons.push("Run id is missing or too short.");
  }
  if (!payload.clientVersion) {
    reasons.push("Client version is missing.");
  }
  if (!payload.endedAt || Number.isNaN(Date.parse(payload.endedAt))) {
    reasons.push("Ended-at timestamp is invalid.");
  }
  if (clientScore !== normalizedScore) {
    reasons.push("Client score did not match the canonical score.");
  }

  switch (payload.gameId) {
    case "flappy-pixel": {
      const stats = payload.stats;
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
      const stats = payload.stats;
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
      const stats = payload.stats;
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
      const stats = payload.stats;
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
      const stats = payload.stats;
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

export function describeArcadeRun(gameId, stats) {
  switch (gameId) {
    case "flappy-pixel":
      return `${stats.gates} gates | ${stats.bonusStars} stars`;
    case "crossy-pixel":
      return `floor ${stats.floors} | ${stats.coins} relics`;
    case "pixel-snake":
      return stats.mode === "live-ranked"
        ? `place #${stats.placement ?? "--"} | ${stats.kills} takedowns | mass ${Math.round(stats.topLength)}`
        : `${stats.kills} takedowns | length ${stats.topLength}`;
    case "neon-brick-breaker":
      return `${stats.levelsCleared} waves | ${stats.bricksBroken} bricks`;
    case "pixel-stacker":
      return `${stats.layersPlaced} layers | ${stats.perfectPlacements} perfects`;
    default:
      return "Verified run";
  }
}

function challengeSeedForDate(gameId, isoDay) {
  let hash = 0;
  const source = `${isoDay}:${gameId}`;
  for (let index = 0; index < source.length; index += 1) {
    hash = (hash * 31 + source.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

function formatGameLabel(gameId) {
  return String(gameId)
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function getDailyChallenge(gameId, date = new Date()) {
  const game = getActiveArcadeGame(gameId);
  if (!game) {
    return null;
  }

  const day = date.toISOString().slice(0, 10);
  return {
    id: `${gameId}:${day}`,
    gameId,
    title: `${formatGameLabel(gameId)} Daily Challenge`,
    description: game.challengeCopy,
    seed: challengeSeedForDate(gameId, day)
  };
}

export function getFeaturedChallenge(date = new Date()) {
  const dayNumber = Number(date.toISOString().slice(8, 10));
  const gameId = ACTIVE_ARCADE_GAME_IDS[dayNumber % ACTIVE_ARCADE_GAME_IDS.length];
  return getDailyChallenge(gameId, date);
}

export function nextBackoffDelay(attempts) {
  const cappedAttempts = clamp(attempts, 1, 6);
  return 1_000 * 2 ** (cappedAttempts - 1);
}
