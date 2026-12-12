import type { SimulationPhase, SoundEngine, TrainArchetype } from '../types/contracts';

type AudioContextCtor = new () => AudioContext;

type AudioAssetKey =
  | 'steam_engine'
  | 'steam_whistle'
  | 'commuter_motor'
  | 'rail_locomotive'
  | 'commuter_rail'
  | 'diesel_horn';

const AUDIO_ASSET_URLS: Record<AudioAssetKey, string> = {
  steam_engine: '/audio/steam_engine.ogg',
  steam_whistle: '/audio/steam_whistle.ogg',
  commuter_motor: '/audio/commuter_motor.ogg',
  rail_locomotive: '/audio/rail_locomotive.ogg',
  commuter_rail: '/audio/commuter_rail.ogg',
  diesel_horn: '/audio/diesel_horn.ogg',
};

interface MotionLoopHandle {
  archetype: TrainArchetype;
  mode: 'sample' | 'procedural';
  sourceNode: AudioBufferSourceNode | null;
  primaryOsc: OscillatorNode | null;
  harmonicOsc: OscillatorNode | null;
  filterNode: BiquadFilterNode;
  gainNode: GainNode;
}

function resolveAudioContextCtor(): AudioContextCtor | null {
  const g = globalThis as typeof globalThis & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function setParamSmooth(
  param: AudioParam | undefined,
  value: number,
  time: number,
  timeConstant = 0.04
): void {
  if (!param) return;
  if (typeof param.setTargetAtTime === 'function') {
    param.setTargetAtTime(value, time, timeConstant);
  } else if (typeof param.setValueAtTime === 'function') {
    param.setValueAtTime(value, time);
  } else {
    param.value = value;
  }
}

function safeStopAndDisconnect(node: { stop?: () => void; disconnect?: () => void } | null): void {
  if (!node) return;
  try {
    node.stop?.();
  } catch {
    // Node may already be stopped
  }
  try {
    node.disconnect?.();
  } catch {
    // Node may already be disconnected
  }
}

function getArchetypeEngineAsset(
  archetype: TrainArchetype,
  buffers: ReadonlyMap<AudioAssetKey, AudioBuffer>
): AudioBuffer | null {
  if (archetype === 'steam_br86') {
    return buffers.get('steam_engine') ?? buffers.get('rail_locomotive') ?? null;
  }
  if (archetype === 'diesel_f4nv') {
    return buffers.get('commuter_motor') ?? buffers.get('rail_locomotive') ?? null;
  }
  return buffers.get('commuter_rail') ?? buffers.get('commuter_motor') ?? null;
}

function getArchetypeBaseFrequencies(archetype: TrainArchetype): {
  type: OscillatorType;
  baseHz: number;
  harmonicHz: number;
  filterHz: number;
} {
  if (archetype === 'steam_br86') {
    return { type: 'sawtooth', baseHz: 56, harmonicHz: 112, filterHz: 950 };
  }
  if (archetype === 'diesel_f4nv') {
    return { type: 'sawtooth', baseHz: 68, harmonicHz: 136, filterHz: 1200 };
  }
  return { type: 'triangle', baseHz: 108, harmonicHz: 216, filterHz: 1850 };
}

/**
 * Web Audio API tabanlı hibrit (yerel CC0/CC-BY Ogg + prosedürel sentez) ses motoru.
 * Yalnızca `/audio/` altındaki yerel varlıkları yükler; `fetch` veya `AudioContext`
 * yoksa prosedürel senteze ya da güvenli no-op'a düşer.
 */
export function createSoundEngine(): Required<SoundEngine> {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let muted = false;
  let preloadStarted = false;
  let motionLoop: MotionLoopHandle | null = null;
  let lastClackTimestampMs = 0;

  const decodedBuffers = new Map<AudioAssetKey, AudioBuffer>();

  const preloadLocalAssets = (audioCtx: AudioContext): void => {
    if (preloadStarted) return;
    preloadStarted = true;

    const fetchFn = globalThis.fetch;
    if (
      typeof fetchFn !== 'function' ||
      typeof audioCtx.decodeAudioData !== 'function' ||
      typeof globalThis.location === 'undefined'
    ) {
      return;
    }

    const entries = Object.entries(AUDIO_ASSET_URLS) as [AudioAssetKey, string][];
    for (const [key, localPath] of entries) {
      void fetchFn(localPath)
        .then((res) => {
          if (!res.ok) return null;
          return res.arrayBuffer();
        })
        .then((ab) => {
          if (!ab) return null;
          return audioCtx.decodeAudioData(ab);
        })
        .then((decoded) => {
          if (decoded) {
            decodedBuffers.set(key, decoded);
          }
        })
        .catch(() => {
          // Yerel asset çözümlenemezse prosedürel sentez yedeği aktif kalır
        });
    }
  };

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
    preloadLocalAssets(ctx);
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
    peakGain: number,
    delaySec = 0
  ): void => {
    const audio = ensureContext();
    if (!audio) return;
    const { ctx: audioCtx, out } = audio;
    const buffer = getNoiseBuffer(audioCtx);
    if (!buffer || typeof audioCtx.createBufferSource !== 'function') return;

    const start = audioCtx.currentTime + delaySec;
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

  const playSampleOneShot = (
    buffer: AudioBuffer,
    durationSec: number,
    peakGain: number,
    playbackRate = 1
  ): void => {
    const audio = ensureContext();
    if (!audio) return;
    const { ctx: audioCtx, out } = audio;
    if (typeof audioCtx.createBufferSource !== 'function') return;

    const start = audioCtx.currentTime;
    const end = start + durationSec;

    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    if (src.playbackRate) {
      setParamSmooth(src.playbackRate, playbackRate, start, 0.01);
    }

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peakGain, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    src.connect(gain);
    gain.connect(out);
    src.start(start);
    src.stop(end);
  };

  const playRailClack = (isSlowMo: boolean): void => {
    const pitchScale = isSlowMo ? 0.55 : 1;
    playTone('triangle', 260 * pitchScale, 110 * pitchScale, isSlowMo ? 0.08 : 0.035, 0.038, 0);
    playTone('triangle', 310 * pitchScale, 130 * pitchScale, isSlowMo ? 0.08 : 0.035, 0.032, isSlowMo ? 0.14 : 0.065);
  };

  const stopMotionLoopInternal = (): void => {
    if (!motionLoop) return;
    safeStopAndDisconnect(motionLoop.sourceNode);
    safeStopAndDisconnect(motionLoop.primaryOsc);
    safeStopAndDisconnect(motionLoop.harmonicOsc);
    safeStopAndDisconnect(motionLoop.filterNode);
    safeStopAndDisconnect(motionLoop.gainNode);
    motionLoop = null;
  };

  const startMotionLoop = (
    audioCtx: AudioContext,
    out: GainNode,
    archetype: TrainArchetype
  ): MotionLoopHandle => {
    const sampleBuffer = getArchetypeEngineAsset(archetype, decodedBuffers);
    const filterNode = audioCtx.createBiquadFilter();
    filterNode.type = 'lowpass';

    const gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(0.0001, audioCtx.currentTime);

    filterNode.connect(gainNode);
    gainNode.connect(out);

    if (sampleBuffer && typeof audioCtx.createBufferSource === 'function') {
      const sourceNode = audioCtx.createBufferSource();
      sourceNode.buffer = sampleBuffer;
      sourceNode.loop = true;
      sourceNode.connect(filterNode);
      sourceNode.start(audioCtx.currentTime);

      return {
        archetype,
        mode: 'sample',
        sourceNode,
        primaryOsc: null,
        harmonicOsc: null,
        filterNode,
        gainNode,
      };
    }

    const spec = getArchetypeBaseFrequencies(archetype);
    const primaryOsc = audioCtx.createOscillator();
    primaryOsc.type = spec.type;
    primaryOsc.frequency.setValueAtTime(spec.baseHz, audioCtx.currentTime);

    const harmonicOsc = audioCtx.createOscillator();
    harmonicOsc.type = 'triangle';
    harmonicOsc.frequency.setValueAtTime(spec.harmonicHz, audioCtx.currentTime);

    primaryOsc.connect(filterNode);
    harmonicOsc.connect(filterNode);
    primaryOsc.start(audioCtx.currentTime);
    harmonicOsc.start(audioCtx.currentTime);

    return {
      archetype,
      mode: 'procedural',
      sourceNode: null,
      primaryOsc,
      harmonicOsc,
      filterNode,
      gainNode,
    };
  };

  return {
    setMuted(nextMuted: boolean) {
      muted = nextMuted;
      if (muted) {
        stopMotionLoopInternal();
      }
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
      playFilteredNoise('bandpass', 3200, 950, 0.22, 0.2);
      playTone('sawtooth', 1480, 460, 0.14, 0.09, 0);
      playTone('square', 2240, 780, 0.1, 0.06, 0.015);
      playTone('triangle', 680, 190, 0.18, 0.08, 0.02);
    },

    playDropCrash() {
      playTone('sine', 190, 40, 0.36, 0.24, 0);
      playTone('triangle', 120, 34, 0.32, 0.16, 0.01);
      playTone('sawtooth', 410, 88, 0.22, 0.09, 0.02);
      playFilteredNoise('lowpass', 720, 85, 0.28, 0.18, 0);
    },

    playSuccessChime() {
      playTone('sine', 523.25, 523.25, 0.18, 0.11, 0);
      playTone('sine', 659.25, 659.25, 0.22, 0.11, 0.08);
      playTone('sine', 783.99, 783.99, 0.3, 0.12, 0.16);
    },

    playTrainHorn(archetype: TrainArchetype) {
      if (archetype === 'steam_br86') {
        const whistle = decodedBuffers.get('steam_whistle');
        if (whistle) {
          playSampleOneShot(whistle, 0.85, 0.22, 1.0);
          return;
        }
        playTone('triangle', 587.33, 575, 0.46, 0.11, 0);
        playTone('sine', 739.99, 725, 0.46, 0.09, 0.02);
        return;
      }

      if (archetype === 'diesel_f4nv') {
        const dieselHorn = decodedBuffers.get('diesel_horn');
        if (dieselHorn) {
          playSampleOneShot(dieselHorn, 0.75, 0.2, 1.0);
          return;
        }
        playTone('sawtooth', 220, 214, 0.42, 0.09, 0);
        playTone('sawtooth', 277.18, 270, 0.42, 0.08, 0);
        playTone('triangle', 329.63, 322, 0.38, 0.06, 0.02);
        return;
      }

      playTone('triangle', 440, 440, 0.18, 0.09, 0);
      playTone('sine', 554.37, 554.37, 0.26, 0.09, 0.1);
    },

    updateMotionAudio(
      speed: number,
      slope: number,
      phase: SimulationPhase,
      archetype: TrainArchetype
    ) {
      if (muted || phase === 'idle' || phase === 'finished' || phase === 'crashed') {
        stopMotionLoopInternal();
        return;
      }

      const audio = ensureContext();
      if (!audio) return;
      const { ctx: audioCtx, out } = audio;

      const hasDecodedSample = getArchetypeEngineAsset(archetype, decodedBuffers) !== null;
      const needsRebuild =
        !motionLoop ||
        motionLoop.archetype !== archetype ||
        (hasDecodedSample && motionLoop.mode === 'procedural');

      if (needsRebuild) {
        stopMotionLoopInternal();
        motionLoop = startMotionLoop(audioCtx, out, archetype);
      }

      if (!motionLoop) return;

      const safeSpeed = Number.isFinite(speed) ? speed : 0;
      const safeSlope = Number.isFinite(slope) ? slope : 0;
      const now = audioCtx.currentTime;
      const isSlowMo = phase === 'slowmo_kink';
      const normalizedSpeed = clamp(Math.abs(safeSpeed) / 2.6, 0.3, 2.2);
      const playbackRate = isSlowMo
        ? 0.38
        : clamp(0.68 + normalizedSpeed * 0.34, 0.65, 1.45);
      const slopeLoad = safeSlope > 0.3 ? clamp((safeSlope - 0.3) * 0.15, 0, 0.35) : 0;

      const spec = getArchetypeBaseFrequencies(archetype);
      const targetFilterHz = isSlowMo
        ? 360
        : spec.filterHz * clamp(0.8 + normalizedSpeed * 0.35 + slopeLoad * 0.25, 0.7, 1.6);
      const targetGain =
        (motionLoop.mode === 'sample' ? 0.15 : 0.055) *
        (isSlowMo ? 0.72 : 1) *
        (1 + slopeLoad * 0.45);

      if (motionLoop.sourceNode) {
        setParamSmooth(motionLoop.sourceNode.playbackRate, playbackRate, now, 0.05);
      }
      if (motionLoop.primaryOsc) {
        setParamSmooth(motionLoop.primaryOsc.frequency, spec.baseHz * playbackRate, now, 0.05);
      }
      if (motionLoop.harmonicOsc) {
        setParamSmooth(motionLoop.harmonicOsc.frequency, spec.harmonicHz * playbackRate, now, 0.05);
      }

      setParamSmooth(motionLoop.filterNode.frequency, targetFilterHz, now, 0.06);
      setParamSmooth(motionLoop.gainNode.gain, targetGain, now, 0.06);

      if (Math.abs(safeSpeed) > 0.15) {
        const nowMs = Date.now();
        const clackIntervalMs = isSlowMo
          ? 1100
          : clamp(920 / Math.max(0.65, normalizedSpeed), 360, 1000);
        if (nowMs - lastClackTimestampMs >= clackIntervalMs) {
          lastClackTimestampMs = nowMs;
          playRailClack(isSlowMo);
        }
      }
    },

    stopMotionAudio() {
      stopMotionLoopInternal();
    },
  };
}

export const soundEngine: SoundEngine = createSoundEngine();
