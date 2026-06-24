export const IDEAL_FRAME_MS = 1000 / 60;

export function clampDeltaMs(deltaMs, maxDeltaMs = 80) {
  if (!Number.isFinite(deltaMs)) {
    return 0;
  }

  return Math.max(0, Math.min(maxDeltaMs, deltaMs));
}

export function toFrameDelta(deltaMs, maxDeltaMs = 80) {
  return clampDeltaMs(deltaMs, maxDeltaMs) / IDEAL_FRAME_MS;
}
