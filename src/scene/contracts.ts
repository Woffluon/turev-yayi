export type {
  CameraPreset,
  ClassificationKind,
  SceneEventCallbacks,
  SceneTelemetryRef,
  SimulationPhase,
  TrackAnalysis,
  TrackSample,
} from '../types/contracts';

export const SCENE_DOMAIN = {
  xMin: -6,
  xMax: 6,
  yRenderLimit: 7.5,
} as const;

export const TRACK_TUBE_RADIUS = 0.055;
export const VEHICLE_SCALE = 0.055; // vehicle.glb ~19.997m -> ~1.10m
export const STATION_SCALE = 0.14; // station.glb 12m x 4m -> 1.68m x 0.56m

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

/**
 * Matematiksel y değerini 3B stüdyo görüş sınırları içinde tutar.
 */
export function clampRenderY(y: number): number {
  if (!Number.isFinite(y)) return 0;
  return Math.max(-SCENE_DOMAIN.yRenderLimit, Math.min(SCENE_DOMAIN.yRenderLimit, y));
}
