export type AppTab = 'kesif' | 'ayt' | 'tahmin';

export type FunctionFamily =
  | 'sabit'
  | 'polinom'
  | 'rasyonel'
  | 'koklu'
  | 'ustel'
  | 'logaritmik'
  | 'trigonometrik'
  | 'mutlak';

export type PointValueSpec =
  | { kind: 'defined'; value: number }
  | { kind: 'undefined' };

export interface PiecewiseSpec {
  leftExpr: string; // x < 0 icin f1(x)
  pointZero: PointValueSpec; // x = 0 icin f(0) degeri veya Tanimsiz (Delik)
  rightExpr: string; // x > 0 icin f2(x)
}

export type LimitOutcome =
  | { kind: 'finite'; value: number }
  | { kind: 'infinite'; sign: 1 | -1 }
  | { kind: 'undefined' };

export type ClassificationKind =
  | 'undefined_at_zero'
  | 'point_mismatch'
  | 'jump_discontinuity'
  | 'asymptote_discontinuity'
  | 'continuous_kink'
  | 'continuous_vertical_tangent'
  | 'differentiable';

export interface FourStepChecklist {
  step1Defined: boolean;
  step2LimitEqual: boolean;
  step3Continuous: boolean;
  step4Differentiable: boolean;
}

export interface TrackSample {
  x: number;
  y: number; // NaN ise tanim disi
  dy: number; // f'(x), NaN ise turevsiz/tanimsiz
  clamped: boolean;
}

export interface TrackAnalysis {
  valid: boolean;
  errorMessage: string | null;
  classification: ClassificationKind;
  checklist: FourStepChecklist;
  limitLeft: LimitOutcome;
  limitRight: LimitOutcome;
  pointZeroValue: number | null; // null = tanimsiz
  derivLeft: LimitOutcome;
  derivRight: LimitOutcome;
  kinkAngleDeg: number | null;
  leftSamples: TrackSample[]; // x in [-6, 0)
  rightSamples: TrackSample[]; // x in (0, 6]
}

export interface PredictionState {
  enabled: boolean;
  predictedContinuous: boolean | null;
  predictedDifferentiable: boolean | null;
  revealed: boolean;
  resultMatch: 'pending' | 'correct' | 'partial' | 'wrong';
}

export type SimulationPhase =
  | 'idle'
  | 'running'
  | 'slowmo_kink'
  | 'crashed'
  | 'finished';

export interface Dual {
  val: number;
  deriv: number;
}

export interface CompiledExpr {
  source: string;
  evaluateDual(x: number): Dual;
  evaluateValue(x: number): number;
}

export type ParseResult =
  | { ok: true; compiled: CompiledExpr }
  | { ok: false; error: string; position?: number };

export type CameraPreset = 'side' | 'iso' | 'fpv';

export interface SceneTelemetryRef {
  phase: SimulationPhase;
  x: number;
  y: number;
  dy: number;
  speed: number;
  slowMoProgress: number; // 0..1
}

export interface SceneEventCallbacks {
  onPhaseChange(phase: SceneTelemetryRef['phase']): void;
  onKinkSlowMoStart(
    angleDeg: number,
    leftSlope: number,
    rightSlope: number
  ): void;
  onCrash(reason: ClassificationKind): void;
  onFinish(): void;
}

export interface MicroscopeRenderOptions {
  analysis: TrackAnalysis;
  telemetry: SceneTelemetryRef;
  hideJoint: boolean;
  hoverX: number | null;
  dpr: number;
}

export interface SoundEngine {
  setMuted(muted: boolean): void;
  playClick(): void;
  playSlowMoWhoosh(): void;
  playKinkSpark(): void;
  playDropCrash(): void;
  playSuccessChime(): void;
}

export interface PresetExample {
  id: string;
  name: string;
  family: FunctionFamily;
  spec: PiecewiseSpec;
  expectedClassification: ClassificationKind;
  note?: string;
}

export type AytParamName = 'm' | 'n' | 'k';

export interface AytTaskParam {
  name: AytParamName;
  label: string;
  expectedValue: number;
  initialValue: number;
  min: number;
  max: number;
  step: number;
}

export interface AytTask {
  id: string;
  title: string;
  prompt: string;
  targetGoal: 'continuous' | 'differentiable';
  leftTemplate: string;
  pointZeroTemplate: string | 'undefined';
  rightTemplate: string;
  params: readonly AytTaskParam[];
  hint: string;
}
