import type { GameStatsMap } from "../../shared";

export type PixelSnakeConnectionState =
  | "matchmaking"
  | "connecting"
  | "reconnecting"
  | "live"
  | "match-over"
  | "error";

export interface PixelSnakeJoinReservation {
  roomId: string;
  roomCode: string;
  sessionId: string;
  joinToken: string;
  playersAlive: number;
  reconnectWindowMs: number;
  maxPlayers: number;
}

export interface PixelSnakeJoinResponse {
  ok: true;
  mode: "live-ranked";
  playerId: string;
  displayName: string;
  room: PixelSnakeJoinReservation;
}

export interface PixelSnakeSnapshotPlayer {
  sessionId: string;
  playerKey: string;
  displayName: string;
  color: string;
  x: number;
  y: number;
  angle: number;
  mass: number;
  alive: boolean;
  connected: boolean;
  boosting: boolean;
  body: Array<{ x: number; y: number }>;
}

export interface PixelSnakeSnapshotMessage {
  type: "snapshot";
  serverNow: number;
  roomId: string;
  roomCode: string;
  mode: "live-ranked";
  world: {
    width: number;
    height: number;
  };
  playersAlive: number;
  players: PixelSnakeSnapshotPlayer[];
  pellets: Array<{
    id: string;
    x: number;
    y: number;
    value: number;
    kind: "pellet" | "drop";
  }>;
  you: null | {
    sessionId: string;
    playerKey: string;
    displayName: string;
    kills: number;
    pellets: number;
    deathDropsClaimed: number;
    mass: number;
    topLength: number;
    placement: number | null;
    boostFrames: number;
  };
}

export interface PixelSnakeWelcomeMessage {
  type: "welcome";
  serverNow: number;
  sessionId: string;
  roomId: string;
  roomCode: string;
  mode: "live-ranked";
  reconnectWindowMs: number;
  tickMs: number;
  snapshotMs: number;
}

export interface PixelSnakeEventMessage {
  type: "event";
  event: {
    type: "elimination";
    at: number;
    playerKey: string;
    displayName: string;
    attackerKey: string | null;
    reason: string;
  };
}

export interface PixelSnakePongMessage {
  type: "pong";
  serverNow: number;
  clientTime: number | null;
}

export interface PixelSnakeMatchOverMessage {
  type: "match-over";
  proofRef: string;
  score: number;
  endedAt: string;
  stats: GameStatsMap["pixel-snake"];
}

export interface PixelSnakeErrorMessage {
  type: "error";
  message: string;
}

export type PixelSnakeServerMessage =
  | PixelSnakeWelcomeMessage
  | PixelSnakeSnapshotMessage
  | PixelSnakeEventMessage
  | PixelSnakePongMessage
  | PixelSnakeMatchOverMessage
  | PixelSnakeErrorMessage;
