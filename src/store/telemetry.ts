import type { SceneTelemetryRef } from '../types/contracts';

/**
 * 60 FPS requestAnimationFrame döngüsünde React yeniden çizimine yol açmadan
 * doğrudan güncellenen tekil (singleton) sahne telemetri referansı.
 */
export const sceneTelemetry: Required<SceneTelemetryRef> = {
  phase: 'idle',
  x: -6,
  y: 0,
  dy: 0,
  speed: 0,
  slowMoProgress: 0,
  wheelAngleRad: 0,
  throttle: 0,
  effectiveFps: 60,
};

export function resetTelemetry(startX = -6, startY = 0, startDy = 0): void {
  sceneTelemetry.phase = 'idle';
  sceneTelemetry.x = Number.isFinite(startX) ? startX : -6;
  sceneTelemetry.y = Number.isFinite(startY) ? startY : 0;
  sceneTelemetry.dy = Number.isFinite(startDy) ? startDy : 0;
  sceneTelemetry.speed = 0;
  sceneTelemetry.slowMoProgress = 0;
  sceneTelemetry.wheelAngleRad = 0;
  sceneTelemetry.throttle = 0;
}
