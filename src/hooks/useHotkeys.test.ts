import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../store/useAppStore';

vi.mock('react', () => ({
  useEffect: (effect: () => void | (() => void)) => {
    effect();
  },
}));

import { useHotkeys } from './useHotkeys';

describe('useHotkeys store entegrasyonu', () => {
  let keydownHandler: ((event: KeyboardEvent) => void) | null = null;

  beforeEach(() => {
    keydownHandler = null;
    vi.stubGlobal('window', {
      addEventListener: vi.fn((type: string, cb: (event: KeyboardEvent) => void) => {
        if (type === 'keydown') {
          keydownHandler = cb;
        }
      }),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal('document', {
      activeElement: null,
    });

    const store = useAppStore.getState();
    store.setActiveTab('kesif');
    store.selectPreset('P04');
    store.setPredictionEnabled(false);
    store.resetSimulation();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function fireKey(key: string, overrides: Partial<KeyboardEvent> = {}): { preventDefault: ReturnType<typeof vi.fn> } {
    const preventDefault = vi.fn();
    const evt = {
      key,
      code: key === ' ' ? 'Space' : key,
      repeat: false,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      target: null,
      preventDefault,
      ...overrides,
    } as unknown as KeyboardEvent;
    keydownHandler?.(evt);
    return { preventDefault };
  }

  it('tahmin sekmesinde geçersiz denklem hatası (errorMessage) varken Space simülasyonu başlatmaz', () => {
    useHotkeys();
    expect(keydownHandler).not.toBeNull();

    useAppStore.getState().setActiveTab('tahmin');
    useAppStore.getState().setSpec({
      leftExpr: '2++x',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'x',
    });
    expect(useAppStore.getState().errorMessage).toBeTruthy();

    const evt = fireKey(' ');
    expect(evt.preventDefault).not.toHaveBeenCalled();
    expect(useAppStore.getState().simulationPhase).toBe('idle');
  });

  it('tahmin sekmesinde tahmin seçilmeden Space simülasyonu başlatmaz; seçilince başlatır', () => {
    useHotkeys();
    useAppStore.getState().setActiveTab('tahmin');
    useAppStore.getState().setPredictionEnabled(true);

    const blocked = fireKey(' ');
    expect(blocked.preventDefault).not.toHaveBeenCalled();
    expect(useAppStore.getState().simulationPhase).toBe('idle');

    useAppStore.getState().setPredictionContinuous(false);
    const allowed = fireKey(' ');
    expect(allowed.preventDefault).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().simulationPhase).toBe('running');
    expect(useAppStore.getState().prediction.revealed).toBe(true);
  });

  it('ayt sekmesinde Space tuşu testAytSolution eylemini tetikler', () => {
    useHotkeys();
    useAppStore.getState().setActiveTab('ayt');
    expect(useAppStore.getState().aytState.tested).toBe(false);

    const evt = fireKey(' ');
    expect(evt.preventDefault).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().aytState.tested).toBe(true);
    expect(useAppStore.getState().simulationPhase).toBe('running');
  });
});
