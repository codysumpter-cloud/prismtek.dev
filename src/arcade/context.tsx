import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren
} from "react";

import { APP_CLIENT_VERSION, cleanDisplayNameInput, type ArcadeBootstrapResponse, type GameId, type ScoreSubmissionPayload } from "./shared";
import { createArcadeAudio, type ArcadeSoundEffect } from "./audio";
import { fetchArcadeBootstrap, submitArcadeScore } from "./api";
import { SubmissionQueue, createLocalQueueStorage, type SubmissionQueueEntryState, type SubmissionQueueState } from "./score-queue";
import { loadArcadeLocalState, saveArcadeLocalState, trackRecentlyPlayed, type ArcadeLocalState, type ArcadeSettings } from "./storage";

interface ArcadeContextValue {
  bootstrap: ArcadeBootstrapResponse | null;
  loading: boolean;
  error: string | null;
  localState: ArcadeLocalState;
  queueState: SubmissionQueueState;
  refreshBootstrap: () => Promise<void>;
  updateDisplayName: (value: string) => void;
  updateSettings: (value: Partial<ArcadeSettings>) => void;
  recordPlay: (gameId: GameId) => void;
  submitRun: (payload: Omit<ScoreSubmissionPayload, "playerId" | "displayName" | "clientVersion">) => Promise<string>;
  getSubmissionState: (runId: string) => SubmissionQueueEntryState | undefined;
  playEffect: (effect: ArcadeSoundEffect) => void;
}

const ArcadeContext = createContext<ArcadeContextValue | undefined>(undefined);

const EMPTY_QUEUE_STATE: SubmissionQueueState = {
  states: {},
  pendingCount: 0
};

export function ArcadeProvider({ children }: PropsWithChildren) {
  const [bootstrap, setBootstrap] = useState<ArcadeBootstrapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [localState, setLocalState] = useState(loadArcadeLocalState);
  const [queueState, setQueueState] = useState<SubmissionQueueState>(EMPTY_QUEUE_STATE);

  const latestLocalState = useRef(localState);
  latestLocalState.current = localState;

  const updateLocalState = useCallback((updater: (state: ArcadeLocalState) => ArcadeLocalState) => {
    setLocalState((current) => {
      const next = updater(current);
      saveArcadeLocalState(next);
      return next;
    });
  }, []);

  const refreshBootstrapRef = useRef<() => Promise<void>>(async () => {});

  const queueRef = useRef<SubmissionQueue | null>(null);
  if (!queueRef.current) {
    queueRef.current = new SubmissionQueue(
      createLocalQueueStorage("prismtek.arcade.queue.v1"),
      submitArcadeScore,
      async (settled) => {
        if (settled.status === "accepted" || settled.status === "duplicate") {
          const submission = settled.response?.submission;
          if (submission) {
            updateLocalState((current) => ({
              ...current,
              personalBests: {
                ...current.personalBests,
                [submission.gameId]: Math.max(current.personalBests[submission.gameId] ?? 0, settled.response?.personalBest ?? submission.score)
              }
            }));
          }

          startTransition(() => {
            void refreshBootstrapRef.current();
          });
        }
      }
    );
  }

  const audio = useMemo(() => createArcadeAudio(() => latestLocalState.current.settings), []);

  const refreshBootstrap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchArcadeBootstrap(localState.profile.playerId);
      startTransition(() => {
        setBootstrap(data);
      });

      updateLocalState((current) => ({
        ...current,
        profile: {
          ...current.profile,
          playerId: data.playerId,
          displayName: current.profile.displayName || data.displayName || current.profile.displayName
        },
        personalBests: {
          ...data.personalBests,
          ...current.personalBests
        }
      }));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "The arcade lobby failed to load.");
    } finally {
      setLoading(false);
    }
  }, [localState.profile.playerId, updateLocalState]);

  refreshBootstrapRef.current = refreshBootstrap;

  useEffect(() => {
    const unsubscribe = queueRef.current?.subscribe((state) => {
      setQueueState(state);
    });

    void refreshBootstrap();
    void queueRef.current?.flush();

    const intervalId = window.setInterval(() => {
      void queueRef.current?.flush();
    }, 4_000);

    const onlineHandler = () => {
      void queueRef.current?.flush();
    };
    window.addEventListener("online", onlineHandler);

    return () => {
      unsubscribe?.();
      window.clearInterval(intervalId);
      window.removeEventListener("online", onlineHandler);
    };
  }, [refreshBootstrap]);

  const updateDisplayName = useCallback((value: string) => {
    updateLocalState((current) => ({
      ...current,
      profile: {
        ...current.profile,
        displayName: cleanDisplayNameInput(value)
      }
    }));
  }, [updateLocalState]);

  const updateSettings = useCallback((value: Partial<ArcadeSettings>) => {
    updateLocalState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        ...value
      }
    }));
  }, [updateLocalState]);

  const recordPlay = useCallback((gameId: GameId) => {
    updateLocalState((current) => ({
      ...current,
      recentlyPlayed: trackRecentlyPlayed(current.recentlyPlayed, gameId)
    }));
  }, [updateLocalState]);

  const submitRun = useCallback(async (payload: Omit<ScoreSubmissionPayload, "playerId" | "displayName" | "clientVersion">) => {
    const playerId = latestLocalState.current.profile.playerId ?? bootstrap?.playerId;
    const fullPayload: ScoreSubmissionPayload = {
      ...payload,
      playerId,
      displayName: latestLocalState.current.profile.displayName,
      clientVersion: APP_CLIENT_VERSION
    };

    recordPlay(payload.gameId);
    updateLocalState((current) => ({
      ...current,
      personalBests: {
        ...current.personalBests,
        [payload.gameId]: Math.max(current.personalBests[payload.gameId] ?? 0, payload.score)
      }
    }));

    queueRef.current?.enqueue(fullPayload);
    void queueRef.current?.flush();
    return fullPayload.runId;
  }, [bootstrap?.playerId, recordPlay, updateLocalState]);

  const value = useMemo<ArcadeContextValue>(() => ({
    bootstrap,
    loading,
    error,
    localState,
    queueState,
    refreshBootstrap,
    updateDisplayName,
    updateSettings,
    recordPlay,
    submitRun,
    getSubmissionState(runId: string) {
      return queueState.states[runId];
    },
    playEffect(effect) {
      audio.play(effect);
    }
  }), [audio, bootstrap, error, loading, localState, queueState, recordPlay, refreshBootstrap, submitRun, updateDisplayName, updateSettings]);

  return <ArcadeContext.Provider value={value}>{children}</ArcadeContext.Provider>;
}

export function useArcade() {
  const context = useContext(ArcadeContext);
  if (!context) {
    throw new Error("useArcade must be used inside ArcadeProvider.");
  }

  return context;
}
