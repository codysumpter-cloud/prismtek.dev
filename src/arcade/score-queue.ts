import { nextBackoffDelay, type ScoreSubmissionPayload, type ScoreSubmissionResponse } from "./shared";

export interface SubmissionQueueState {
  states: Record<string, SubmissionQueueEntryState>;
  pendingCount: number;
}

export interface SubmissionQueueEntryState {
  runId: string;
  status: "queued" | "syncing" | "accepted" | "duplicate" | "rejected";
  attempts: number;
  nextAttemptAt?: number;
  error?: string;
  response?: ScoreSubmissionResponse;
}

interface QueueEntry {
  payload: ScoreSubmissionPayload;
  attempts: number;
  nextAttemptAt: number;
  syncing?: boolean;
  error?: string;
}

interface SettledEntry {
  runId: string;
  state: SubmissionQueueEntryState;
}

interface PersistedQueueState {
  version: number;
  pending: QueueEntry[];
  settled: SettledEntry[];
}

export interface QueueStorageAdapter {
  load(): PersistedQueueState;
  save(state: PersistedQueueState): void;
}

export interface QueueTransportResult {
  statusCode: number;
  body: ScoreSubmissionResponse;
}

const QUEUE_VERSION = 1;

function createDefaultState(): PersistedQueueState {
  return {
    version: QUEUE_VERSION,
    pending: [],
    settled: []
  };
}

export class SubmissionQueue {
  private listeners = new Set<(state: SubmissionQueueState) => void>();
  private state: PersistedQueueState;
  private flushing = false;
  private readonly storage: QueueStorageAdapter;
  private readonly transport: (payload: ScoreSubmissionPayload) => Promise<QueueTransportResult>;
  private readonly onSettled?: (result: SubmissionQueueEntryState) => void | Promise<void>;

  constructor(
    storage: QueueStorageAdapter,
    transport: (payload: ScoreSubmissionPayload) => Promise<QueueTransportResult>,
    onSettled?: (result: SubmissionQueueEntryState) => void | Promise<void>
  ) {
    this.storage = storage;
    this.transport = transport;
    this.onSettled = onSettled;
    this.state = storage.load();
  }

  subscribe(listener: (state: SubmissionQueueState) => void) {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  enqueue(payload: ScoreSubmissionPayload) {
    const runId = payload.runId;
    if (this.state.pending.some((entry) => entry.payload.runId === runId) || this.state.settled.some((entry) => entry.runId === runId)) {
      return false;
    }

    this.state.pending.push({
      payload,
      attempts: 0,
      nextAttemptAt: 0
    });
    this.persist();
    return true;
  }

  getState(): SubmissionQueueState {
    const states = this.state.pending.reduce<Record<string, SubmissionQueueEntryState>>((accumulator, entry) => {
      accumulator[entry.payload.runId] = {
        runId: entry.payload.runId,
        status: entry.syncing ? "syncing" : "queued",
        attempts: entry.attempts,
        nextAttemptAt: entry.nextAttemptAt,
        error: entry.error
      };
      return accumulator;
    }, {});

    this.state.settled.forEach((entry) => {
      states[entry.runId] = entry.state;
    });

    return {
      states,
      pendingCount: this.state.pending.length
    };
  }

  async flush() {
    if (this.flushing || this.state.pending.length === 0) {
      return;
    }

    this.flushing = true;
    try {
      for (let index = 0; index < this.state.pending.length; index += 1) {
        const entry = this.state.pending[index];
        if (entry.nextAttemptAt > Date.now()) {
          continue;
        }

        entry.syncing = true;
        entry.error = undefined;
        this.persist();

        try {
          const result = await this.transport(entry.payload);
          const isTransient = result.statusCode === 429 || result.statusCode >= 500;
          if (isTransient) {
            this.scheduleRetry(entry, `Server answered ${result.statusCode}.`);
            continue;
          }

          const settledState: SubmissionQueueEntryState = {
            runId: entry.payload.runId,
            status: result.body.status,
            attempts: entry.attempts + 1,
            response: result.body,
            error: result.body.validation.reasons[0]
          };

          this.state.pending.splice(index, 1);
          index -= 1;
          this.pushSettled(settledState);
          this.persist();
          await this.onSettled?.(settledState);
        } catch (error) {
          this.scheduleRetry(entry, error instanceof Error ? error.message : "Network request failed.");
        }
      }
    } finally {
      this.flushing = false;
    }
  }

  private scheduleRetry(entry: QueueEntry, error: string) {
    entry.syncing = false;
    entry.attempts += 1;
    entry.error = error;
    entry.nextAttemptAt = Date.now() + nextBackoffDelay(entry.attempts);
    this.persist();
  }

  private pushSettled(state: SubmissionQueueEntryState) {
    this.state.settled = [{ runId: state.runId, state }, ...this.state.settled.filter((entry) => entry.runId !== state.runId)].slice(0, 80);
  }

  private persist() {
    this.storage.save(this.state);
    const snapshot = this.getState();
    this.listeners.forEach((listener) => listener(snapshot));
  }
}

export function createLocalQueueStorage(storageKey: string): QueueStorageAdapter {
  return {
    load() {
      if (typeof window === "undefined") {
        return createDefaultState();
      }

      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) {
          return createDefaultState();
        }

        const parsed = JSON.parse(raw) as PersistedQueueState;
        return parsed.version === QUEUE_VERSION ? parsed : createDefaultState();
      } catch {
        return createDefaultState();
      }
    },
    save(state) {
      if (typeof window === "undefined") {
        return;
      }

      window.localStorage.setItem(storageKey, JSON.stringify(state));
    }
  };
}
