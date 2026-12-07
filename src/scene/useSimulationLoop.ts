import { useEffect, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { soundEngine } from '../audio/synth';
import { sceneTelemetry } from '../store/telemetry';
import { useAppStore } from '../store/useAppStore';
import type { LimitOutcome } from '../types/contracts';
import {
  SCENE_COLORS,
  SCENE_DOMAIN,
  SLOWMO_CONFIG,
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
const SLOW_FRAME_THRESHOLD = 0.04;
const CONSECUTIVE_SLOW_FRAMES = 6;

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

function interpolateSamples(samples: readonly TrackSample[], x: number): SampleLookup {
  if (samples.length === 0) {
    return { y: NaN, dy: NaN, valid: false };
  }

  const first = samples[0];
  const last = samples[samples.length - 1];

  if (x <= first.x) {
    return {
      y: first.y,
      dy: first.dy,
      valid: Number.isFinite(first.y),
    };
  }

  if (x >= last.x) {
    return {
      y: last.y,
      dy: last.dy,
      valid: Number.isFinite(last.y),
    };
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
    return { y: NaN, dy: NaN, valid: false };
  }
  if (!aValid) {
    return { y: b.y, dy: Number.isFinite(b.dy) ? b.dy : 0, valid: true };
  }
  if (!bValid) {
    return { y: a.y, dy: Number.isFinite(a.dy) ? a.dy : 0, valid: true };
  }

  const span = b.x - a.x;
  const t = span > 1e-6 ? (x - a.x) / span : 0;
  const y = a.y + (b.y - a.y) * t;
  const dyA = Number.isFinite(a.dy) ? a.dy : 0;
  const dyB = Number.isFinite(b.dy) ? b.dy : dyA;
  const dy = dyA + (dyB - dyA) * t;

  return { y, dy, valid: Number.isFinite(y) };
}

function sampleTrackAt(analysis: TrackAnalysis, x: number): SampleLookup {
  if (x < 0) {
    return interpolateSamples(analysis.leftSamples, x);
  }
  if (x > 0) {
    return interpolateSamples(analysis.rightSamples, x);
  }
  if (analysis.pointZeroValue !== null) {
    const dy =
      analysis.derivRight.kind === 'finite'
        ? analysis.derivRight.value
        : analysis.derivLeft.kind === 'finite'
          ? analysis.derivLeft.value
          : 0;
    return { y: analysis.pointZeroValue, dy, valid: true };
  }
  return { y: NaN, dy: NaN, valid: false };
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
  onDegradeQuality: () => void;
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

  const internalRef = useRef({
    vx: 0,
    vy: 0,
    crashVisualY: 0,
    slowMoTimer: 0,
    slowMoTriggered: false,
    leftHasTrack: true,
    slowFrames: 0,
    degraded: false,
    lastRunId: -1,
  });

  useEffect(() => {
    const state = internalRef.current;
    state.leftHasTrack = hasAnyValidSample(analysis.leftSamples);

    if (simulationPhase === 'idle') {
      state.vx = 0;
      state.vy = 0;
      state.slowMoTimer = 0;
      state.slowMoTriggered = false;
      particleControllerRef.current?.clear();
      const startSample = interpolateSamples(analysis.leftSamples, SCENE_DOMAIN.xMin);
      const startY = startSample.valid ? startSample.y : 0;
      const startDy = startSample.valid && Number.isFinite(startSample.dy) ? startSample.dy : 0;
      sceneTelemetry.phase = 'idle';
      sceneTelemetry.x = SCENE_DOMAIN.xMin;
      sceneTelemetry.y = startY;
      sceneTelemetry.dy = startDy;
      sceneTelemetry.speed = 0;
      sceneTelemetry.slowMoProgress = 0;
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
      state.leftHasTrack = hasAnyValidSample(analysis.leftSamples);
      particleControllerRef.current?.clear();
      const startSample = interpolateSamples(analysis.leftSamples, SCENE_DOMAIN.xMin);
      const startY = startSample.valid ? startSample.y : 0;
      const startDy = startSample.valid && Number.isFinite(startSample.dy) ? startSample.dy : 0;
      sceneTelemetry.phase = 'running';
      sceneTelemetry.x = SCENE_DOMAIN.xMin;
      sceneTelemetry.y = startY;
      sceneTelemetry.dy = startDy;
      sceneTelemetry.speed = BASE_SPEED;
      sceneTelemetry.slowMoProgress = 0;
      callbacks?.onPhaseChange?.('running');
    }
  }, [analysis.leftSamples, callbacks, particleControllerRef, simulationPhase, simulationRunId]);

  useFrame((_, rawDelta) => {
    const state = internalRef.current;

    if (!state.degraded) {
      if (rawDelta > SLOW_FRAME_THRESHOLD) {
        state.slowFrames += 1;
        if (state.slowFrames >= CONSECUTIVE_SLOW_FRAMES) {
          state.degraded = true;
          onDegradeQuality();
        }
      } else {
        state.slowFrames = 0;
      }
    }

    const phase = sceneTelemetry.phase;
    if (phase === 'idle' || phase === 'finished') {
      return;
    }

    const dt = Math.min(rawDelta, 0.05);

    const transitionPhase = (next: SimulationPhase) => {
      sceneTelemetry.phase = next;
      setSimulationPhase(next);
      callbacks?.onPhaseChange?.(next);
    };

    if (phase === 'crashed') {
      state.vy += GRAVITY * dt;
      sceneTelemetry.x += state.vx * dt;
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
        const lookup = sampleTrackAt(analysis, sceneTelemetry.x);
        const slope = lookup.valid ? lookup.dy : 0;
        const speed = BASE_SPEED * SLOWMO_CONFIG.timeScale;
        const effectiveSlope = Math.min(Math.abs(slope), 4);
        const dx = (speed * dt) / Math.sqrt(1 + effectiveSlope * effectiveSlope);
        sceneTelemetry.x = Math.min(0, sceneTelemetry.x + dx);
        const nextLookup = sampleTrackAt(analysis, sceneTelemetry.x);
        if (nextLookup.valid) {
          sceneTelemetry.y = nextLookup.y;
          sceneTelemetry.dy = nextLookup.dy;
        }
        sceneTelemetry.speed = speed;
        const approachFrac = Math.max(
          0,
          Math.min(1, (sceneTelemetry.x - SLOWMO_CONFIG.startX) / Math.abs(SLOWMO_CONFIG.startX))
        );
        sceneTelemetry.slowMoProgress = approachFrac * 0.25;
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
      sceneTelemetry.x += BASE_SPEED * dt;
      sceneTelemetry.y = 0;
      sceneTelemetry.dy = 0;
      sceneTelemetry.speed = BASE_SPEED;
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

    const currentSample = sampleTrackAt(analysis, sceneTelemetry.x);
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
      const enterSample = sampleTrackAt(analysis, nextX);
      if (enterSample.valid) {
        sceneTelemetry.y = enterSample.y;
        sceneTelemetry.dy = enterSample.dy;
      }
      sceneTelemetry.speed = BASE_SPEED * SLOWMO_CONFIG.timeScale;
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

    // Asimptot süreksizliği (ör. 1/x): görsel sınırda balistik fırlama
    if (
      kind === 'asymptote_discontinuity' &&
      sceneTelemetry.x < 0 &&
      (nextX >= -0.14 ||
        !sampleTrackAt(analysis, nextX).valid ||
        Math.abs(sampleTrackAt(analysis, nextX).y) >= SCENE_DOMAIN.yRenderLimit - 0.1)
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
      const endSample = interpolateSamples(analysis.rightSamples, SCENE_DOMAIN.xMax);
      sceneTelemetry.x = SCENE_DOMAIN.xMax;
      sceneTelemetry.y = endSample.valid ? endSample.y : sceneTelemetry.y;
      sceneTelemetry.dy = endSample.valid && Number.isFinite(endSample.dy) ? endSample.dy : 0;
      sceneTelemetry.speed = 0;
      soundEngine.playSuccessChime();
      transitionPhase('finished');
      callbacks?.onFinish?.();
      return;
    }

    const nextLookup = sampleTrackAt(analysis, nextX);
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
    if (nextLookup.valid) {
      sceneTelemetry.y = nextLookup.y;
      sceneTelemetry.dy = nextLookup.dy;
    }
    sceneTelemetry.speed = BASE_SPEED;
  });
}
