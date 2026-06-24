import { cleanDisplayNameInput, type GameId } from "./shared";

export interface ArcadeSettings {
  muted: boolean;
  effectsVolume: number;
  reducedMotion: boolean;
  touchControls: boolean;
}

export interface ArcadeProfile {
  playerId?: string;
  displayName: string;
}

export interface ArcadeLocalState {
  profile: ArcadeProfile;
  settings: ArcadeSettings;
  personalBests: Partial<Record<GameId, number>>;
  recentlyPlayed: GameId[];
}

const STORAGE_KEY = "prismtek.arcade.local.v1";

export const defaultArcadeLocalState: ArcadeLocalState = {
  profile: {
    displayName: ""
  },
  settings: {
    muted: false,
    effectsVolume: 0.75,
    reducedMotion:
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? true
        : false,
    touchControls: true
  },
  personalBests: {},
  recentlyPlayed: []
};

export function loadArcadeLocalState(): ArcadeLocalState {
  if (typeof window === "undefined") {
    return defaultArcadeLocalState;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return defaultArcadeLocalState;
    }

    const parsed = JSON.parse(raw) as Partial<ArcadeLocalState>;
    return {
      profile: {
        ...defaultArcadeLocalState.profile,
        ...parsed.profile,
        displayName: cleanDisplayNameInput(parsed.profile?.displayName)
      },
      settings: {
        ...defaultArcadeLocalState.settings,
        ...parsed.settings
      },
      personalBests: parsed.personalBests ?? {},
      recentlyPlayed: parsed.recentlyPlayed ?? []
    };
  } catch {
    return defaultArcadeLocalState;
  }
}

export function saveArcadeLocalState(state: ArcadeLocalState) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function trackRecentlyPlayed(list: GameId[], gameId: GameId, limit = 6): GameId[] {
  return [gameId, ...list.filter((entry) => entry !== gameId)].slice(0, limit);
}
