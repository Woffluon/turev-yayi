import type { SoundEngine } from '../types/contracts';

type AudioContextCtor = new () => AudioContext;

function resolveAudioContextCtor(): AudioContextCtor | null {
  const g = globalThis as typeof globalThis & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

/**
 * Web Audio API tabanlı prosedürel ses sentezleyicisi.
 * Harici ses dosyası kullanmaz; AudioContext yoksa güvenli no-op olarak çalışır.
 */
export function createSoundEngine(): SoundEngine {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let muted = false;

  const ensureContext = (): { ctx: AudioContext; out: GainNode } | null => {
    if (muted) return null;
    if (!ctx) {
      const Ctor = resolveAudioContextCtor();
      if (!Ctor) return null;
      try {
        ctx = new Ctor();
        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : 1;
        masterGain.connect(ctx.destination);
      } catch {
        ctx = null;
        masterGain = null;
        return null;
      }
    }
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      void ctx.resume().catch(() => {});
    }
    return masterGain ? { ctx, out: masterGain } : null;
  };

  const getNoiseBuffer = (audioCtx: AudioContext): AudioBuffer | null => {
    if (noiseBuffer && noiseBuffer.sampleRate === audioCtx.sampleRate) {
      return noiseBuffer;
    }
    if (typeof audioCtx.createBuffer !== 'function') return null;
    const length = Math.max(1, Math.floor(audioCtx.sampleRate * 0.5));
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buffer;
    return buffer;
  };

  const playTone = (
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    durationSec: number,
    peakGain: number,
    delaySec = 0
  ): void => {
    const audio = ensureContext();
    if (!audio) return;
    const { ctx: audioCtx, out } = audio;
    const start = audioCtx.currentTime + delaySec;
    const end = start + durationSec;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, start);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), end);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peakGain, start + Math.min(0.012, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(gain);
    gain.connect(out);
    osc.start(start);
    osc.stop(end);
  };

  const playFilteredNoise = (
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    durationSec: number,
    peakGain: number
  ): void => {
    const audio = ensureContext();
    if (!audio) return;
    const { ctx: audioCtx, out } = audio;
    const buffer = getNoiseBuffer(audioCtx);
    if (!buffer || typeof audioCtx.createBufferSource !== 'function') return;

    const start = audioCtx.currentTime;
    const end = start + durationSec;

    const src = audioCtx.createBufferSource();
    src.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(startFreq, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), end);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(peakGain, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(start);
    src.stop(end);
  };

  return {
    setMuted(nextMuted: boolean) {
      muted = nextMuted;
      if (ctx && masterGain) {
        masterGain.gain.setValueAtTime(muted ? 0 : 1, ctx.currentTime);
      }
    },

    playClick() {
      playTone('triangle', 840, 420, 0.04, 0.08);
    },

    playSlowMoWhoosh() {
      playFilteredNoise('lowpass', 900, 140, 0.42, 0.14);
      playTone('sine', 260, 85, 0.42, 0.09);
    },

    playKinkSpark() {
      playFilteredNoise('bandpass', 2800, 1200, 0.16, 0.18);
      playTone('sawtooth', 1320, 480, 0.11, 0.08);
    },

    playDropCrash() {
      playTone('sine', 190, 42, 0.34, 0.22);
      playFilteredNoise('lowpass', 650, 90, 0.24, 0.16);
    },

    playSuccessChime() {
      playTone('sine', 523.25, 523.25, 0.18, 0.11, 0);
      playTone('sine', 659.25, 659.25, 0.22, 0.11, 0.08);
      playTone('sine', 783.99, 783.99, 0.3, 0.12, 0.16);
    },
  };
}

export const soundEngine: SoundEngine = createSoundEngine();
