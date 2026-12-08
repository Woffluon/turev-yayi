import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { sceneTelemetry } from '../store/telemetry';
import { useAppStore } from '../store/useAppStore';
import type { TrackAnalysis, TrackSample } from '../types/contracts';
import {
  RAIL_HEIGHT,
  RAILWAY_COLORS,
  SCENE_DOMAIN,
  clampRenderY,
  getHeadlightIntensity,
} from './contracts';
import { resolveQualityProfile } from './quality';
import { CommuterCoach, CommuterKiha40 } from './trains/CommuterKiha40';
import { DieselF4nv } from './trains/DieselF4nv';
import { CoalTender, SteamBr86 } from './trains/SteamBr86';

const TRAIN_DISPLAY_SCALE = 1.35;
const STEAM_WAGON_ARC_DIST = 1.4;
const COMMUTER_WAGON_ARC_DIST = 1.46;
const ARC_WALK_STEPS = 6;
const REFERENCE_WHEEL_RADIUS = 0.068 * TRAIN_DISPLAY_SCALE;
const MAX_SLOPE = 3.2;

interface SampleLookup {
  y: number;
  dy: number;
  valid: boolean;
}

interface WagonPose {
  x: number;
  y: number;
  pitch: number;
  valid: boolean;
}

function clampSlope(dy: number): number {
  if (!Number.isFinite(dy)) return 0;
  return Math.max(-MAX_SLOPE, Math.min(MAX_SLOPE, dy));
}

function interpolateSamplesZeroAlloc(
  samples: readonly TrackSample[],
  x: number,
  out: SampleLookup
): void {
  const len = samples.length;
  if (len === 0) {
    out.y = 0;
    out.dy = 0;
    out.valid = false;
    return;
  }

  const first = samples[0];
  const last = samples[len - 1];

  if (x <= first.x) {
    out.y = Number.isFinite(first.y) ? first.y : 0;
    out.dy = Number.isFinite(first.dy) ? first.dy : 0;
    out.valid = Number.isFinite(first.y);
    return;
  }

  if (x >= last.x) {
    out.y = Number.isFinite(last.y) ? last.y : 0;
    out.dy = Number.isFinite(last.dy) ? last.dy : 0;
    out.valid = Number.isFinite(last.y);
    return;
  }

  let lo = 0;
  let hi = len - 1;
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
    out.y = 0;
    out.dy = 0;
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

function sampleTrackZeroAlloc(
  analysis: TrackAnalysis,
  x: number,
  hideRightArm: boolean,
  out: SampleLookup
): void {
  if (x < 0) {
    interpolateSamplesZeroAlloc(analysis.leftSamples, x, out);
    return;
  }
  if (x > 0) {
    if (hideRightArm) {
      out.y = 0;
      out.dy = 0;
      out.valid = false;
      return;
    }
    interpolateSamplesZeroAlloc(analysis.rightSamples, x, out);
    return;
  }
  if (analysis.pointZeroValue !== null && Number.isFinite(analysis.pointZeroValue)) {
    out.y = analysis.pointZeroValue;
    out.dy =
      analysis.derivRight.kind === 'finite' && !hideRightArm
        ? analysis.derivRight.value
        : analysis.derivLeft.kind === 'finite'
          ? analysis.derivLeft.value
          : 0;
    out.valid = true;
    return;
  }
  out.y = 0;
  out.dy = 0;
  out.valid = false;
}

/**
 * Lokomotif merkezinden ray eğrisi boyunca gerçek yay uzunluğu (arc-length) kadar geriye yürür.
 * Eğer vagon x < SCENE_DOMAIN.xMin bölgesine taşıyorsa başlangıç teğet doğrusunu geriye uzatarak
 * rijit kuplör mesafesini ve eğimini kusursuz korur (sıfır çakışma / sıfır kırılma).
 */
function computeWagonPoseZeroAlloc(
  analysis: TrackAnalysis,
  locoX: number,
  locoY: number,
  locoSlope: number,
  arcDist: number,
  hideRightArm: boolean,
  scratchLookup: SampleLookup,
  out: WagonPose
): void {
  let curX = locoX;
  let curY = locoY;
  let curSlope = locoSlope;
  let remaining = arcDist;
  const stepTarget = arcDist / ARC_WALK_STEPS;

  for (let i = 0; i < ARC_WALK_STEPS; i++) {
    const stepL = Math.min(stepTarget, remaining);
    if (stepL <= 1e-6) break;

    // Eğer başlangıç sınırının solundaysak doğrudan başlangıç teğet ışını boyunca geriye uzat
    if (curX <= SCENE_DOMAIN.xMin + 1e-4) {
      interpolateSamplesZeroAlloc(analysis.leftSamples, SCENE_DOMAIN.xMin, scratchLookup);
      const startDy = scratchLookup.valid ? clampSlope(scratchLookup.dy) : curSlope;
      const dx = remaining / Math.sqrt(1 + startDy * startDy);
      curX -= dx;
      curY -= startDy * dx;
      curSlope = startDy;
      remaining = 0;
      break;
    }

    const dx = stepL / Math.sqrt(1 + curSlope * curSlope);
    const nextX = curX - dx;

    if (nextX < SCENE_DOMAIN.xMin) {
      // xMin'e kadar olan yay uzunluğunu tüket, kalanını başlangıç teğet doğrusuyla uzat
      const partDx = curX - SCENE_DOMAIN.xMin;
      const partArc = partDx * Math.sqrt(1 + curSlope * curSlope);
      const remAfterEdge = Math.max(0, remaining - partArc);

      interpolateSamplesZeroAlloc(analysis.leftSamples, SCENE_DOMAIN.xMin, scratchLookup);
      const edgeY = scratchLookup.valid ? clampRenderY(scratchLookup.y) : curY - curSlope * partDx;
      const startDy = scratchLookup.valid ? clampSlope(scratchLookup.dy) : curSlope;
      const extDx = remAfterEdge / Math.sqrt(1 + startDy * startDy);

      curX = SCENE_DOMAIN.xMin - extDx;
      curY = edgeY - startDy * extDx;
      curSlope = startDy;
      remaining = 0;
      break;
    }

    sampleTrackZeroAlloc(analysis, nextX, hideRightArm, scratchLookup);
    if (scratchLookup.valid) {
      const nextY = clampRenderY(scratchLookup.y);
      // Süreksizlik / sıçrama (jump) üzerinden geçerken ani zıplamayı yumuşat
      if (Math.abs(nextY - curY) > 1.8) {
        curX = nextX;
        curY -= curSlope * dx;
      } else {
        curX = nextX;
        curY = nextY;
        curSlope = clampSlope(scratchLookup.dy);
      }
    } else {
      curX = nextX;
      curY -= curSlope * dx;
    }

    remaining -= stepL;
  }

  out.x = curX;
  out.y = curY;
  out.pitch = Math.atan2(curSlope, 1);
  out.valid = Number.isFinite(curX) && Number.isFinite(curY);
}

export function VehicleRig() {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const wagonGroupRef = useRef<THREE.Group>(null);
  const wagonBodyRef = useRef<THREE.Group>(null);
  const spotLightRef = useRef<THREE.SpotLight>(null);
  const pointLightRef = useRef<THREE.PointLight>(null);
  const spotTargetRef = useRef<THREE.Object3D>(null);

  const wheelAngleRef = useRef<number>(0);
  const throttleRef = useRef<number>(0);
  const prevTelemetryWheelRef = useRef<number>(0);
  const prevTelemetryThrottleRef = useRef<number>(0);
  const scratchLookupRef = useRef<SampleLookup>({ y: 0, dy: 0, valid: false });
  const wagonPoseRef = useRef<WagonPose>({ x: -7.4, y: 0, pitch: 0, valid: false });

  const trainArchetype = useAppStore((s) => s.trainArchetype);
  const effectiveTier = useAppStore((s) => s.effectiveTier);
  const analysis = useAppStore((s) => s.analysis);
  const activeTab = useAppStore((s) => s.activeTab);
  const aytTested = useAppStore((s) => s.aytState.tested);
  const simulationPhase = useAppStore((s) => s.simulationPhase);

  const tier = resolveQualityProfile(effectiveTier);
  const hideRightArm = activeTab === 'ayt' && !aytTested;
  const classification = analysis.classification;
  const showWagon =
    tier.enableWagons &&
    (trainArchetype === 'steam_br86' || trainArchetype === 'commuter_kiha40');
  const headlightIntensity = getHeadlightIntensity(simulationPhase, tier.enableHeadlightCone);
  const wagonArcDist =
    trainArchetype === 'steam_br86' ? STEAM_WAGON_ARC_DIST : COMMUTER_WAGON_ARC_DIST;

  useEffect(() => {
    const light = spotLightRef.current;
    const target = spotTargetRef.current;
    if (light && target) {
      light.target = target;
    }
  }, [tier.enableHeadlightCone, trainArchetype]);

  useFrame((state, rawDelta) => {
    const group = groupRef.current;
    const body = bodyRef.current;
    if (!group || !body) return;

    const dt = Math.min(rawDelta, 0.05);
    const phase = sceneTelemetry.phase;
    const x = sceneTelemetry.x;
    const y = phase === 'crashed' ? sceneTelemetry.y : clampRenderY(sceneTelemetry.y);

    group.position.set(x, y + RAIL_HEIGHT, 0);

    const clampedSlope = clampSlope(sceneTelemetry.dy);
    const targetPitch = Math.atan2(clampedSlope, 1);

    if (phase === 'slowmo_kink') {
      const jitter =
        Math.sin(state.clock.elapsedTime * 42) * 0.016 * sceneTelemetry.slowMoProgress;
      body.rotation.set(jitter, 0, targetPitch);
      body.position.set(0, 0, 0);
    } else if (
      phase === 'crashed' &&
      (classification === 'continuous_kink' || classification === 'continuous_vertical_tangent')
    ) {
      body.rotation.set(0.32, 0.16, targetPitch * 0.7 - 0.32);
      body.position.set(0, 0, 0);
    } else {
      body.rotation.set(0, 0, targetPitch);
      body.position.set(0, 0, 0);
    }

    // Update wheel angle & throttle refs with zero allocations
    const extWheel = sceneTelemetry.wheelAngleRad;
    if (extWheel !== undefined && extWheel !== prevTelemetryWheelRef.current) {
      prevTelemetryWheelRef.current = extWheel;
      wheelAngleRef.current = extWheel;
    } else if (phase === 'running' || phase === 'slowmo_kink') {
      wheelAngleRef.current += (sceneTelemetry.speed * dt) / REFERENCE_WHEEL_RADIUS;
    } else if (phase === 'idle' && x <= SCENE_DOMAIN.xMin + 0.01) {
      wheelAngleRef.current = 0;
    }

    const extThrottle = sceneTelemetry.throttle;
    if (extThrottle !== undefined && extThrottle !== prevTelemetryThrottleRef.current) {
      prevTelemetryThrottleRef.current = extThrottle;
      throttleRef.current = extThrottle;
    } else if (phase === 'running') {
      throttleRef.current = Math.min(1, sceneTelemetry.speed / 2.6);
    } else if (phase === 'slowmo_kink') {
      throttleRef.current = 0.35;
    } else {
      throttleRef.current = 0;
    }

    // Gerçekçi ön far aydınlatması (sahte beyaz huni/koni mesh yok)
    if (tier.enableHeadlightCone) {
      const liveIntensity = getHeadlightIntensity(phase, true);
      if (spotLightRef.current) {
        spotLightRef.current.intensity = liveIntensity * 2.4;
      }
      if (pointLightRef.current) {
        pointLightRef.current.intensity = liveIntensity * 0.55;
      }
    }

    // Vagonu gerçek yay uzunluğu (arc-length) boyunca rijit mesafede hizala
    const wagonGroup = wagonGroupRef.current;
    const wagonBody = wagonBodyRef.current;
    if (showWagon && wagonGroup && wagonBody) {
      const anchorX =
        phase === 'crashed' && classification !== 'differentiable' ? Math.min(x, -0.35) : x;
      const lookup = scratchLookupRef.current;
      let anchorY = y;
      let anchorSlope = clampedSlope;

      if (anchorX !== x) {
        sampleTrackZeroAlloc(analysis, anchorX, hideRightArm, lookup);
        if (lookup.valid) {
          anchorY = clampRenderY(lookup.y);
          anchorSlope = clampSlope(lookup.dy);
        }
      }

      const pose = wagonPoseRef.current;
      computeWagonPoseZeroAlloc(
        analysis,
        anchorX,
        anchorY,
        anchorSlope,
        wagonArcDist,
        hideRightArm,
        lookup,
        pose
      );

      if (pose.valid) {
        wagonGroup.position.set(pose.x, pose.y + RAIL_HEIGHT, 0);
        wagonBody.rotation.set(0, 0, pose.pitch);
      }
    }
  });

  const lampX =
    (trainArchetype === 'steam_br86' ? 0.45 : trainArchetype === 'diesel_f4nv' ? 0.53 : 0.545) *
    TRAIN_DISPLAY_SCALE;
  const lampY =
    (trainArchetype === 'steam_br86' ? 0.308 : trainArchetype === 'diesel_f4nv' ? 0.217 : 0.145) *
    TRAIN_DISPLAY_SCALE;

  return (
    <group>
      {/* Ana Lokomotif (tek tip 1.35x ölçek, sıfır shear) */}
      <group ref={groupRef}>
        <group ref={bodyRef}>
          <group scale={TRAIN_DISPLAY_SCALE}>
            {trainArchetype === 'steam_br86' && (
              <SteamBr86
                tier={tier}
                wheelAngleRef={wheelAngleRef}
                throttleRef={throttleRef}
                headlightIntensity={headlightIntensity}
                meshSegments={tier.trainMeshSegments}
              />
            )}
            {trainArchetype === 'diesel_f4nv' && (
              <DieselF4nv
                tier={tier}
                wheelAngleRef={wheelAngleRef}
                throttleRef={throttleRef}
                headlightIntensity={headlightIntensity}
                meshSegments={tier.trainMeshSegments}
              />
            )}
            {trainArchetype === 'commuter_kiha40' && (
              <CommuterKiha40
                tier={tier}
                wheelAngleRef={wheelAngleRef}
                throttleRef={throttleRef}
                headlightIntensity={headlightIntensity}
                meshSegments={tier.trainMeshSegments}
              />
            )}
          </group>

          {/* Gerçekçi Ön Far Işığı (SpotLight + hafif PointLight; sahte koni yok) */}
          {tier.enableHeadlightCone && (
            <group position={[lampX, lampY, 0]}>
              <pointLight
                ref={pointLightRef}
                color={RAILWAY_COLORS.headlightWarm}
                intensity={headlightIntensity * 0.55}
                distance={1.6}
                decay={2}
              />
              <spotLight
                ref={spotLightRef}
                color={RAILWAY_COLORS.headlightWarm}
                intensity={headlightIntensity * 2.4}
                distance={5.5}
                angle={0.44}
                penumbra={0.7}
                decay={1.6}
              />
              <object3D ref={spotTargetRef} position={[3.2, -0.18, 0]} />
            </group>
          )}
        </group>
      </group>

      {/* İkinci Vagon (Kömür Vagonu / Banliyö Yolcu Vagonu, tek tip 1.35x ölçek) */}
      {showWagon && (
        <group ref={wagonGroupRef}>
          <group ref={wagonBodyRef}>
            <group scale={TRAIN_DISPLAY_SCALE}>
              {trainArchetype === 'steam_br86' && (
                <CoalTender
                  tier={tier}
                  wheelAngleRef={wheelAngleRef}
                  meshSegments={tier.trainMeshSegments}
                />
              )}
              {trainArchetype === 'commuter_kiha40' && (
                <CommuterCoach
                  tier={tier}
                  wheelAngleRef={wheelAngleRef}
                  meshSegments={tier.trainMeshSegments}
                />
              )}
            </group>
          </group>
        </group>
      )}
    </group>
  );
}
