import { fetchJson } from "../liveShared";
import type {
  ArcadeBootstrapResponse,
  GameId,
  GameLeaderboardResponse,
  ScoreSubmissionPayload,
  ScoreSubmissionResponse
} from "./shared";
import type { PixelSnakeJoinResponse } from "./games/pixel-snake/protocol";

export interface ArcadeApiResult<T> {
  statusCode: number;
  body: T;
}

async function requestJson<T>(input: string, init?: RequestInit): Promise<ArcadeApiResult<T>> {
  const response = await fetch(input, {
    credentials: "same-origin",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      ...(init?.headers ?? {})
    },
    ...init
  });

  const body = await response.json();
  return {
    statusCode: response.status,
    body: body as T
  };
}

export async function fetchArcadeBootstrap(playerId?: string) {
  const query = playerId ? `?playerId=${encodeURIComponent(playerId)}` : "";
  return fetchJson<ArcadeBootstrapResponse>(`/wp-json/prismtek/v1/arcade-bootstrap${query}`);
}

export async function fetchArcadeGame(gameId: GameId, playerId?: string) {
  const query = playerId ? `?playerId=${encodeURIComponent(playerId)}` : "";
  return fetchJson<GameLeaderboardResponse>(`/wp-json/prismtek/v1/arcade-games/${gameId}${query}`);
}

export async function submitArcadeScore(payload: ScoreSubmissionPayload): Promise<ArcadeApiResult<ScoreSubmissionResponse>> {
  return requestJson<ScoreSubmissionResponse>("/wp-json/prismtek/v1/arcade-submissions", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function reservePixelSnakeLiveSeat(body: {
  playerId?: string;
  guestToken?: string;
  displayName?: string;
  roomCode?: string;
}) {
  return requestJson<PixelSnakeJoinResponse>("/wp-json/prismtek/v1/arcade-live/pixel-snake/join", {
    method: "POST",
    body: JSON.stringify(body)
  });
}
