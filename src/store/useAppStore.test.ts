import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetTelemetry, sceneTelemetry } from './telemetry';
import { useAppStore } from './useAppStore';

describe('useAppStore (RAM-only Zustand store)', () => {
  beforeEach(() => {
    useAppStore.getState().setActiveTab('kesif');
    useAppStore.getState().selectPreset('P04');
    useAppStore.getState().setPredictionEnabled(false);
    useAppStore.getState().setMuted(false);
    useAppStore.getState().setCameraPreset('iso');
    useAppStore.getState().setTrainArchetype('steam_br86');
    useAppStore.getState().setDetectedTier('faz2');
    useAppStore.getState().setQualityMode('auto');
    useAppStore.getState().resetSimulation();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('0 localStorage ve 0 sessionStorage çağrısı yapar', () => {
    const localMock = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
      key: vi.fn(),
      length: 0,
    };
    const sessionMock = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
      key: vi.fn(),
      length: 0,
    };

    vi.stubGlobal('localStorage', localMock);
    vi.stubGlobal('sessionStorage', sessionMock);

    const store = useAppStore.getState();
    store.selectPreset('P01');
    store.updateExploreParams({ c: 0.5, b: 0.25, a: 1.5 });
    store.setActiveTab('ayt');
    store.setAytParam('m', 2);
    store.testAytSolution();
    store.setActiveTab('tahmin');
    store.setPredictionEnabled(true);
    store.setPredictionContinuous(false);
    store.startSimulation();
    store.toggleMuted();
    store.cycleCameraPreset();
    store.resetSimulation();

    expect(localMock.getItem).not.toHaveBeenCalled();
    expect(localMock.setItem).not.toHaveBeenCalled();
    expect(localMock.removeItem).not.toHaveBeenCalled();
    expect(localMock.clear).not.toHaveBeenCalled();

    expect(sessionMock.getItem).not.toHaveBeenCalled();
    expect(sessionMock.setItem).not.toHaveBeenCalled();
    expect(sessionMock.removeItem).not.toHaveBeenCalled();
    expect(sessionMock.clear).not.toHaveBeenCalled();
  });

  it('0 document.cookie okuma/yazma çağrısı yapar', () => {
    const cookieGet = vi.fn(() => '');
    const cookieSet = vi.fn();
    const docMock = {};
    Object.defineProperty(docMock, 'cookie', {
      get: cookieGet,
      set: cookieSet,
      configurable: true,
    });
    vi.stubGlobal('document', docMock);

    const store = useAppStore.getState();
    store.selectPreset('P01');
    store.setActiveTab('ayt');
    store.setAytParam('m', 2);
    store.testAytSolution();
    store.setActiveTab('tahmin');
    store.setPredictionEnabled(true);
    store.setPredictionContinuous(false);
    store.startSimulation();
    store.resetSimulation();

    expect(cookieGet).not.toHaveBeenCalled();
    expect(cookieSet).not.toHaveBeenCalled();
  });

  it('REQ-04: Süreksiz seçildiğinde Türevlenemez otomatik kilitlenir', () => {
    const store = useAppStore.getState();
    store.setActiveTab('tahmin');
    store.selectPreset('P04');
    store.setPredictionEnabled(true);

    expect(useAppStore.getState().isJointHidden()).toBe(true);

    store.setPredictionContinuous(false);
    expect(useAppStore.getState().prediction.predictedContinuous).toBe(false);
    expect(useAppStore.getState().prediction.predictedDifferentiable).toBe(false);

    // Kilitliyken türevlenebilir=true yapılamaz
    store.setPredictionDifferentiable(true);
    expect(useAppStore.getState().prediction.predictedDifferentiable).toBe(false);

    // Sürekli=true seçilince kilit açılır ve türevlenebilirlik yeniden seçilebilir
    store.setPredictionContinuous(true);
    expect(useAppStore.getState().prediction.predictedContinuous).toBe(true);
    expect(useAppStore.getState().prediction.predictedDifferentiable).toBeNull();

    store.setPredictionDifferentiable(false);
    expect(useAppStore.getState().prediction.predictedDifferentiable).toBe(false);

    store.startSimulation();
    const afterStart = useAppStore.getState();
    expect(afterStart.prediction.revealed).toBe(true);
    expect(afterStart.prediction.resultMatch).toBe('correct');
    expect(afterStart.isJointHidden()).toBe(false);
  });

  it('REQ-14: AYT gizlilik kilidi Test Et öncesi eklemi gizler, düzenlemede yeniden gizler', () => {
    expect(useAppStore.getState().isJointHidden()).toBe(false);

    useAppStore.getState().setActiveTab('ayt');
    expect(useAppStore.getState().aytState.tested).toBe(false);
    expect(useAppStore.getState().isJointHidden()).toBe(true);

    useAppStore.getState().setAytParam('m', 2);
    expect(useAppStore.getState().aytState.tested).toBe(false);
    expect(useAppStore.getState().isJointHidden()).toBe(true);

    useAppStore.getState().testAytSolution();
    expect(useAppStore.getState().aytState.tested).toBe(true);
    expect(useAppStore.getState().isJointHidden()).toBe(false);
    expect(useAppStore.getState().simulationPhase).toBe('running');

    // Parametre değiştirilince gizlilik kilidi geri kapanır
    useAppStore.getState().setAytParam('n', 3);
    expect(useAppStore.getState().aytState.tested).toBe(false);
    expect(useAppStore.getState().isJointHidden()).toBe(true);
    expect(useAppStore.getState().simulationPhase).toBe('idle');
  });

  it('REQ-13: 1 Keşif sürgüleri |Δ| < 0.04 eşiğinde yumuşak yakalama uygular ve geçersiz girişte lastValidAnalysis korunur', () => {
    useAppStore.getState().selectPreset('P04');
    useAppStore.getState().updateExploreParams({ c: 0.03, a: 1.02, b: -2.02 });

    const snapped = useAppStore.getState();
    expect(snapped.exploreParams.c).toBe(0);
    expect(snapped.exploreParams.a).toBe(1);
    expect(snapped.exploreParams.b).toBe(-2);
    expect(snapped.spec.rightExpr).toContain('- 2*x');

    useAppStore.getState().updateExploreParams({ snapEnabled: false, c: 0.03 });
    expect(useAppStore.getState().exploreParams.c).toBe(0.03);

    const prevValid = useAppStore.getState().lastValidAnalysis;
    useAppStore.getState().setSpec({
      leftExpr: 'INVALID(((',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: '0',
    });
    const afterInvalid = useAppStore.getState();
    expect(afterInvalid.errorMessage).toBeTruthy();
    expect(afterInvalid.analysis).toBe(prevValid);
    expect(afterInvalid.lastValidAnalysis).toBe(prevValid);
  });

  it('sekme geçişleri, kamera döngüsü ve mutable 60 FPS telemetri referansını korur', () => {
    const ref = sceneTelemetry;
    resetTelemetry(-6, 4, -2);
    expect(sceneTelemetry).toBe(ref);
    expect(sceneTelemetry.x).toBe(-6);
    expect(sceneTelemetry.y).toBe(4);
    expect(sceneTelemetry.dy).toBe(-2);
    expect(sceneTelemetry.phase).toBe('idle');

    useAppStore.getState().startSimulation();
    expect(useAppStore.getState().simulationPhase).toBe('running');
    expect(sceneTelemetry.phase).toBe('running');

    useAppStore.getState().setActiveTab('tahmin');
    expect(useAppStore.getState().simulationPhase).toBe('idle');
    expect(sceneTelemetry.phase).toBe('idle');

    expect(useAppStore.getState().cameraPreset).toBe('iso');
    useAppStore.getState().cycleCameraPreset();
    expect(useAppStore.getState().cameraPreset).toBe('fpv');
    useAppStore.getState().cycleCameraPreset();
    expect(useAppStore.getState().cameraPreset).toBe('side');
  });

  it('tren arketipi, kalite kademesi ve auto/degrade davranışını RAM-only korur', () => {
    const initial = useAppStore.getState();
    expect(initial.trainArchetype).toBe('steam_br86');
    expect(initial.qualityMode).toBe('auto');
    expect(initial.detectedTier).toBe('faz2');
    expect(initial.effectiveTier).toBe('faz2');

    initial.setTrainArchetype('diesel_f4nv');
    expect(useAppStore.getState().trainArchetype).toBe('diesel_f4nv');

    initial.setTrainArchetype('commuter_kiha40');
    expect(useAppStore.getState().trainArchetype).toBe('commuter_kiha40');

    // Auto modda detectedTier değişince effectiveTier senkronlanır
    useAppStore.getState().setDetectedTier('faz3_4');
    expect(useAppStore.getState().detectedTier).toBe('faz3_4');
    expect(useAppStore.getState().effectiveTier).toBe('faz3_4');

    // FPS koruması kademe düşürür: faz3_4 -> faz2 -> faz1 -> faz1
    useAppStore.getState().degradeEffectiveTier();
    expect(useAppStore.getState().effectiveTier).toBe('faz2');
    useAppStore.getState().degradeEffectiveTier();
    expect(useAppStore.getState().effectiveTier).toBe('faz1');
    useAppStore.getState().degradeEffectiveTier();
    expect(useAppStore.getState().effectiveTier).toBe('faz1');

    // Manuel mod seçildiğinde detectedTier güncellemeleri effectiveTier'ı ezmez
    useAppStore.getState().setQualityMode('faz3_4');
    expect(useAppStore.getState().qualityMode).toBe('faz3_4');
    expect(useAppStore.getState().effectiveTier).toBe('faz3_4');

    useAppStore.getState().setDetectedTier('faz1');
    expect(useAppStore.getState().detectedTier).toBe('faz1');
    expect(useAppStore.getState().effectiveTier).toBe('faz3_4');

    // Yeniden auto moda geçince detectedTier devreye girer
    useAppStore.getState().setQualityMode('auto');
    expect(useAppStore.getState().effectiveTier).toBe('faz1');

    // FPS göstergesi varsayılan kapalıdır ve RAM-only açılıp kapatılabilir
    expect(useAppStore.getState().showFps).toBe(false);
    useAppStore.getState().toggleShowFps();
    expect(useAppStore.getState().showFps).toBe(true);
    useAppStore.getState().setShowFps(false);
    expect(useAppStore.getState().showFps).toBe(false);
  });

  it('yeni telemetri alanlarını (wheelAngleRad, throttle, effectiveFps) korur ve sıfırlar', () => {
    sceneTelemetry.wheelAngleRad = 3.14;
    sceneTelemetry.throttle = 0.85;
    sceneTelemetry.effectiveFps = 48;

    resetTelemetry(-6, 0, 0);
    expect(sceneTelemetry.wheelAngleRad).toBe(0);
    expect(sceneTelemetry.throttle).toBe(0);
    expect(sceneTelemetry.effectiveFps).toBe(48);
  });

  it('ardışık startSimulation / resetSimulation çağrılarında runId ve telemetriyi tutarlı yönetir', () => {
    const startRunId = useAppStore.getState().simulationRunId;
    useAppStore.getState().startSimulation();
    expect(useAppStore.getState().simulationPhase).toBe('running');
    expect(useAppStore.getState().simulationRunId).toBe(startRunId + 1);

    // Çalışırken yeniden başlatma runId'yi artırır ve telemetriyi başa sarar
    sceneTelemetry.x = 2.5;
    useAppStore.getState().startSimulation();
    expect(useAppStore.getState().simulationRunId).toBe(startRunId + 2);
    expect(sceneTelemetry.x).toBe(-6);
    expect(sceneTelemetry.phase).toBe('running');

    useAppStore.getState().resetSimulation();
    expect(useAppStore.getState().simulationPhase).toBe('idle');
    expect(sceneTelemetry.phase).toBe('idle');
    expect(sceneTelemetry.x).toBe(-6);
  });

  it('hatalı ifade varken (errorMessage != null) startSimulation ve testAytSolution simülasyonu başlatmaz', () => {
    const store = useAppStore.getState();
    store.setActiveTab('tahmin');
    store.setSpec({
      leftExpr: '2++x',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'x',
    });
    expect(useAppStore.getState().errorMessage).toBeTruthy();

    useAppStore.getState().startSimulation();
    expect(useAppStore.getState().simulationPhase).toBe('idle');

    // AYT sekmesinde de hata varken testAytSolution başlamamalı
    useAppStore.getState().setActiveTab('ayt');
    useAppStore.setState({ errorMessage: 'Geçersiz parametre' });
    useAppStore.getState().testAytSolution();
    expect(useAppStore.getState().simulationPhase).toBe('idle');
    expect(useAppStore.getState().aytState.tested).toBe(false);
  });

  it('tahmin modu açıkken tahmin seçimleri tamamlanmadan startSimulation eklemi açmaz', () => {
    const store = useAppStore.getState();
    store.setActiveTab('tahmin');
    store.setPredictionEnabled(true);

    expect(useAppStore.getState().prediction.predictedContinuous).toBeNull();
    useAppStore.getState().startSimulation();

    expect(useAppStore.getState().simulationPhase).toBe('idle');
    expect(useAppStore.getState().prediction.revealed).toBe(false);
    expect(useAppStore.getState().isJointHidden()).toBe(true);
  });
});
