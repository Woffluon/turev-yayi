import { Suspense, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { sceneTelemetry } from '../store/telemetry';
import { useAppStore } from '../store/useAppStore';
import {
  MODEL_PATHS,
  SCENE_COLORS,
  TRACK_TUBE_RADIUS,
  VEHICLE_SCALE,
  clampRenderY,
} from './contracts';
import { SilentErrorBoundary } from './WebGLFallback';

function ProceduralMaglev() {
  return (
    <group>
      <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.18, 0.2]} />
        <meshStandardMaterial color="#f8fafc" metalness={0.35} roughness={0.22} />
      </mesh>
      <mesh position={[0.48, 0.095, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
        <coneGeometry args={[0.1, 0.22, 16]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.45} roughness={0.2} />
      </mesh>
      <mesh position={[0.28, 0.16, 0]}>
        <boxGeometry args={[0.26, 0.08, 0.185]} />
        <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.12} />
      </mesh>
      <mesh position={[0, 0.035, 0]}>
        <boxGeometry args={[0.96, 0.035, 0.206]} />
        <meshStandardMaterial
          color={SCENE_COLORS.accent}
          emissive={SCENE_COLORS.accent}
          emissiveIntensity={0.6}
          roughness={0.25}
        />
      </mesh>
    </group>
  );
}

function GLBVehicleModel() {
  const { scene } = useGLTF(MODEL_PATHS.vehicle, false);

  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return copy;
  }, [scene]);

  return (
    <primitive
      object={cloned}
      scale={VEHICLE_SCALE}
      rotation={[0, Math.PI / 2, 0]}
    />
  );
}

export function VehicleRig() {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const classification = useAppStore((s) => s.analysis.classification);

  useFrame((state) => {
    const group = groupRef.current;
    const body = bodyRef.current;
    if (!group || !body) return;

    const phase = sceneTelemetry.phase;
    const x = sceneTelemetry.x;
    const y = phase === 'crashed' ? sceneTelemetry.y : clampRenderY(sceneTelemetry.y);

    group.position.set(x, y + TRACK_TUBE_RADIUS, 0);

    const rawDy = Number.isFinite(sceneTelemetry.dy) ? sceneTelemetry.dy : 0;
    const clampedSlope = Math.max(-3.2, Math.min(3.2, rawDy));
    const targetPitch = Math.atan2(clampedSlope, 1);

    if (phase === 'slowmo_kink') {
      const jitter =
        Math.sin(state.clock.elapsedTime * 42) * 0.018 * sceneTelemetry.slowMoProgress;
      body.rotation.set(jitter, 0, targetPitch);
      body.position.set(0, 0, 0);
    } else if (
      phase === 'crashed' &&
      (classification === 'continuous_kink' || classification === 'continuous_vertical_tangent')
    ) {
      body.rotation.set(0.35, 0.18, targetPitch * 0.7 - 0.35);
      body.position.set(0, 0, 0);
    } else {
      body.rotation.set(0, 0, targetPitch);
      body.position.set(0, 0, 0);
    }
  });

  return (
    <group ref={groupRef}>
      <group ref={bodyRef}>
        <SilentErrorBoundary fallback={<ProceduralMaglev />}>
          <Suspense fallback={<ProceduralMaglev />}>
            <GLBVehicleModel />
          </Suspense>
        </SilentErrorBoundary>
      </group>
    </group>
  );
}

useGLTF.preload(MODEL_PATHS.vehicle, false);
