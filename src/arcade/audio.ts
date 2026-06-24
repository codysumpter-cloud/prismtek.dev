import type { ArcadeSettings } from "./storage";

export type ArcadeSoundEffect = "blip" | "coin" | "impact" | "pause" | "success" | "boost";

type Envelope = {
  frequency: number;
  durationMs: number;
  type: OscillatorType;
  gain: number;
  sweepTo?: number;
};

const SOUND_PRESETS: Record<ArcadeSoundEffect, Envelope[]> = {
  blip: [{ frequency: 420, durationMs: 70, type: "square", gain: 0.08, sweepTo: 520 }],
  coin: [
    { frequency: 740, durationMs: 80, type: "square", gain: 0.08, sweepTo: 940 },
    { frequency: 1040, durationMs: 70, type: "triangle", gain: 0.05 }
  ],
  impact: [{ frequency: 140, durationMs: 120, type: "sawtooth", gain: 0.09, sweepTo: 70 }],
  pause: [{ frequency: 300, durationMs: 90, type: "triangle", gain: 0.05 }],
  success: [
    { frequency: 520, durationMs: 90, type: "square", gain: 0.06, sweepTo: 740 },
    { frequency: 840, durationMs: 100, type: "triangle", gain: 0.05, sweepTo: 1020 }
  ],
  boost: [{ frequency: 190, durationMs: 100, type: "square", gain: 0.06, sweepTo: 280 }]
};

function getAudioContext() {
  if (typeof window === "undefined") {
    return null;
  }

  const AudioContextCtor =
    window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioContextCtor) {
    return null;
  }

  return new AudioContextCtor();
}

export function createArcadeAudio(settingsGetter: () => ArcadeSettings) {
  let audioContext: AudioContext | null = null;

  function ensureContext() {
    if (!audioContext) {
      audioContext = getAudioContext();
    }

    if (audioContext?.state === "suspended") {
      void audioContext.resume();
    }

    return audioContext;
  }

  function play(effect: ArcadeSoundEffect) {
    const settings = settingsGetter();
    if (settings.muted || settings.effectsVolume <= 0) {
      return;
    }

    const context = ensureContext();
    if (!context) {
      return;
    }

    const now = context.currentTime;
    SOUND_PRESETS[effect].forEach((preset, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const startTime = now + index * 0.025;
      const volume = preset.gain * settings.effectsVolume;

      oscillator.type = preset.type;
      oscillator.frequency.setValueAtTime(preset.frequency, startTime);
      if (preset.sweepTo) {
        oscillator.frequency.linearRampToValueAtTime(preset.sweepTo, startTime + preset.durationMs / 1000);
      }

      gain.gain.setValueAtTime(volume, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + preset.durationMs / 1000);

      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(startTime);
      oscillator.stop(startTime + preset.durationMs / 1000 + 0.02);
    });
  }

  return { play };
}
