import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSoundEngine } from './synth';

interface MockNode {
  connect: ReturnType<typeof vi.fn>;
  start?: ReturnType<typeof vi.fn>;
  stop?: ReturnType<typeof vi.fn>;
  frequency?: {
    setValueAtTime: ReturnType<typeof vi.fn>;
    exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  };
  gain?: {
    value: number;
    setValueAtTime: ReturnType<typeof vi.fn>;
    linearRampToValueAtTime: ReturnType<typeof vi.fn>;
    exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  };
  type?: string;
  buffer?: unknown;
}

function installMockAudioContext(initialState: AudioContextState = 'suspended') {
  const oscillators: MockNode[] = [];
  const gains: MockNode[] = [];
  const bufferSources: MockNode[] = [];
  const resume = vi.fn(async () => {
    instance.state = 'running';
  });

  const instance = {
    state: initialState,
    currentTime: 1,
    sampleRate: 44100,
    destination: {},
    resume,
    createGain: vi.fn(() => {
      const node: MockNode = {
        connect: vi.fn(),
        gain: {
          value: 1,
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
      };
      gains.push(node);
      return node;
    }),
    createOscillator: vi.fn(() => {
      const node: MockNode = {
        type: 'sine',
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        frequency: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
      };
      oscillators.push(node);
      return node;
    }),
    createBuffer: vi.fn((_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    })),
    createBufferSource: vi.fn(() => {
      const node: MockNode = {
        buffer: null,
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      bufferSources.push(node);
      return node;
    }),
    createBiquadFilter: vi.fn(() => ({
      type: 'lowpass',
      connect: vi.fn(),
      frequency: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
    })),
  };

  const AudioContextMock = vi.fn(function MockAudioContext() {
    return instance;
  });

  vi.stubGlobal('AudioContext', AudioContextMock);

  return {
    AudioContextMock,
    instance,
    oscillators,
    gains,
    bufferSources,
    resume,
  };
}

describe('createSoundEngine (Web Audio API synth)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('AudioContext yokken tüm metotlar güvenli no-op olarak çalışır', () => {
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('webkitAudioContext', undefined);

    const engine = createSoundEngine();
    expect(() => {
      engine.setMuted(false);
      engine.playClick();
      engine.playSlowMoWhoosh();
      engine.playKinkSpark();
      engine.playDropCrash();
      engine.playSuccessChime();
      engine.setMuted(true);
      engine.playClick();
    }).not.toThrow();
  });

  it('ilk etkileşimde askıdaki AudioContext için resume() çağırır ve düğümleri bağlar', () => {
    const mock = installMockAudioContext('suspended');
    const engine = createSoundEngine();

    engine.playClick();
    expect(mock.AudioContextMock).toHaveBeenCalledTimes(1);
    expect(mock.resume).toHaveBeenCalledTimes(1);
    expect(mock.oscillators).toHaveLength(1);
    expect(mock.oscillators[0]?.start).toHaveBeenCalledTimes(1);
    expect(mock.oscillators[0]?.stop).toHaveBeenCalledTimes(1);

    engine.playSlowMoWhoosh();
    engine.playKinkSpark();
    engine.playDropCrash();
    engine.playSuccessChime();

    expect(mock.oscillators.length).toBeGreaterThanOrEqual(7);
    expect(mock.bufferSources).toHaveLength(3);
  });

  it('setMuted(true) sonrası ses üretmez ve master gain değerini sıfırlar', () => {
    const mock = installMockAudioContext('running');
    const engine = createSoundEngine();

    engine.playClick();
    const oscCountBeforeMute = mock.oscillators.length;
    const masterGain = mock.gains[0];

    engine.setMuted(true);
    expect(masterGain?.gain?.setValueAtTime).toHaveBeenCalledWith(0, mock.instance.currentTime);

    engine.playClick();
    engine.playKinkSpark();
    engine.playDropCrash();
    engine.playSuccessChime();
    expect(mock.oscillators).toHaveLength(oscCountBeforeMute);

    engine.setMuted(false);
    expect(masterGain?.gain?.setValueAtTime).toHaveBeenCalledWith(1, mock.instance.currentTime);
    engine.playClick();
    expect(mock.oscillators.length).toBe(oscCountBeforeMute + 1);
  });
});
