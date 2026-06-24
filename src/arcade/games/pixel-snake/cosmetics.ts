export type PixelSnakeAppearance = {
  paletteId: string;
  patternId: string;
  headId: string;
  eyesId: string;
  trailId: string;
};

export type PixelSnakePalette = {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  shadow: string;
  glow: string;
};

export type PixelSnakeOption = {
  id: string;
  name: string;
  description: string;
};

export type PixelSnakePreset = {
  id: string;
  name: string;
  appearance: PixelSnakeAppearance;
};

const STORAGE_KEY = "prismtek.arcade.pixel-snake.appearance.v1";

export const PIXEL_SNAKE_PALETTES: PixelSnakePalette[] = [
  { id: "mint-circuit", name: "Mint Circuit", primary: "#7bffc1", secondary: "#173327", accent: "#effff5", shadow: "#07140e", glow: "rgba(123, 255, 193, 0.34)" },
  { id: "sunstrike", name: "Sunstrike", primary: "#ffd166", secondary: "#4d3306", accent: "#fff4c7", shadow: "#1d1201", glow: "rgba(255, 209, 102, 0.34)" },
  { id: "rosebyte", name: "Rosebyte", primary: "#ff7b7b", secondary: "#4a1618", accent: "#ffe6e6", shadow: "#180607", glow: "rgba(255, 123, 123, 0.32)" },
  { id: "violet-grid", name: "Violet Grid", primary: "#c9a4ff", secondary: "#2f1846", accent: "#f0e6ff", shadow: "#12081b", glow: "rgba(201, 164, 255, 0.32)" },
  { id: "glacier", name: "Glacier", primary: "#7ce2ff", secondary: "#103344", accent: "#eefcff", shadow: "#071720", glow: "rgba(124, 226, 255, 0.32)" },
  { id: "ember", name: "Ember", primary: "#ffb36b", secondary: "#4d280d", accent: "#fff0dd", shadow: "#1d0d04", glow: "rgba(255, 179, 107, 0.32)" },
  { id: "hyperlime", name: "Hyperlime", primary: "#cbff63", secondary: "#26380a", accent: "#f8ffd9", shadow: "#0d1504", glow: "rgba(203, 255, 99, 0.32)" },
  { id: "midnight-candy", name: "Midnight Candy", primary: "#ff9de1", secondary: "#3e1630", accent: "#fff0fb", shadow: "#180912", glow: "rgba(255, 157, 225, 0.32)" }
];

export const PIXEL_SNAKE_PATTERNS: PixelSnakeOption[] = [
  { id: "clean", name: "Clean", description: "Smooth body with a soft inner highlight." },
  { id: "racer", name: "Racer", description: "Fast center stripe for a speed-run silhouette." },
  { id: "banded", name: "Banded", description: "Chunky stripes that stay readable in motion." },
  { id: "venom", name: "Venom", description: "Broken accents with a sharper bite." },
  { id: "royal", name: "Royal", description: "Premium crest line for show-off runs." },
  { id: "glitch", name: "Glitch", description: "Split-color arcade noise with digital jitter." }
];

export const PIXEL_SNAKE_HEADS: PixelSnakeOption[] = [
  { id: "wedge", name: "Wedge", description: "Forward-pointed competitive head." },
  { id: "hammer", name: "Hammer", description: "Broader head with more visual weight." },
  { id: "viper", name: "Viper", description: "Sharper nose and aggressive read." },
  { id: "crown", name: "Crown", description: "Decorative crowned plate for flex runs." }
];

export const PIXEL_SNAKE_EYES: PixelSnakeOption[] = [
  { id: "classic", name: "Classic", description: "Bright arcade eyes with clean contrast." },
  { id: "wide", name: "Wide", description: "Larger eyes that read well at speed." },
  { id: "visor", name: "Visor", description: "Single visor strip for a robot-serpent vibe." },
  { id: "fierce", name: "Fierce", description: "Angled eyes that look mean in duels." }
];

export const PIXEL_SNAKE_TRAILS: PixelSnakeOption[] = [
  { id: "none", name: "None", description: "Pure body with no extra trail effect." },
  { id: "pulse", name: "Pulse", description: "Soft glow around the full body ribbon." },
  { id: "comet", name: "Comet", description: "Rear streak that makes speed easy to read." },
  { id: "sparks", name: "Sparks", description: "Tiny pixel sparks under boost pressure." },
  { id: "glitch", name: "Glitch", description: "Chromatic doubles for loud arcade energy." }
];

function requireItem<T>(items: T[], index = 0): T {
  const item = items[index] ?? items[0];
  if (!item) {
    throw new Error("Pixel Snake cosmetics are missing required options.");
  }
  return item;
}

function requireOptionId<T extends { id: string }>(items: T[], index = 0): string {
  return requireItem(items, index).id;
}

export const DEFAULT_PIXEL_SNAKE_APPEARANCE: PixelSnakeAppearance = {
  paletteId: requireOptionId(PIXEL_SNAKE_PALETTES, 0),
  patternId: requireOptionId(PIXEL_SNAKE_PATTERNS, 0),
  headId: requireOptionId(PIXEL_SNAKE_HEADS, 0),
  eyesId: requireOptionId(PIXEL_SNAKE_EYES, 0),
  trailId: requireOptionId(PIXEL_SNAKE_TRAILS, 1)
};

export const PIXEL_SNAKE_PRESETS: PixelSnakePreset[] = [
  {
    id: "starter",
    name: "Starter Mint",
    appearance: {
      paletteId: "mint-circuit",
      patternId: "clean",
      headId: "wedge",
      eyesId: "classic",
      trailId: "pulse"
    }
  },
  {
    id: "blitz",
    name: "Blitz",
    appearance: {
      paletteId: "glacier",
      patternId: "racer",
      headId: "viper",
      eyesId: "visor",
      trailId: "comet"
    }
  },
  {
    id: "royal-coil",
    name: "Royal Coil",
    appearance: {
      paletteId: "violet-grid",
      patternId: "royal",
      headId: "crown",
      eyesId: "wide",
      trailId: "pulse"
    }
  },
  {
    id: "hot-rod",
    name: "Hot Rod",
    appearance: {
      paletteId: "rosebyte",
      patternId: "banded",
      headId: "hammer",
      eyesId: "fierce",
      trailId: "sparks"
    }
  },
  {
    id: "toxin",
    name: "Toxin",
    appearance: {
      paletteId: "hyperlime",
      patternId: "venom",
      headId: "viper",
      eyesId: "fierce",
      trailId: "glitch"
    }
  },
  {
    id: "arcade-pop",
    name: "Arcade Pop",
    appearance: {
      paletteId: "midnight-candy",
      patternId: "glitch",
      headId: "hammer",
      eyesId: "wide",
      trailId: "glitch"
    }
  }
];

function hasOption(options: Array<{ id: string }>, id: string | undefined) {
  return typeof id === "string" && options.some((option) => option.id === id);
}

function selectOptionId(
  options: Array<{ id: string }>,
  candidate: string | undefined,
  fallback: string
): string {
  if (hasOption(options, candidate) && typeof candidate === "string") {
    return candidate;
  }
  return fallback;
}

function hashText(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 33 + value.charCodeAt(index)) >>> 0;
  }
  return hash >>> 0;
}

function pickSeededId<T extends { id: string }>(items: T[], hash: number, offset: number): string {
  return requireItem(items, (hash + offset) % items.length).id;
}

export function createSeededPixelSnakeAppearance(playerKey = "guest"): PixelSnakeAppearance {
  const hash = hashText(String(playerKey));
  return {
    paletteId: pickSeededId(PIXEL_SNAKE_PALETTES, hash, 0),
    patternId: pickSeededId(PIXEL_SNAKE_PATTERNS, hash, 1),
    headId: pickSeededId(PIXEL_SNAKE_HEADS, hash, 2),
    eyesId: pickSeededId(PIXEL_SNAKE_EYES, hash, 3),
    trailId: pickSeededId(PIXEL_SNAKE_TRAILS, hash, 4)
  };
}

export function normalizePixelSnakeAppearance(
  value: Partial<PixelSnakeAppearance> | null | undefined,
  playerKey = "guest"
): PixelSnakeAppearance {
  const seeded = createSeededPixelSnakeAppearance(playerKey);

  return {
    paletteId: selectOptionId(PIXEL_SNAKE_PALETTES, value?.paletteId, seeded.paletteId),
    patternId: selectOptionId(
      PIXEL_SNAKE_PATTERNS,
      value?.patternId,
      DEFAULT_PIXEL_SNAKE_APPEARANCE.patternId
    ),
    headId: selectOptionId(
      PIXEL_SNAKE_HEADS,
      value?.headId,
      DEFAULT_PIXEL_SNAKE_APPEARANCE.headId
    ),
    eyesId: selectOptionId(
      PIXEL_SNAKE_EYES,
      value?.eyesId,
      DEFAULT_PIXEL_SNAKE_APPEARANCE.eyesId
    ),
    trailId: selectOptionId(
      PIXEL_SNAKE_TRAILS,
      value?.trailId,
      DEFAULT_PIXEL_SNAKE_APPEARANCE.trailId
    )
  };
}

export function resolvePixelSnakePalette(appearance: PixelSnakeAppearance) {
  return (
    PIXEL_SNAKE_PALETTES.find((palette) => palette.id === appearance.paletteId) ??
    requireItem(PIXEL_SNAKE_PALETTES, 0)
  );
}

export function resolvePixelSnakeOption(group: PixelSnakeOption[], id: string, fallbackIndex = 0) {
  return group.find((option) => option.id === id) ?? requireItem(group, fallbackIndex);
}

export function loadPixelSnakeAppearance(playerKey = "guest") {
  if (typeof window === "undefined") {
    return createSeededPixelSnakeAppearance(playerKey);
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSeededPixelSnakeAppearance(playerKey);
    }
    return normalizePixelSnakeAppearance(JSON.parse(raw), playerKey);
  } catch {
    return createSeededPixelSnakeAppearance(playerKey);
  }
}

export function savePixelSnakeAppearance(appearance: PixelSnakeAppearance) {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance));
}
