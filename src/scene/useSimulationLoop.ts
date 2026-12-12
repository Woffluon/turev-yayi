import { useEffect, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { soundEngine } from '../audio/synth';
import { sceneTelemetry } from '../store/telemetry';
import { useAppStore } from '../store/useAppStore';
import type { LimitOutcome, TrainArchetype } from '../types/contracts';
import {
  SCENE_COLORS,
  SCENE_DOMAIN,
  SLOWMO_CONFIG,
  TRACK_TUBE_RADIUS,
  clampRenderY,
  type SceneEventCallbacks,
  type SimulationPhase,
  type TrackAnalysis,
  type TrackSample,
} from './contracts';
import type { ParticleSystemHandle } from './Particles';

interface SampleLookup {
  y: number;
  dy: number;
  valid: boolean;
}

const BASE_SPEED = 2.6;
const GRAVITY = -11.5;
const WHEEL_RADIUS = 0.085;
const SLOW_FRAME_THRESHOLD = 0.038;
const CONSECUTIVE_SLOW_FRAMES = 10;
const DEGRADE_COOLDOWN_SEC = 2.5;

function outcomeToSlope(outcome: LimitOutcome): number {
  if (outcome.kind === 'finite') return outcome.value;
  if (outcome.kind === 'infinite') return outcome.sign * 100;
  return 0;
}

function outcomeToY(outcome: LimitOutcome, fallback = 0): number {
  if (outcome.kind === 'finite') return outcome.value;
  if (outcome.kind === 'infinite') return outcome.sign * SCENE_DOMAIN.yRenderLimit;
  return fallback;
}

function computeThrottle(speed: number, slope: number, phase: SimulationPhase): number {
  if (phase === 'idle' || phase === 'finished' || phase === 'crashed') return 0;
  const speedRatio = Math.max(0, Math.min(1, speed / BASE_SPEED));
  const safeSlope = Number.isFinite(slope) ? Math.max(-3, Math.min(3, slope)) : 0;
  const slopeLoad = safeSlope * 0.14;
  const base = phase === 'slowmo_kink' ? 0.24 * speedRatio : 0.48 * speedRatio + slopeLoad;
  return Math.max(0, Math.min(1, base));
}

function emitSmokePuff(
  controller: ParticleSystemHandle | null,
  archetype: TrainArchetype,
  x: number,
  y: number,
  dy: number
): void {
  if (!controller?.emitPuff) return;
  if (archetype === 'commuter_kiha40') return;

  const safeDy = Number.isFinite(dy) ? Math.max(-3.2, Math.min(3.2, dy)) : 0;
  const pitch = Math.atan2(safeDy, 1);
  const chimneyX = x + Math.cos(pitch) * 0.22 - Math.sin(pitch) * 0.34;
  const chimneyY = clampRenderY(y) + TRACK_TUBE_RADIUS + Math.sin(pitch) * 0.22 + Math.cos(pitch) * 0.34;
  const colorHex = archetype === 'steam_br86' ? '#e2e8f0' : '#475569';
  controller.emitPuff(chimneyX, chimneyY, 0, colorHex, 1);
}

function interpolateSamplesInto(
  samples: readonly TrackSample[],
  x: number,
  out: SampleLookup
): void {
  if (samples.length === 0) {
    out.y = NaN;
    out.dy = NaN;
    out.valid = false;
    return;
  }

  const first = samples[0];
  const last = samples[samples.length - 1];

  if (x <= first.x) {
    out.y = first.y;
    out.dy = first.dy;
    out.valid = Number.isFinite(first.y);
    return;
  }

  if (x >= last.x) {
    out.y = last.y;
    out.dy = last.dy;
    out.valid = Number.isFinite(last.y);
    return;
  }

  let lo = 0;
  let hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].x <= x) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = samples[lo];
  const b = samples[hi];
  const aValid = Number.isFinite(a.y);
  const bValid = Number.isFinite(b.y);

  if (!aValid && !bValid) {
    out.y = NaN;
    out.dy = NaN;
    out.valid = false;
    return;
  }
  if (!aValid) {
    out.y = b.y;
    out.dy = Number.isFinite(b.dy) ? b.dy : 0;
    out.valid = true;
    return;
  }
  if (!bValid) {
    out.y = a.y;
    out.dy = Number.isFinite(a.dy) ? a.dy : 0;
    out.valid = true;
    return;
  }

  const span = b.x - a.x;
  const t = span > 1e-6 ? (x - a.x) / span : 0;
  const y = a.y + (b.y - a.y) * t;
  const dyA = Number.isFinite(a.dy) ? a.dy : 0;
  const dyB = Number.isFinite(b.dy) ? b.dy : dyA;

  out.y = y;
  out.dy = dyA + (dyB - dyA) * t;
  out.valid = Number.isFinite(y);
}

function sampleTrackInto(analysis: TrackAnalysis, x: number, out: SampleLookup): void {
  if (x < 0) {
    interpolateSamplesInto(analysis.leftSamples, x, out);
    return;
  }
  if (x > 0) {
    interpolateSamplesInto(analysis.rightSamples, x, out);
    return;
  }
  if (analysis.pointZeroValue !== null) {
    out.y = analysis.pointZeroValue;
    out.dy =
      analysis.derivRight.kind === 'finite'
        ? analysis.derivRight.value
        : analysis.derivLeft.kind === 'finite'
          ? analysis.derivLeft.value
          : 0;
    out.valid = true;
    return;
  }
  out.y = NaN;
  out.dy = NaN;
  out.valid = false;
}

function hasAnyValidSample(samples: readonly TrackSample[]): boolean {
  for (let i = 0; i < samples.length; i++) {
    if (Number.isFinite(samples[i].y)) return true;
  }
  return false;
}

export interface UseSimulationLoopOptions {
  callbacks?: Partial<SceneEventCallbacks>;
  particleControllerRef: RefObject<ParticleSystemHandle | null>;
  onDegradeQuality?: () => void;
}

export function useSimulationLoop({
  callbacks,
  particleControllerRef,
  onDegradeQuality,
}: UseSimulationLoopOptions): void {
  const analysis = useAppStore((s) => s.analysis);
  const simulationPhase = useAppStore((s) => s.simulationPhase);
  const simulationRunId = useAppStore((s) => s.simulationRunId);
  const setSimulationPhase = useAppStore((s) => s.setSimulationPhase);
  const trainArchetype = useAppStore((s) => s.trainArchetype);
  const qualityMode = useAppStore((s) => s.qualityMode);
  const degradeEffectiveTier = useAppStore((s) => s.degradeEffectiveTier);

  const internalRef = useRef({
    vx: 0,
    vy: 0,
    crashVisualY: 0,
    slowMoTimer: 0,
    slowMoTriggered: false,
    leftHasTrack: true,
    slowFrames: 0,
    degradeCooldown: 0,
    smokeTimer: 0,
    lastRunId: -1,
    scratchSample: { y: 0, dy: 0, valid: false } as SampleLookup,
    nextSample: { y: 0, dy: 0, valid: false } as SampleLookup,
  });

  useEffect(() => {
    return () => {
      soundEngine.stopMotionAudio?.();
    };
  }, []);

  useEffect(() => {
    const state = internalRef.current;
    state.leftHasTrack = hasAnyValidSample(analysis.leftSamples);

    if (simulationPhase === 'idle') {
      state.vx = 0;
      state.vy = 0;
      state.slowMoTimer = 0;
      state.slowMoTriggered = false;
      state.smokeTimer = 0;
      particleControllerRef.current?.clear();
      soundEngine.stopMotionAudio?.();
      interpolateSamplesInto(analysis.leftSamples, SCENE_DOMAIN.xMin, state.scratchSample);
      const startY = state.scratchSample.valid ? state.scratchSample.y : 0;
      const startDy =
        state.scratchSample.valid && Number.isFinite(state.scratchSample.dy)
          ? state.scratchSample.dy
          : 0;
      sceneTelemetry.phase = 'idle';
      sceneTelemetry.x = SCENE_DOMAIN.xMin;
      sceneTelemetry.y = startY;
      sceneTelemetry.dy = startDy;
      sceneTelemetry.speed = 0;
      sceneTelemetry.slowMoProgress = 0;
      sceneTelemetry.wheelAngleRad = 0;
      sceneTelemetry.throttle = 0;
    } else if (simulationPhase === 'finished' || simulationPhase === 'crashed') {
      soundEngine.stopMotionAudio?.();
    }
  }, [analysis, particleControllerRef, simulationPhase]);

  useEffect(() => {
    const state = internalRef.current;
    if (simulationRunId !== state.lastRunId && simulationPhase === 'running') {
      state.lastRunId = simulationRunId;
      state.vx = 0;
      state.vy = 0;
      state.slowMoTimer = 0;
      state.slowMoTriggered = false;
      state.smokeTimer = 0;
      state.leftHasTrack = hasAnyValidSample(analysis.leftSamples);
      particleControllerRef.current?.clear();
      interpolateSamplesInto(analysis.leftSamples, SCENE_DOMAIN.xMin, state.scratchSample);
      const startY = state.scratchSample.valid ? state.scratchSample.y : 0;
      const startDy =
        state.scratchSample.valid && Number.isFinite(state.scratchSample.dy)
          ? state.scratchSample.dy
          : 0;
      sceneTelemetry.phase = 'running';
      sceneTelemetry.x = SCENE_DOMAIN.xMin;
      sceneTelemetry.y = startY;
      sceneTelemetry.dy = startDy;
      sceneTelemetry.speed = BASE_SPEED;
      sceneTelemetry.slowMoProgress = 0;
      sceneTelemetry.wheelAngleRad = 0;
      sceneTelemetry.throttle = computeThrottle(BASE_SPEED, startDy, 'running');
      soundEngine.playTrainHorn?.(trainArchetype);
      callbacks?.onPhaseChange?.('running');
    }
  }, [
    analysis.leftSamples,
    callbacks,
    particleControllerRef,
    simulationPhase,
    simulationRunId,
    trainArchetype,
  ]);

  useFrame((_, rawDelta) => {
    const state = internalRef.current;

    // React state güncellemeden yumuşak EMA FPS ölçümü
    const instantFps = rawDelta > 0.001 ? Math.min(120, 1 / rawDelta) : 60;
    const prevFps = sceneTelemetry.effectiveFps > 0 ? sceneTelemetry.effectiveFps : 60;
    sceneTelemetry.effectiveFps = prevFps * 0.9 + instantFps * 0.1;

    if (state.degradeCooldown > 0) {
      state.degradeCooldown = Math.max(0, state.degradeCooldown - Math.min(rawDelta, 0.1));
    }

    if (qualityMode === 'auto' && state.degradeCooldown <= 0) {
      if (rawDelta > SLOW_FRAME_THRESHOLD) {
        state.slowFrames += 1;
        if (state.slowFrames >= CONSECUTIVE_SLOW_FRAMES) {
          state.slowFrames = 0;
          state.degradeCooldown = DEGRADE_COOLDOWN_SEC;
          degradeEffectiveTier();
          onDegradeQuality?.();
        }
      } else {
        state.slowFrames = 0;
      }
    } else {
      state.slowFrames = 0;
    }

    const phase = sceneTelemetry.phase;
    if (phase === 'idle' || phase === 'finished') {
      sceneTelemetry.throttle = 0;
      return;
    }

    const dt = Math.min(rawDelta, 0.05);

    const transitionPhase = (next: SimulationPhase) => {
      sceneTelemetry.phase = next;
      if (next === 'idle' || next === 'finished' || next === 'crashed') {
        sceneTelemetry.throttle = 0;
        soundEngine.stopMotionAudio?.();
      }
      setSimulationPhase(next);
      callbacks?.onPhaseChange?.(next);
    };

    if (phase === 'crashed') {
      sceneTelemetry.throttle = 0;
      state.vy += GRAVITY * dt;
      const dxCrash = state.vx * dt;
      sceneTelemetry.x += dxCrash;
      sceneTelemetry.wheelAngleRad += dxCrash / WHEEL_RADIUS;
      state.crashVisualY += state.vy * dt;
      sceneTelemetry.y = state.crashVisualY;
      sceneTelemetry.dy = Math.abs(state.vx) > 0.05 ? state.vy / state.vx : -8;
      sceneTelemetry.speed = Math.hypot(state.vx, state.vy);
      if (state.crashVisualY < -14) {
        state.vx = 0;
        state.vy = 0;
        sceneTelemetry.speed = 0;
      }
      return;
    }

    const kind = analysis.classification;

    if (phase === 'slowmo_kink') {
      if (sceneTelemetry.x < 0) {
        sampleTrackInto(analysis, sceneTelemetry.x, state.scratchSample);
        const slope = state.scratchSample.valid ? state.scratchSample.dy : 0;
        const speed = BASE_SPEED * SLOWMO_CONFIG.timeScale;
        const effectiveSlope = Math.min(Math.abs(slope), 4);
        const dx = (speed * dt) / Math.sqrt(1 + effectiveSlope * effectiveSlope);
        sceneTelemetry.x = Math.min(0, sceneTelemetry.x + dx);
        sceneTelemetry.wheelAngleRad += dx / WHEEL_RADIUS;
        sampleTrackInto(analysis, sceneTelemetry.x, state.nextSample);
        if (state.nextSample.valid) {
          sceneTelemetry.y = state.nextSample.y;
          sceneTelemetry.dy = state.nextSample.dy;
        }
        sceneTelemetry.speed = speed;
        sceneTelemetry.throttle = computeThrottle(speed, sceneTelemetry.dy, 'slowmo_kink');
        const approachFrac = Math.max(
          0,
          Math.min(1, (sceneTelemetry.x - SLOWMO_CONFIG.startX) / Math.abs(SLOWMO_CONFIG.startX))
        );
        sceneTelemetry.slowMoProgress = approachFrac * 0.25;

        state.smokeTimer += dt;
        const smokeInterval = trainArchetype === 'steam_br86' ? 0.22 : 0.3;
        if (state.smokeTimer >= smokeInterval) {
          state.smokeTimer = 0;
          emitSmokePuff(
            particleControllerRef.current,
            trainArchetype,
            sceneTelemetry.x,
            sceneTelemetry.y,
            sceneTelemetry.dy
          );
        }
        soundEngine.updateMotionAudio?.(
          sceneTelemetry.speed,
          sceneTelemetry.dy,
          'slowmo_kink',
          trainArchetype
        );
        return;
      }

      // x = 0 kritik noktasında 1.2s teğet okları açılımı
      state.slowMoTimer += dt;
      const holdFrac = Math.min(1, state.slowMoTimer / SLOWMO_CONFIG.holdDurationSec);
      const progress = 0.25 + holdFrac * 0.75;
      sceneTelemetry.slowMoProgress = progress;
      sceneTelemetry.x = 0;
      sceneTelemetry.y = analysis.pointZeroValue ?? outcomeToY(analysis.limitLeft, 0);
      sceneTelemetry.dy = outcomeToSlope(analysis.derivLeft);
      sceneTelemetry.speed = 0;
      sceneTelemetry.throttle = 0;

      soundEngine.updateMotionAudio?.(0, sceneTelemetry.dy, 'slowmo_kink', trainArchetype);

      if (holdFrac >= 1) {
        const jointY = clampRenderY(
          analysis.pointZeroValue ?? outcomeToY(analysis.limitLeft, 0)
        );
        state.crashVisualY = jointY;
        state.vx = 1.65;
        state.vy = 2.9;
        sceneTelemetry.x = 0;
        sceneTelemetry.y = jointY;
        sceneTelemetry.speed = Math.hypot(state.vx, state.vy);
        soundEngine.playKinkSpark();
        particleControllerRef.current?.emitBurst(0, jointY, 0, 48, SCENE_COLORS.warning, 4.8);
        transitionPhase('crashed');
        callbacks?.onCrash?.(kind);
      }
      return;
    }

    // phase === 'running'
    if (!state.leftHasTrack) {
      const dxMissing = BASE_SPEED * dt;
      sceneTelemetry.x += dxMissing;
      sceneTelemetry.wheelAngleRad += dxMissing / WHEEL_RADIUS;
      sceneTelemetry.y = 0;
      sceneTelemetry.dy = 0;
      sceneTelemetry.speed = BASE_SPEED;
      sceneTelemetry.throttle = computeThrottle(BASE_SPEED, 0, 'running');
      soundEngine.updateMotionAudio?.(BASE_SPEED, 0, 'running', trainArchetype);
      if (sceneTelemetry.x >= -5.2) {
        state.crashVisualY = 0;
        state.vx = 0.8;
        state.vy = -0.6;
        soundEngine.playDropCrash();
        particleControllerRef.current?.emitBurst(
          sceneTelemetry.x,
          0,
          0,
          32,
          SCENE_COLORS.danger,
          3.6
        );
        transitionPhase('crashed');
        callbacks?.onCrash?.('undefined_at_zero');
      }
      return;
    }

    const currentSample = state.scratchSample;
    sampleTrackInto(analysis, sceneTelemetry.x, currentSample);
    const currentSlope =
      currentSample.valid && Number.isFinite(currentSample.dy) ? currentSample.dy : 0;
    const clampedForSpeed = Math.min(Math.abs(currentSlope), 4);
    const dx = (BASE_SPEED * dt) / Math.sqrt(1 + clampedForSpeed * clampedForSpeed);
    const nextX = sceneTelemetry.x + dx;

    // Sivri köşe / dikey teğet ağır çekim bölgesi girişi
    if (
      !state.slowMoTriggered &&
      (kind === 'continuous_kink' || kind === 'continuous_vertical_tangent') &&
      nextX >= SLOWMO_CONFIG.startX &&
      nextX <= SLOWMO_CONFIG.endX
    ) {
      state.slowMoTriggered = true;
      state.slowMoTimer = 0;
      sceneTelemetry.x = nextX;
      sceneTelemetry.wheelAngleRad += dx / WHEEL_RADIUS;
      sampleTrackInto(analysis, nextX, state.nextSample);
      if (state.nextSample.valid) {
        sceneTelemetry.y = state.nextSample.y;
        sceneTelemetry.dy = state.nextSample.dy;
      }
      sceneTelemetry.speed = BASE_SPEED * SLOWMO_CONFIG.timeScale;
      sceneTelemetry.throttle = computeThrottle(
        sceneTelemetry.speed,
        sceneTelemetry.dy,
        'slowmo_kink'
      );
      sceneTelemetry.slowMoProgress = 0;

      soundEngine.playSlowMoWhoosh();
      transitionPhase('slowmo_kink');
      callbacks?.onKinkSlowMoStart?.(
        analysis.kinkAngleDeg ?? 90,
        outcomeToSlope(analysis.derivLeft),
        outcomeToSlope(analysis.derivRight)
      );
      return;
    }

    const nextLookup = state.nextSample;
    sampleTrackInto(analysis, nextX, nextLookup);

    // Asimptot süreksizliği (ör. 1/x): görsel sınırda balistik fırlama
    if (
      kind === 'asymptote_discontinuity' &&
      sceneTelemetry.x < 0 &&
      (nextX >= -0.14 ||
        !nextLookup.valid ||
        Math.abs(nextLookup.y) >= SCENE_DOMAIN.yRenderLimit - 0.1)
    ) {
      const launchY = clampRenderY(currentSample.valid ? currentSample.y : 0);
      const angle = Math.atan2(Math.max(-4, Math.min(4, currentSlope)), 1);
      state.crashVisualY = launchY;
      state.vx = Math.max(0.8, Math.cos(angle) * BASE_SPEED * 1.15);
      state.vy = Math.sin(angle) * BASE_SPEED * 1.15 + 1.4;
      sceneTelemetry.y = launchY;
      soundEngine.playDropCrash();
      particleControllerRef.current?.emitBurst(
        sceneTelemetry.x,
        launchY,
        0,
        40,
        SCENE_COLORS.danger,
        4.4
      );
      transitionPhase('crashed');
      callbacks?.onCrash?.(kind);
      return;
    }

    // x = 0 kritik noktası geçişi
    if (sceneTelemetry.x < 0 && nextX >= 0) {
      if (kind === 'undefined_at_zero' || kind === 'point_mismatch') {
        const holeY = clampRenderY(outcomeToY(analysis.limitLeft, currentSample.y));
        state.crashVisualY = holeY;
        state.vx = 0.55;
        state.vy = -0.9;
        sceneTelemetry.x = 0;
        sceneTelemetry.y = holeY;
        sceneTelemetry.dy = -6;
        soundEngine.playDropCrash();
        particleControllerRef.current?.emitBurst(0, holeY, 0, 36, SCENE_COLORS.danger, 3.8);
        transitionPhase('crashed');
        callbacks?.onCrash?.(kind);
        return;
      }

      if (kind === 'jump_discontinuity') {
        const launchY = clampRenderY(outcomeToY(analysis.limitLeft, currentSample.y));
        const slope = outcomeToSlope(analysis.derivLeft);
        const angle = Math.atan2(Math.max(-3.5, Math.min(3.5, slope)), 1);
        state.crashVisualY = launchY;
        state.vx = Math.cos(angle) * BASE_SPEED * 1.15;
        state.vy = Math.sin(angle) * BASE_SPEED * 1.15 + 1.6;
        sceneTelemetry.x = 0;
        sceneTelemetry.y = launchY;
        soundEngine.playDropCrash();
        particleControllerRef.current?.emitBurst(0, launchY, 0, 40, SCENE_COLORS.danger, 4.2);
        transitionPhase('crashed');
        callbacks?.onCrash?.(kind);
        return;
      }
    }

    if (nextX >= SCENE_DOMAIN.xMax) {
      interpolateSamplesInto(analysis.rightSamples, SCENE_DOMAIN.xMax, nextLookup);
      sceneTelemetry.wheelAngleRad += (SCENE_DOMAIN.xMax - sceneTelemetry.x) / WHEEL_RADIUS;
      sceneTelemetry.x = SCENE_DOMAIN.xMax;
      sceneTelemetry.y = nextLookup.valid ? nextLookup.y : sceneTelemetry.y;
      sceneTelemetry.dy = nextLookup.valid && Number.isFinite(nextLookup.dy) ? nextLookup.dy : 0;
      sceneTelemetry.speed = 0;
      sceneTelemetry.throttle = 0;
      soundEngine.playSuccessChime();
      transitionPhase('finished');
      callbacks?.onFinish?.();
      return;
    }

    if (!nextLookup.valid && kind !== 'differentiable') {
      const fallbackY = clampRenderY(currentSample.valid ? currentSample.y : 0);
      state.crashVisualY = fallbackY;
      state.vx = 0.7;
      state.vy = -0.8;
      sceneTelemetry.y = fallbackY;
      soundEngine.playDropCrash();
      particleControllerRef.current?.emitBurst(
        sceneTelemetry.x,
        fallbackY,
        0,
        32,
        SCENE_COLORS.danger,
        3.6
      );
      transitionPhase('crashed');
      callbacks?.onCrash?.(kind);
      return;
    }

    sceneTelemetry.x = nextX;
    sceneTelemetry.wheelAngleRad += dx / WHEEL_RADIUS;
    if (nextLookup.valid) {
      sceneTelemetry.y = nextLookup.y;
      sceneTelemetry.dy = nextLookup.dy;
    }
    sceneTelemetry.speed = BASE_SPEED;
    sceneTelemetry.throttle = computeThrottle(BASE_SPEED, sceneTelemetry.dy, 'running');

    state.smokeTimer += dt;
    const smokeInterval = trainArchetype === 'steam_br86' ? 0.11 : 0.16;
    if (state.smokeTimer >= smokeInterval) {
      state.smokeTimer = 0;
      emitSmokePuff(
        particleControllerRef.current,
        trainArchetype,
        sceneTelemetry.x,
        sceneTelemetry.y,
        sceneTelemetry.dy
      );
    }

    soundEngine.updateMotionAudio?.(
      sceneTelemetry.speed,
      sceneTelemetry.dy,
      'running',
      trainArchetype
    );
  });
}
