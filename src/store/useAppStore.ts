import { create } from 'zustand';
import { AYT_TASKS, PRESETS, analyzePiecewise, buildAytSpec } from '../math';
import { soundEngine } from '../audio/synth';
import { stepDownTier } from '../scene/quality';
import { resetTelemetry, sceneTelemetry } from './telemetry';
import type {
  AppTab,
  AytParamName,
  AytTask,
  CameraPreset,
  PiecewiseSpec,
  PredictionState,
  PresetExample,
  QualityMode,
  QualityTier,
  SimulationPhase,
  TrackAnalysis,
  TrainArchetype,
} from '../types/contracts';

const SNAP_THRESHOLD = 0.04;
const CAMERA_ORDER: readonly CameraPreset[] = ['side', 'iso', 'fpv'];

export interface ExploreParams {
  a: number;
  b: number;
  c: number;
  pointZeroMode: 'auto' | 'number' | 'undefined';
  pointZeroValue: number;
  snapEnabled: boolean;
}

export interface AytState {
  selectedTaskId: string;
  paramValues: Partial<Record<AytParamName, number>>;
  tested: boolean;
}

export interface AppState {
  activeTab: AppTab;
  spec: PiecewiseSpec;
  analysis: TrackAnalysis;
  lastValidAnalysis: TrackAnalysis;
  errorMessage: string | null;
  activePresetId: string | null;
  exploreBaseSpec: PiecewiseSpec;
  exploreBaseAnalysis: TrackAnalysis;
  exploreParams: ExploreParams;
  aytState: AytState;
  prediction: PredictionState;
  simulationPhase: SimulationPhase;
  simulationRunId: number;
  cameraPreset: CameraPreset;
  muted: boolean;
  trainArchetype: TrainArchetype;
  qualityMode: QualityMode;
  detectedTier: QualityTier;
  effectiveTier: QualityTier;
  showFps: boolean;

  setActiveTab: (tab: AppTab) => void;
  selectPreset: (presetId: string) => void;
  setSpec: (nextSpec: PiecewiseSpec) => void;
  updateExploreParams: (partial: Partial<ExploreParams>) => void;
  resetExploreParams: () => void;
  selectAytTask: (taskId: string) => void;
  setAytParam: (name: AytParamName, value: number) => void;
  testAytSolution: () => void;
  setPredictionEnabled: (enabled: boolean) => void;
  setPredictionContinuous: (continuous: boolean) => void;
  setPredictionDifferentiable: (differentiable: boolean) => void;
  revealPrediction: () => void;
  startSimulation: () => void;
  resetSimulation: () => void;
  setSimulationPhase: (phase: SimulationPhase) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  cycleCameraPreset: () => void;
  setMuted: (muted: boolean) => void;
  toggleMuted: () => void;
  setTrainArchetype: (archetype: TrainArchetype) => void;
  setQualityMode: (mode: QualityMode) => void;
  setDetectedTier: (tier: QualityTier) => void;
  degradeEffectiveTier: () => void;
  setShowFps: (show: boolean) => void;
  toggleShowFps: () => void;
  isJointHidden: () => boolean;
}

function roundClean(value: number): number {
  const rounded = Math.round(value * 10000) / 10000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function snapValue(value: number, targets: readonly number[], enabled: boolean): number {
  const clean = roundClean(value);
  if (!enabled) return clean;
  for (const target of targets) {
    if (Number.isFinite(target) && Math.abs(clean - target) < SNAP_THRESHOLD) {
      return roundClean(target);
    }
  }
  return clean;
}

function formatNum(n: number): string {
  return String(roundClean(n));
}

function applyScale(expr: string, a: number): string {
  const trimmed = expr.trim();
  if (a === 1) return trimmed;
  if (a === 0 || trimmed === '0') return '0';
  if (a === -1) return `-(${trimmed})`;
  return `${formatNum(a)}*(${trimmed})`;
}

function buildExploreSpec(baseSpec: PiecewiseSpec, params: ExploreParams): PiecewiseSpec {
  const leftExpr = applyScale(baseSpec.leftExpr, params.a);

  let rightExpr = applyScale(baseSpec.rightExpr, params.a);
  if (params.b !== 0) {
    const absB = formatNum(Math.abs(params.b));
    const term = absB === '1' ? 'x' : `${absB}*x`;
    if (rightExpr === '0') {
      rightExpr = params.b > 0 ? term : `-${term}`;
    } else {
      rightExpr = params.b > 0 ? `${rightExpr} + ${term}` : `${rightExpr} - ${term}`;
    }
  }
  if (params.c !== 0) {
    const absC = formatNum(Math.abs(params.c));
    if (rightExpr === '0') {
      rightExpr = params.c > 0 ? absC : `-${absC}`;
    } else {
      rightExpr = params.c > 0 ? `${rightExpr} + ${absC}` : `${rightExpr} - ${absC}`;
    }
  }

  let pointZero: PiecewiseSpec['pointZero'];
  if (params.pointZeroMode === 'undefined') {
    pointZero = { kind: 'undefined' };
  } else if (params.pointZeroMode === 'number') {
    pointZero = { kind: 'defined', value: roundClean(params.pointZeroValue) };
  } else if (baseSpec.pointZero.kind === 'undefined') {
    pointZero = { kind: 'undefined' };
  } else {
    pointZero = { kind: 'defined', value: roundClean(baseSpec.pointZero.value * params.a) };
  }

  return { leftExpr, pointZero, rightExpr };
}

function syncTelemetryStart(analysis: TrackAnalysis): void {
  const first = analysis.leftSamples[0];
  if (first && Number.isFinite(first.y)) {
    resetTelemetry(first.x, first.y, Number.isFinite(first.dy) ? first.dy : 0);
  } else {
    resetTelemetry(-6, 0, 0);
  }
}

function buildInitialAytValues(task: AytTask | undefined): Partial<Record<AytParamName, number>> {
  if (!task) return {};
  const values: Partial<Record<AytParamName, number>> = {};
  for (const param of task.params) {
    values[param.name] = param.initialValue;
  }
  return values;
}

function evaluatePredictionMatch(
  prediction: PredictionState,
  analysis: TrackAnalysis
): PredictionState['resultMatch'] {
  if (prediction.predictedContinuous === null || prediction.predictedDifferentiable === null) {
    return 'pending';
  }
  const actualCont = analysis.checklist.step3Continuous;
  const actualDiff = analysis.checklist.step4Differentiable;
  const contOk = prediction.predictedContinuous === actualCont;
  const diffOk = prediction.predictedDifferentiable === actualDiff;
  if (contOk && diffOk) return 'correct';
  if (contOk || diffOk) return 'partial';
  return 'wrong';
}

function findPreset(presetId: string): PresetExample | undefined {
  return PRESETS.find((p) => p.id === presetId);
}

function findAytTask(taskId: string): AytTask | undefined {
  return AYT_TASKS.find((t) => t.id === taskId);
}

const defaultPreset = findPreset('P04') ?? findPreset('P01') ?? PRESETS[0];
const fallbackSpec: PiecewiseSpec = {
  leftExpr: 'abs(x)',
  pointZero: { kind: 'defined', value: 0 },
  rightExpr: 'abs(x)',
};
const initialSpec = defaultPreset ? defaultPreset.spec : fallbackSpec;
const initialAnalysis = analyzePiecewise(initialSpec);

const defaultAytTask = findAytTask('A01') ?? AYT_TASKS[0];
const initialAytValues = buildInitialAytValues(defaultAytTask);

syncTelemetryStart(initialAnalysis);

const initialPrediction: PredictionState = {
  enabled: false,
  predictedContinuous: null,
  predictedDifferentiable: null,
  revealed: false,
  resultMatch: 'pending',
};

export const useAppStore = create<AppState>()((set, get) => ({
  activeTab: 'kesif',
  spec: initialSpec,
  analysis: initialAnalysis,
  lastValidAnalysis: initialAnalysis,
  errorMessage: initialAnalysis.valid ? null : initialAnalysis.errorMessage,
  activePresetId: defaultPreset ? defaultPreset.id : null,
  exploreBaseSpec: initialSpec,
  exploreBaseAnalysis: initialAnalysis,
  exploreParams: {
    a: 1,
    b: 0,
    c: 0,
    pointZeroMode: 'auto',
    pointZeroValue: initialSpec.pointZero.kind === 'defined' ? initialSpec.pointZero.value : 0,
    snapEnabled: true,
  },
  aytState: {
    selectedTaskId: defaultAytTask ? defaultAytTask.id : 'A01',
    paramValues: initialAytValues,
    tested: false,
  },
  prediction: initialPrediction,
  simulationPhase: 'idle',
  simulationRunId: 0,
  cameraPreset: 'iso',
  muted: false,
  trainArchetype: 'steam_br86',
  qualityMode: 'auto',
  detectedTier: 'faz2',
  effectiveTier: 'faz2',
  showFps: false,

  setActiveTab(tab) {
    const state = get();
    if (state.activeTab === tab) return;

    if (tab === 'ayt') {
      const task = findAytTask(state.aytState.selectedTaskId) ?? AYT_TASKS[0];
      const nextSpec = task ? buildAytSpec(task, state.aytState.paramValues) : state.spec;
      const result = analyzePiecewise(nextSpec);
      const validAnalysis = result.valid ? result : state.lastValidAnalysis;
      syncTelemetryStart(validAnalysis);
      set({
        activeTab: tab,
        spec: nextSpec,
        analysis: validAnalysis,
        lastValidAnalysis: validAnalysis,
        errorMessage: result.valid ? null : result.errorMessage,
        aytState: { ...state.aytState, tested: false },
        simulationPhase: 'idle',
      });
      return;
    }

    if (tab === 'kesif') {
      const nextSpec = buildExploreSpec(state.exploreBaseSpec, state.exploreParams);
      const result = analyzePiecewise(nextSpec);
      const validAnalysis = result.valid ? result : state.lastValidAnalysis;
      syncTelemetryStart(validAnalysis);
      set({
        activeTab: tab,
        spec: nextSpec,
        analysis: validAnalysis,
        lastValidAnalysis: validAnalysis,
        errorMessage: result.valid ? null : result.errorMessage,
        simulationPhase: 'idle',
      });
      return;
    }

    // 'tahmin'
    syncTelemetryStart(state.lastValidAnalysis);
    set({
      activeTab: tab,
      prediction: {
        ...state.prediction,
        revealed: false,
        resultMatch: 'pending',
      },
      simulationPhase: 'idle',
    });
  },

  selectPreset(presetId) {
    const preset = findPreset(presetId);
    if (!preset) return;

    const state = get();
    const result = analyzePiecewise(preset.spec);
    const validAnalysis = result.valid ? result : state.lastValidAnalysis;
    syncTelemetryStart(validAnalysis);

    set({
      activePresetId: preset.id,
      spec: preset.spec,
      analysis: validAnalysis,
      lastValidAnalysis: validAnalysis,
      errorMessage: result.valid ? null : result.errorMessage,
      exploreBaseSpec: preset.spec,
      exploreBaseAnalysis: validAnalysis,
      exploreParams: {
        a: 1,
        b: 0,
        c: 0,
        pointZeroMode: 'auto',
        pointZeroValue: preset.spec.pointZero.kind === 'defined' ? preset.spec.pointZero.value : 0,
        snapEnabled: state.exploreParams.snapEnabled,
      },
      prediction: {
        ...state.prediction,
        revealed: false,
        resultMatch: 'pending',
      },
      simulationPhase: 'idle',
    });
  },

  setSpec(nextSpec) {
    const state = get();
    const result = analyzePiecewise(nextSpec);

    if (result.valid) {
      syncTelemetryStart(result);
      set({
        activePresetId: null,
        spec: nextSpec,
        analysis: result,
        lastValidAnalysis: result,
        errorMessage: null,
        prediction: {
          ...state.prediction,
          revealed: false,
          resultMatch: 'pending',
        },
        simulationPhase: 'idle',
      });
    } else {
      set({
        activePresetId: null,
        spec: nextSpec,
        analysis: state.lastValidAnalysis,
        errorMessage: result.errorMessage ?? 'Geçersiz matematiksel ifade.',
        prediction: {
          ...state.prediction,
          revealed: false,
          resultMatch: 'pending',
        },
        simulationPhase: 'idle',
      });
    }
  },

  updateExploreParams(partial) {
    const state = get();
    const baseAnalysis = state.exploreBaseAnalysis;
    const snap = partial.snapEnabled ?? state.exploreParams.snapEnabled;

    const rawA = partial.a ?? state.exploreParams.a;
    const a = snapValue(rawA, [0, 1, -1], snap);

    const baseLeftLim = baseAnalysis.limitLeft.kind === 'finite' ? baseAnalysis.limitLeft.value : null;
    const baseRightLim = baseAnalysis.limitRight.kind === 'finite' ? baseAnalysis.limitRight.value : null;
    const cTargets: number[] = [0];
    if (baseLeftLim !== null && baseRightLim !== null) {
      cTargets.push(a * (baseLeftLim - baseRightLim));
    }
    const rawC = partial.c ?? state.exploreParams.c;
    const c = snapValue(rawC, cTargets, snap);

    const baseLeftDeriv = baseAnalysis.derivLeft.kind === 'finite' ? baseAnalysis.derivLeft.value : null;
    const baseRightDeriv = baseAnalysis.derivRight.kind === 'finite' ? baseAnalysis.derivRight.value : null;
    const bTargets: number[] = [0];
    if (baseLeftDeriv !== null && baseRightDeriv !== null) {
      bTargets.push(a * (baseLeftDeriv - baseRightDeriv));
    }
    const rawB = partial.b ?? state.exploreParams.b;
    const b = snapValue(rawB, bTargets, snap);

    const pointZeroTargets: number[] = [0];
    if (baseLeftLim !== null) pointZeroTargets.push(a * baseLeftLim);
    if (baseRightLim !== null) pointZeroTargets.push(a * baseRightLim + c);
    const rawPointZeroVal = partial.pointZeroValue ?? state.exploreParams.pointZeroValue;
    const pointZeroValue = snapValue(rawPointZeroVal, pointZeroTargets, snap);

    const pointZeroMode =
      partial.pointZeroMode ??
      (partial.pointZeroValue !== undefined ? 'number' : state.exploreParams.pointZeroMode);

    const nextParams: ExploreParams = {
      a,
      b,
      c,
      pointZeroMode,
      pointZeroValue,
      snapEnabled: snap,
    };

    const nextSpec = buildExploreSpec(state.exploreBaseSpec, nextParams);
    const result = analyzePiecewise(nextSpec);

    if (result.valid) {
      syncTelemetryStart(result);
      set({
        exploreParams: nextParams,
        spec: nextSpec,
        analysis: result,
        lastValidAnalysis: result,
        errorMessage: null,
        simulationPhase: 'idle',
      });
    } else {
      set({
        exploreParams: nextParams,
        spec: nextSpec,
        analysis: state.lastValidAnalysis,
        errorMessage: result.errorMessage ?? 'Geçersiz parametre değeri.',
        simulationPhase: 'idle',
      });
    }
  },

  resetExploreParams() {
    const state = get();
    const result = analyzePiecewise(state.exploreBaseSpec);
    const validAnalysis = result.valid ? result : state.lastValidAnalysis;
    syncTelemetryStart(validAnalysis);

    set({
      exploreParams: {
        a: 1,
        b: 0,
        c: 0,
        pointZeroMode: 'auto',
        pointZeroValue:
          state.exploreBaseSpec.pointZero.kind === 'defined'
            ? state.exploreBaseSpec.pointZero.value
            : 0,
        snapEnabled: state.exploreParams.snapEnabled,
      },
      spec: state.exploreBaseSpec,
      analysis: validAnalysis,
      lastValidAnalysis: validAnalysis,
      errorMessage: result.valid ? null : result.errorMessage,
      simulationPhase: 'idle',
    });
  },

  selectAytTask(taskId) {
    const task = findAytTask(taskId);
    if (!task) return;
    const state = get();
    const paramValues = buildInitialAytValues(task);
    const nextSpec = buildAytSpec(task, paramValues);
    const result = analyzePiecewise(nextSpec);
    const validAnalysis = result.valid ? result : state.lastValidAnalysis;
    syncTelemetryStart(validAnalysis);

    set({
      aytState: {
        selectedTaskId: task.id,
        paramValues,
        tested: false,
      },
      spec: nextSpec,
      analysis: validAnalysis,
      lastValidAnalysis: validAnalysis,
      errorMessage: result.valid ? null : result.errorMessage,
      simulationPhase: 'idle',
    });
  },

  setAytParam(name, value) {
    const state = get();
    const task = findAytTask(state.aytState.selectedTaskId);
    if (!task) return;

    const nextValues: Partial<Record<AytParamName, number>> = {
      ...state.aytState.paramValues,
      [name]: Number.isFinite(value) ? value : 0,
    };
    const nextSpec = buildAytSpec(task, nextValues);
    const result = analyzePiecewise(nextSpec);

    if (result.valid) {
      syncTelemetryStart(result);
      set({
        aytState: {
          ...state.aytState,
          paramValues: nextValues,
          tested: false,
        },
        spec: nextSpec,
        analysis: result,
        lastValidAnalysis: result,
        errorMessage: null,
        simulationPhase: 'idle',
      });
    } else {
      set({
        aytState: {
          ...state.aytState,
          paramValues: nextValues,
          tested: false,
        },
        spec: nextSpec,
        analysis: state.lastValidAnalysis,
        errorMessage: result.errorMessage ?? 'Geçersiz parametre değeri.',
        simulationPhase: 'idle',
      });
    }
  },

  testAytSolution() {
    const state = get();
    if (state.errorMessage || !state.analysis.valid) return;
    syncTelemetryStart(state.analysis);
    sceneTelemetry.phase = 'running';
    soundEngine.playClick();
    set({
      aytState: { ...state.aytState, tested: true },
      simulationPhase: 'running',
      simulationRunId: state.simulationRunId + 1,
    });
  },

  setPredictionEnabled(enabled) {
    const state = get();
    syncTelemetryStart(state.analysis);
    set({
      prediction: {
        enabled,
        predictedContinuous: null,
        predictedDifferentiable: null,
        revealed: false,
        resultMatch: 'pending',
      },
      simulationPhase: 'idle',
    });
  },

  setPredictionContinuous(continuous) {
    const state = get();
    const nextDiff =
      continuous === false
        ? false
        : state.prediction.predictedContinuous === false
          ? null
          : state.prediction.predictedDifferentiable;

    set({
      prediction: {
        ...state.prediction,
        predictedContinuous: continuous,
        predictedDifferentiable: nextDiff,
        revealed: false,
        resultMatch: 'pending',
      },
    });
  },

  setPredictionDifferentiable(differentiable) {
    const state = get();
    // REQ-04: Süreksiz seçiliyse türevlenemez kilidi kaldırılamaz
    if (state.prediction.predictedContinuous === false) {
      set({
        prediction: {
          ...state.prediction,
          predictedDifferentiable: false,
        },
      });
      return;
    }
    set({
      prediction: {
        ...state.prediction,
        predictedDifferentiable: differentiable,
        revealed: false,
        resultMatch: 'pending',
      },
    });
  },

  revealPrediction() {
    const state = get();
    set({
      prediction: {
        ...state.prediction,
        revealed: true,
        resultMatch: evaluatePredictionMatch(state.prediction, state.analysis),
      },
    });
  },

  startSimulation() {
    const state = get();
    if (!state.analysis.valid || state.errorMessage !== null) return;
    if (
      state.activeTab === 'tahmin' &&
      state.prediction.enabled &&
      (state.prediction.predictedContinuous === null ||
        state.prediction.predictedDifferentiable === null)
    ) {
      return;
    }

    syncTelemetryStart(state.analysis);
    sceneTelemetry.phase = 'running';
    soundEngine.playClick();

    const nextPrediction =
      state.activeTab === 'tahmin' && state.prediction.enabled
        ? {
            ...state.prediction,
            revealed: true,
            resultMatch: evaluatePredictionMatch(state.prediction, state.analysis),
          }
        : state.prediction;

    const nextAytState =
      state.activeTab === 'ayt' ? { ...state.aytState, tested: true } : state.aytState;

    set({
      prediction: nextPrediction,
      aytState: nextAytState,
      simulationPhase: 'running',
      simulationRunId: state.simulationRunId + 1,
    });
  },

  resetSimulation() {
    const state = get();
    syncTelemetryStart(state.analysis);
    set({ simulationPhase: 'idle' });
  },

  setSimulationPhase(phase) {
    sceneTelemetry.phase = phase;
    set({ simulationPhase: phase });
  },

  setCameraPreset(preset) {
    set({ cameraPreset: preset });
  },

  cycleCameraPreset() {
    const current = get().cameraPreset;
    const idx = CAMERA_ORDER.indexOf(current);
    const next = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    set({ cameraPreset: next });
  },

  setMuted(muted) {
    soundEngine.setMuted(muted);
    set({ muted });
  },

  toggleMuted() {
    const nextMuted = !get().muted;
    soundEngine.setMuted(nextMuted);
    set({ muted: nextMuted });
  },

  setTrainArchetype(archetype) {
    set({ trainArchetype: archetype });
  },

  setQualityMode(mode) {
    const state = get();
    const effectiveTier = mode === 'auto' ? state.detectedTier : mode;
    set({ qualityMode: mode, effectiveTier });
  },

  setDetectedTier(tier) {
    const state = get();
    const effectiveTier = state.qualityMode === 'auto' ? tier : state.effectiveTier;
    set({ detectedTier: tier, effectiveTier });
  },

  degradeEffectiveTier() {
    const state = get();
    const next = stepDownTier(state.effectiveTier);
    if (next === state.effectiveTier) return;
    set({ effectiveTier: next });
  },

  setShowFps(show) {
    set({ showFps: show });
  },

  toggleShowFps() {
    set((state) => ({ showFps: !state.showFps }));
  },

  isJointHidden() {
    const state = get();
    if (state.activeTab === 'ayt' && !state.aytState.tested) {
      return true;
    }
    if (state.activeTab === 'tahmin' && state.prediction.enabled && !state.prediction.revealed) {
      return true;
    }
    return false;
  },
}));
