import type { GameId, GameStatsMap } from "./shared";
import type { ArcadeSoundEffect } from "./audio";
import type { ArcadeSettings } from "./storage";

export interface GameRoundResult<G extends GameId = GameId> {
  gameId: G;
  runId: string;
  proofRef?: string;
  score: number;
  stats: GameStatsMap[G];
  endedAt: string;
  challengeId?: string;
  mode?: string;
  summary: string;
  highlight: string;
}

export interface ArcadeGameComponentProps<G extends GameId = GameId> {
  challengeId: string;
  challengeSeed: string;
  settings: ArcadeSettings;
  personalBest: number | null;
  restartToken: number;
  onComplete: (result: GameRoundResult<G>) => void;
  playEffect: (effect: ArcadeSoundEffect) => void;
}
