export const FLAPPY_MODIFIERS = [
  {
    id: "clean-skies",
    label: "Clean Skies",
    description: "Balanced classic flight with clean reads.",
    gapBonus: 0,
    speedBonus: 0,
    gravityBonus: 0,
    reverse: false
  },
  {
    id: "fog-bank",
    label: "Fog Bank",
    description: "Softer contrast and slightly tighter reads.",
    gapBonus: -8,
    speedBonus: 0.08,
    gravityBonus: 0.01,
    reverse: false
  },
  {
    id: "tailwind",
    label: "Tailwind",
    description: "Fast lanes and lighter flap control.",
    gapBonus: -4,
    speedBonus: 0.18,
    gravityBonus: -0.02,
    reverse: false
  },
  {
    id: "mirror-night",
    label: "Mirror Night",
    description: "Reversed control language for challenge mode.",
    gapBonus: 6,
    speedBonus: 0.05,
    gravityBonus: 0,
    reverse: true
  }
];

export const FLAPPY_COSMETICS = {
  bodies: [
    { id: "body:classic", label: "Classic", unlock: 0 },
    { id: "body:comet", label: "Comet", unlock: 25 },
    { id: "body:glider", label: "Glider", unlock: 60 },
    { id: "body:arcade-ace", label: "Arcade Ace", unlock: 120 }
  ],
  palettes: [
    { id: "palette:sunrise", label: "Sunrise", unlock: 0 },
    { id: "palette:mint", label: "Mint", unlock: 18 },
    { id: "palette:midnight", label: "Midnight", unlock: 40 },
    { id: "palette:prism", label: "Prism", unlock: 90 }
  ],
  accessories: [
    { id: "accessory:none", label: "None", unlock: 0 },
    { id: "accessory:visor", label: "Visor", unlock: 22 },
    { id: "accessory:cap", label: "Cap", unlock: 55 },
    { id: "accessory:crown", label: "Crown", unlock: 140 }
  ],
  trails: [
    { id: "trail:none", label: "None", unlock: 0 },
    { id: "trail:spark", label: "Spark", unlock: 30 },
    { id: "trail:pixel-dust", label: "Pixel Dust", unlock: 75 },
    { id: "trail:rainbow", label: "Rainbow", unlock: 160 }
  ],
  emotes: [
    { id: "emote:cheer", label: "Cheer", unlock: 0 },
    { id: "emote:wink", label: "Wink", unlock: 28 },
    { id: "emote:stardrop", label: "Stardrop", unlock: 80 }
  ]
};

export function selectDailyModifier(date = new Date()) {
  const dayStamp = date.toISOString().slice(0, 10);
  const hash = [...dayStamp].reduce((total, character) => total + character.charCodeAt(0), 0);
  return FLAPPY_MODIFIERS[hash % FLAPPY_MODIFIERS.length];
}

export function createDefaultLoadout() {
  return {
    body: "body:classic",
    palette: "palette:sunrise",
    accessory: "accessory:none",
    trail: "trail:none",
    emote: "emote:cheer"
  };
}

export function createDefaultProgression() {
  return {
    bestScore: 0,
    bestCombo: 0,
    totalRuns: 0,
    totalFlaps: 0,
    totalNearMisses: 0,
    unlocked: {
      bodies: ["body:classic"],
      palettes: ["palette:sunrise"],
      accessories: ["accessory:none"],
      trails: ["trail:none"],
      emotes: ["emote:cheer"]
    }
  };
}

export function unlockFlappyCosmetics(progression) {
  const bestScore = progression.bestScore || 0;
  const nextProgression = structuredClone(progression);

  for (const [group, entries] of Object.entries(FLAPPY_COSMETICS)) {
    const key = group;
    const unlocked = new Set(nextProgression.unlocked[key] || []);
    for (const entry of entries) {
      if (bestScore >= entry.unlock) {
        unlocked.add(entry.id);
      }
    }
    nextProgression.unlocked[key] = [...unlocked];
  }

  return nextProgression;
}

export function buildFlightTuning(score, mode, modifier) {
  const introEase = Math.max(0, 1 - Math.min(score, 10) / 10);
  const speedBase = mode === "turbo" ? 1.3 : mode === "challenge" ? 1.18 : 1.08;
  const gapBase = mode === "turbo" ? 202 : mode === "challenge" ? 210 : 216;
  const reverse = mode === "mirror" || modifier.reverse;
  const gap = Math.max(164, gapBase - Math.min(score, 110) * 0.32 + modifier.gapBonus + introEase * 8);
  const speed =
    speedBase +
    Math.min(score, 90) * 0.007 +
    modifier.speedBonus * 0.38 +
    (mode === "turbo" ? 0.14 : mode === "challenge" ? 0.06 : 0) -
    introEase * 0.02;
  const gravity =
    0.122 +
    Math.min(score, 80) * 0.0007 +
    modifier.gravityBonus * 0.28 +
    (mode === "turbo" ? 0.018 : 0.008) -
    introEase * 0.006;
  const flapStrength = reverse ? 3.66 : -3.66;
  const spawnFrames = Math.max(
    84,
    Math.round((mode === "turbo" ? 116 : mode === "challenge" ? 124 : 130) - Math.min(score, 100) * 0.2 + introEase * 6)
  );

  return {
    gap,
    speed,
    gravity,
    reverse,
    flapStrength,
    spawnFrames,
    introEase
  };
}

export function isSpawnFair(previousTop, nextTop, gap) {
  if (previousTop == null) {
    return true;
  }

  const delta = Math.abs(previousTop - nextTop);
  return delta <= gap * 0.72;
}

export function createFairPipeTop({ height, gap, lastTop, random = Math.random }) {
  const ceiling = 72;
  const floor = height - gap - 150;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = Math.floor(ceiling + random() * Math.max(1, floor - ceiling));
    if (isSpawnFair(lastTop, candidate, gap)) {
      return candidate;
    }
  }

  return Math.max(ceiling, Math.min(floor, lastTop ?? Math.floor((ceiling + floor) / 2)));
}

export function shouldShowMilestone(score) {
  return score > 0 && (score === 5 || score === 10 || score % 25 === 0);
}

export function summarizeRewards(previousBest, nextBest) {
  if (nextBest <= previousBest) {
    return [];
  }

  const unlocked = [];
  for (const entries of Object.values(FLAPPY_COSMETICS)) {
    for (const cosmetic of entries) {
      if (previousBest < cosmetic.unlock && nextBest >= cosmetic.unlock) {
        unlocked.push(cosmetic.label);
      }
    }
  }

  return unlocked;
}
