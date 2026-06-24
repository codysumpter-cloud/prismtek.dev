import {
  startTransition,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type MutableRefObject
} from "react";

import { reservePixelSnakeLiveSeat } from "../../api";
import type {
  PixelSnakeConnectionState,
  PixelSnakeJoinReservation,
  PixelSnakeMatchOverMessage,
  PixelSnakeServerMessage,
  PixelSnakeSnapshotMessage
} from "./protocol";

type PersistedReservation = PixelSnakeJoinReservation & {
  expiresAt: number;
  playerId?: string;
};

type LiveHudState = {
  connectionState: PixelSnakeConnectionState;
  roomCode: string | null;
  playersAlive: number;
  mass: number;
  kills: number;
  placement: number | null;
  pingMs: number | null;
  error: string | null;
  latestEvent: string | null;
};

type UsePixelSnakeLiveOptions = {
  enabled: boolean;
  playerId?: string;
  displayName?: string;
  restartToken: number;
  onMatchOver: (message: PixelSnakeMatchOverMessage) => void;
};

type UsePixelSnakeLiveResult = {
  snapshotBufferRef: MutableRefObject<PixelSnakeSnapshotMessage[]>;
  hud: LiveHudState;
  sendInput: (next: { angle: number; boost: boolean }) => void;
};

const SESSION_STORAGE_KEY = "prismtek.arcade.pixel-snake.live-session.v1";

function readStoredReservation(): PersistedReservation | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const parsed = JSON.parse(window.localStorage.getItem(SESSION_STORAGE_KEY) || "null") as PersistedReservation | null;
    if (!parsed || typeof parsed.expiresAt !== "number" || parsed.expiresAt <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredReservation(reservation: PersistedReservation | null) {
  if (typeof window === "undefined") {
    return;
  }

  if (!reservation) {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }

  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(reservation));
}

function buildSocketUrl(reservation: PixelSnakeJoinReservation) {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const url = new URL(`${protocol}//${window.location.host}/wp-json/prismtek/v1/arcade-live/pixel-snake/socket`);
  url.searchParams.set("roomId", reservation.roomId);
  url.searchParams.set("sessionId", reservation.sessionId);
  url.searchParams.set("token", reservation.joinToken);
  return url.toString();
}

function createDefaultHudState(): LiveHudState {
  return {
    connectionState: "matchmaking",
    roomCode: null,
    playersAlive: 0,
    mass: 18,
    kills: 0,
    placement: null,
    pingMs: null,
    error: null,
    latestEvent: null
  };
}

export function usePixelSnakeLive(options: UsePixelSnakeLiveOptions): UsePixelSnakeLiveResult {
  const { enabled, playerId, displayName, restartToken, onMatchOver } = options;
  const [hud, setHud] = useState<LiveHudState>(createDefaultHudState);
  const snapshotBufferRef = useRef<PixelSnakeSnapshotMessage[]>([]);
  const socketRef = useRef<WebSocket | null>(null);
  const reservationRef = useRef<PersistedReservation | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const latestInputRef = useRef({ angle: 0, boost: false });
  const flushIntervalRef = useRef<number | null>(null);
  const pingIntervalRef = useRef<number | null>(null);
  const disposedRef = useRef(false);
  const matchHandledRef = useRef(false);

  const handleMatchOver = useEffectEvent((message: PixelSnakeMatchOverMessage) => {
    if (matchHandledRef.current) {
      return;
    }
    matchHandledRef.current = true;
    writeStoredReservation(null);
    onMatchOver(message);
    startTransition(() => {
      setHud((current) => ({
        ...current,
        connectionState: "match-over"
      }));
    });
  });

  const handleServerMessage = useEffectEvent((message: PixelSnakeServerMessage) => {
    switch (message.type) {
      case "welcome":
        reconnectAttemptsRef.current = 0;
        startTransition(() => {
          setHud((current) => ({
            ...current,
            connectionState: "live",
            roomCode: message.roomCode,
            error: null
          }));
        });
        break;
      case "snapshot":
        snapshotBufferRef.current = [...snapshotBufferRef.current, message].slice(-6);
        startTransition(() => {
          setHud((current) => ({
            ...current,
            connectionState: "live",
            roomCode: message.roomCode,
            playersAlive: message.playersAlive,
            mass: message.you?.mass ?? current.mass,
            kills: message.you?.kills ?? current.kills,
            placement: message.you?.placement ?? current.placement,
            error: null
          }));
        });
        break;
      case "event":
        startTransition(() => {
          setHud((current) => ({
            ...current,
            latestEvent:
              message.event.attackerKey
                ? `${message.event.displayName} got clipped`
                : `${message.event.displayName} went down`
          }));
        });
        break;
      case "pong":
        if (typeof message.clientTime === "number") {
          const clientTime = message.clientTime;
          startTransition(() => {
            setHud((current) => ({
              ...current,
              pingMs: Math.max(0, Date.now() - clientTime)
            }));
          });
        }
        break;
      case "match-over":
        handleMatchOver(message);
        break;
      case "error":
        startTransition(() => {
          setHud((current) => ({
            ...current,
            connectionState: "error",
            error: message.message
          }));
        });
        break;
    }
  });

  const closeSocket = useEffectEvent((code = 1000, reason = "cleanup") => {
    if (flushIntervalRef.current !== null) {
      window.clearInterval(flushIntervalRef.current);
      flushIntervalRef.current = null;
    }
    if (pingIntervalRef.current !== null) {
      window.clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = null;
    }
    const socket = socketRef.current;
    socketRef.current = null;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: "leave" }));
      socket.close(code, reason);
    } else if (socket && socket.readyState < WebSocket.CLOSING) {
      socket.close(code, reason);
    }
  });

  const connectSocket = useEffectEvent((reservation: PersistedReservation, reconnecting: boolean) => {
    closeSocket(1000, "reconnect");

    startTransition(() => {
      setHud((current) => ({
        ...current,
        connectionState: reconnecting ? "reconnecting" : "connecting",
        roomCode: reservation.roomCode,
        error: null
      }));
    });

    const socket = new WebSocket(buildSocketUrl(reservation));
    socketRef.current = socket;

    socket.addEventListener("open", () => {
      if (disposedRef.current) {
        socket.close(1000, "disposed");
        return;
      }

      flushIntervalRef.current = window.setInterval(() => {
        if (socket.readyState !== WebSocket.OPEN) {
          return;
        }
        socket.send(JSON.stringify({ type: "input", ...latestInputRef.current }));
      }, 50);

      pingIntervalRef.current = window.setInterval(() => {
        if (socket.readyState !== WebSocket.OPEN) {
          return;
        }
        socket.send(JSON.stringify({ type: "ping", clientTime: Date.now() }));
      }, 2_000);
    });

    socket.addEventListener("message", (event) => {
      try {
        const message = JSON.parse(event.data) as PixelSnakeServerMessage;
        handleServerMessage(message);
      } catch {
        startTransition(() => {
          setHud((current) => ({
            ...current,
            connectionState: "error",
            error: "The live room sent an unreadable payload."
          }));
        });
      }
    });

    socket.addEventListener("close", () => {
      if (flushIntervalRef.current !== null) {
        window.clearInterval(flushIntervalRef.current);
        flushIntervalRef.current = null;
      }
      if (pingIntervalRef.current !== null) {
        window.clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = null;
      }
      socketRef.current = null;

      if (disposedRef.current || matchHandledRef.current) {
        return;
      }

      const nextReservation = reservationRef.current;
      if (nextReservation) {
        nextReservation.expiresAt = Date.now() + nextReservation.reconnectWindowMs;
        writeStoredReservation(nextReservation);
      }
      const canReconnect = nextReservation && reconnectAttemptsRef.current < 3;
      if (!canReconnect) {
        startTransition(() => {
          setHud((current) => ({
            ...current,
            connectionState: "error",
            error: "The live room connection dropped."
          }));
        });
        return;
      }

      reconnectAttemptsRef.current += 1;
      window.setTimeout(() => {
        if (reservationRef.current) {
          connectSocket(reservationRef.current, true);
        }
      }, 500 * reconnectAttemptsRef.current);
    });
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }

    disposedRef.current = false;
    matchHandledRef.current = false;
    reconnectAttemptsRef.current = 0;
    snapshotBufferRef.current = [];
    setHud(createDefaultHudState());

    const boot = async () => {
      const storedReservation = readStoredReservation();
      if (storedReservation && (!playerId || !storedReservation.playerId || storedReservation.playerId === playerId)) {
        reservationRef.current = storedReservation;
        connectSocket(storedReservation, true);
        return;
      }

      startTransition(() => {
        setHud((current) => ({
          ...current,
          connectionState: "matchmaking",
          error: null
        }));
      });

      const response = await reservePixelSnakeLiveSeat({
        playerId,
        displayName
      });
      if (response.statusCode !== 200 || !response.body?.room) {
        throw new Error("The live arena queue did not return a room.");
      }

      const reservation: PersistedReservation = {
        ...response.body.room,
        playerId,
        expiresAt: Date.now() + response.body.room.reconnectWindowMs
      };
      reservationRef.current = reservation;
      writeStoredReservation(reservation);
      connectSocket(reservation, false);
    };

    void boot().catch((error) => {
      startTransition(() => {
        setHud((current) => ({
          ...current,
          connectionState: "error",
          error: error instanceof Error ? error.message : "The live arena could not be reached."
        }));
      });
    });

    return () => {
      disposedRef.current = true;
      writeStoredReservation(null);
      closeSocket();
    };
    // Effect events stay intentionally out of deps so HUD re-renders do not restart matchmaking.
  }, [displayName, enabled, playerId, restartToken]);

  return {
    snapshotBufferRef,
    hud,
    sendInput(next) {
      latestInputRef.current = {
        angle: Number.isFinite(next.angle) ? next.angle : latestInputRef.current.angle,
        boost: Boolean(next.boost)
      };

      const socket = socketRef.current;
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "input", ...latestInputRef.current }));
      }
    }
  };
}
