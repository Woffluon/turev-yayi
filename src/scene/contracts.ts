export type {
  CameraPreset,
  ClassificationKind,
  QualityMode,
  QualityProfile,
  QualityTier,
  SceneEventCallbacks,
  SceneTelemetryRef,
  SimulationPhase,
  TrackAnalysis,
  TrackSample,
  TrainArchetype,
} from '../types/contracts';

export const SCENE_DOMAIN = {
  xMin: -6,
  xMax: 6,
  yRenderLimit: 7.5,
} as const;

export const TRACK_TUBE_RADIUS = 0.055;
export const VEHICLE_SCALE = 0.055; // vehicle.glb ~19.997m -> ~1.10m
export const STATION_SCALE = 0.14; // station.glb 12m x 4m -> 1.68m x 0.56m
export const RAIL_HALF_GAUGE = 0.085;
export const RAIL_HEIGHT = 0.065;
export const SLEEPER_WIDTH = 0.34;
export const TRAIN_MAX_SPEED_KMH = 92;

export const SLOWMO_CONFIG = {
  startX: -0.45,
  endX: 0.05,
  timeScale: 0.25,
  holdDurationSec: 1.2,
} as const;

export const PREDICTION_CURTAIN_RANGE = {
  minX: -0.8,
  maxX: 0.8,
  fadeDurationSec: 0.35,
} as const;

export const MODEL_PATHS = {
  vehicle: '/models/vehicle.glb',
  station: '/models/station.glb',
  hdri: '/hdri/studio_light_1k.hdr',
} as const;

export const SCENE_COLORS = {
  air: '#f3f9fe',
  canvas: '#ffffff',
  ink: '#000000',
  accent: '#28b5f6',
  success: '#10b981',
  danger: '#ef4444',
  warning: '#f97316',
  rail: '#1e293b',
  railSupport: '#cbd5e1',
  bridgeSteel: '#64748b',
  curtain: '#e0f2fe',
} as const;

export const RAILWAY_COLORS = {
  ballastBase: '#6b7280',
  ballastDark: '#475569',
  sleeperWood: '#5c4033',
  sleeperCreosote: '#3b2a22',
  railHead: '#94a3b8',
  railWeb: '#334155',
  fastener: '#475569',
  steamBody: '#1e293b',
  steamTrim: '#b91c1c',
  steamBrass: '#d97706',
  dieselBody: '#0f172a',
  dieselStripe: '#f59e0b',
  commuterBody: '#e2e8f0',
  commuterStripe: '#0284c7',
  signalGreen: '#10b981',
  signalRed: '#ef4444',
  headlightWarm: '#fef3c7',
} as const;

export const SCENE_LIGHTING = {
  ambientIntensity: 0.55,
  hemiSky: '#f3f9fe',
  hemiGround: '#cbd5e1',
  hemiIntensity: 0.65,
  keyPosition: [12, 18, 14] as readonly [number, number, number],
  keyColor: '#fffbeb',
  keyIntensity: 1.35,
  fillPosition: [-10, 8, -9] as readonly [number, number, number],
  fillColor: '#dbeafe',
  fillIntensity: 0.45,
} as const;

/**
 * Matematiksel y değerini 3B stüdyo görüş sınırları içinde tutar.
 */
export function clampRenderY(y: number): number {
  if (!Number.isFinite(y)) return 0;
  return Math.max(-SCENE_DOMAIN.yRenderLimit, Math.min(SCENE_DOMAIN.yRenderLimit, y));
}

/**
 * Simülasyon hızını (birim/sn) gösterge paneli için km/s değerine ölçekler.
 */
export function speedUnitsToKmh(speedUnitsPerSec: number, maxNominalSpeed = 4.2): number {
  if (!Number.isFinite(speedUnitsPerSec) || speedUnitsPerSec <= 0) return 0;
  const ratio = Math.min(1.25, speedUnitsPerSec / Math.max(0.1, maxNominalSpeed));
  return Math.round(Math.min(TRAIN_MAX_SPEED_KMH, ratio * TRAIN_MAX_SPEED_KMH));
}

/**
 * Simülasyon fazına ve aktif kalite profiline göre far konisi/ışık şiddetini döner.
 */
export function getHeadlightIntensity(phase: string, enabled: boolean): number {
  if (!enabled) return 0;
  if (phase === 'crashed') return 0.25;
  if (phase === 'slowmo_kink') return 2.4;
  if (phase === 'running') return 1.8;
  return 1.1;
}
