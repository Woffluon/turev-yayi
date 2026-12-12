import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSoundEngine } from './synth';

interface MockAudioParam {
  value?: number;
  setValueAtTime: ReturnType<typeof vi.fn>;
  setTargetAtTime?: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime?: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime?: ReturnType<typeof vi.fn>;
}

interface MockNode {
  connect: ReturnType<typeof vi.fn>;
  disconnect?: ReturnType<typeof vi.fn>;
  start?: ReturnType<typeof vi.fn>;
  stop?: ReturnType<typeof vi.fn>;
  frequency?: MockAudioParam;
  gain?: MockAudioParam;
  playbackRate?: MockAudioParam;
  type?: string;
  buffer?: unknown;
  loop?: boolean;
}

function installMockAudioContext(
  initialState: AudioContextState = 'suspended',
  options?: { withDecode?: boolean }
) {
  const oscillators: MockNode[] = [];
  const gains: MockNode[] = [];
  const bufferSources: MockNode[] = [];
  const filters: MockNode[] = [];
  const resume = vi.fn(async () => {
    instance.state = 'running';
  });
  const decodeAudioData = options?.withDecode
    ? vi.fn(async () => ({ duration: 2, sampleRate: 44100 }))
    : undefined;

  const instance = {
    state: initialState,
    currentTime: 1,
    sampleRate: 44100,
    destination: {},
    resume,
    ...(decodeAudioData ? { decodeAudioData } : {}),
    createGain: vi.fn(() => {
      const node: MockNode = {
        connect: vi.fn(),
        disconnect: vi.fn(),
        gain: {
          value: 1,
          setValueAtTime: vi.fn(),
          setTargetAtTime: vi.fn(),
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
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        frequency: {
          setValueAtTime: vi.fn(),
          setTargetAtTime: vi.fn(),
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
        loop: false,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        playbackRate: {
          value: 1,
          setValueAtTime: vi.fn(),
          setTargetAtTime: vi.fn(),
        },
      };
      bufferSources.push(node);
      return node;
    }),
    createBiquadFilter: vi.fn(() => {
      const node: MockNode = {
        type: 'lowpass',
        connect: vi.fn(),
        disconnect: vi.fn(),
        frequency: {
          setValueAtTime: vi.fn(),
          setTargetAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
      };
      filters.push(node);
      return node;
    }),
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
    filters,
    resume,
    decodeAudioData,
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

  it('AudioContext ve fetch yokken yeni motor ve korna metotları güvenli no-op olarak çalışır', () => {
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('webkitAudioContext', undefined);
    vi.stubGlobal('fetch', undefined);

    const engine = createSoundEngine();
    expect(() => {
      engine.playTrainHorn('steam_br86');
      engine.playTrainHorn('diesel_f4nv');
      engine.playTrainHorn('commuter_kiha40');
      engine.updateMotionAudio(2.6, 0.5, 'running', 'steam_br86');
      engine.updateMotionAudio(0.65, 0.8, 'slowmo_kink', 'diesel_f4nv');
      engine.stopMotionAudio();
    }).not.toThrow();
  });

  it('playTrainHorn her tren arketipi için çok katmanlı ton üretir ve fetch yokken prosedürel senteze düşer', () => {
    vi.stubGlobal('fetch', undefined);
    const mock = installMockAudioContext('running');
    const engine = createSoundEngine();

    engine.playTrainHorn('steam_br86');
    const afterSteam = mock.oscillators.length;
    expect(afterSteam).toBe(2);

    engine.playTrainHorn('diesel_f4nv');
    const afterDiesel = mock.oscillators.length;
    expect(afterDiesel).toBe(5);

    engine.playTrainHorn('commuter_kiha40');
    expect(mock.oscillators.length).toBe(7);
  });

  it('updateMotionAudio running -> slowmo_kink -> stopMotionAudio geçişlerini yönetir ve kare başına yeni node tahsis etmez', () => {
    vi.stubGlobal('fetch', undefined);
    vi.spyOn(Date, 'now').mockReturnValue(1000);
    const mock = installMockAudioContext('running');
    const engine = createSoundEngine();

    engine.updateMotionAudio(2.6, 0.8, 'running', 'steam_br86');
    const oscCountAfterStart = mock.oscillators.length;
    const filterCountAfterStart = mock.filters.length;
    expect(oscCountAfterStart).toBeGreaterThanOrEqual(2);
    expect(filterCountAfterStart).toBe(1);

    // Aynı zaman damgasında ardışık running kareleri yeni node üretmemeli
    engine.updateMotionAudio(3.4, 1.1, 'running', 'steam_br86');
    expect(mock.oscillators).toHaveLength(oscCountAfterStart);
    expect(mock.filters).toHaveLength(filterCountAfterStart);

    // slowmo_kink fazına geçince filtre kesim frekansı 360 Hz'e düşmeli
    engine.updateMotionAudio(0.65, 0.4, 'slowmo_kink', 'steam_br86');
    const loopFilter = mock.filters[0];
    expect(loopFilter?.frequency?.setTargetAtTime).toHaveBeenLastCalledWith(
      360,
      mock.instance.currentTime,
      0.06
    );

    // stopMotionAudio aktif motor düğümlerini durdurup bağlantısını keser
    engine.stopMotionAudio();
    expect(mock.oscillators[0]?.stop).toHaveBeenCalledTimes(1);
    expect(mock.oscillators[0]?.disconnect).toHaveBeenCalledTimes(1);
    expect(loopFilter?.disconnect).toHaveBeenCalledTimes(1);

    // idle / finished / crashed fazları da motoru durdurur ve yeni node başlatmaz
    engine.updateMotionAudio(0, 0, 'finished', 'steam_br86');
    expect(mock.oscillators).toHaveLength(oscCountAfterStart);
  });

  it('yerel /audio/*.ogg varlıklarını yalnızca göreli yerel yoldan önbelleğe alır ve örnek motor döngüsü kurar', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(16),
    }));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('location', { origin: 'http://localhost:5173' });

    const mock = installMockAudioContext('running', { withDecode: true });
    const engine = createSoundEngine();

    engine.playClick();
    expect(fetchMock).toHaveBeenCalled();
    for (const call of fetchMock.mock.calls) {
      const requestedUrl = String((call as unknown[])[0]);
      expect(requestedUrl.startsWith('/audio/')).toBe(true);
      expect(requestedUrl.endsWith('.ogg')).toBe(true);
    }

    // Arka plan fetch + decodeAudioData mikro-görev zincirinin tamamlanmasını bekle
    await new Promise((resolve) => setTimeout(resolve, 0));

    vi.spyOn(Date, 'now').mockReturnValue(1000);
    engine.updateMotionAudio(2.6, 0, 'running', 'commuter_kiha40');
    expect(mock.bufferSources.length).toBeGreaterThanOrEqual(1);
    const engineSource = mock.bufferSources[0];
    expect(engineSource?.loop).toBe(true);
    expect(engineSource?.start).toHaveBeenCalledTimes(1);

    engine.updateMotionAudio(0.65, 0, 'slowmo_kink', 'commuter_kiha40');
    expect(engineSource?.playbackRate?.setTargetAtTime).toHaveBeenLastCalledWith(
      0.38,
      mock.instance.currentTime,
      0.05
    );
  });

  it('updateMotionAudio NaN veya sonsuz hız/eğim aldığında AudioParam içine NaN geçirmez', () => {
    vi.stubGlobal('fetch', undefined);
    const mock = installMockAudioContext('running');
    const engine = createSoundEngine();

    engine.updateMotionAudio(Number.NaN, Number.NaN, 'running', 'steam_br86');

    const oscFreqCalls = mock.oscillators[0]?.frequency?.setTargetAtTime?.mock.calls ?? [];
    const gainCalls = mock.gains[1]?.gain?.setTargetAtTime?.mock.calls ?? [];
    expect(oscFreqCalls.length).toBeGreaterThan(0);
    for (const [val] of oscFreqCalls) {
      expect(Number.isFinite(val)).toBe(true);
    }
    for (const [val] of gainCalls) {
      expect(Number.isFinite(val)).toBe(true);
    }
  });
});
