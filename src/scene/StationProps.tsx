import { Suspense, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useAppStore } from '../store/useAppStore';
import {
  MODEL_PATHS,
  SCENE_COLORS,
  SCENE_DOMAIN,
  STATION_SCALE,
  clampRenderY,
  type TrackSample,
} from './contracts';
import { SilentErrorBoundary } from './WebGLFallback';

function getEndpointY(samples: readonly TrackSample[], pickFirst: boolean): number {
  if (samples.length === 0) return 0;
  const sample = pickFirst ? samples[0] : samples[samples.length - 1];
  return Number.isFinite(sample.y) ? clampRenderY(sample.y) : 0;
}

function ProceduralStation({ accentColor }: { accentColor: string }) {
  return (
    <group>
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.56, 0.12, 0.52]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.55} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0.105, 0.24]}>
        <boxGeometry args={[1.52, 0.02, 0.04]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={0.45}
        />
      </mesh>
      <mesh position={[0, 0.58, -0.06]} castShadow>
        <boxGeometry args={[1.4, 0.04, 0.42]} />
        <meshPhysicalMaterial
          color="#f8fafc"
          transparent
          opacity={0.78}
          roughness={0.18}
          metalness={0.1}
        />
      </mesh>
      <mesh position={[-0.5, 0.32, -0.18]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.52, 8]} />
        <meshStandardMaterial
          color={SCENE_COLORS.bridgeSteel}
          metalness={0.7}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[0.5, 0.32, -0.18]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.52, 8]} />
        <meshStandardMaterial
          color={SCENE_COLORS.bridgeSteel}
          metalness={0.7}
          roughness={0.3}
        />
      </mesh>
    </group>
  );
}

function GLBStationModel() {
  const { scene } = useGLTF(MODEL_PATHS.station, false);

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
      scale={STATION_SCALE}
      rotation={[0, Math.PI / 2, 0]}
    />
  );
}

function StationSupportPillar({ topY }: { topY: number }) {
  const floorY = -6.8;
  const height = Math.max(0.2, topY - floorY);
  return (
    <mesh position={[0, floorY + height * 0.5, -0.45]} receiveShadow>
      <boxGeometry args={[0.24, height, 0.24]} />
      <meshStandardMaterial color={SCENE_COLORS.railSupport} roughness={0.7} metalness={0.1} />
    </mesh>
  );
}

export function StationProps() {
  const analysis = useAppStore((s) => s.analysis);
  const activeTab = useAppStore((s) => s.activeTab);
  const aytTested = useAppStore((s) => s.aytState.tested);
  const simulationPhase = useAppStore((s) => s.simulationPhase);

  const hideRightArm = activeTab === 'ayt' && !aytTested;
  const departureY = getEndpointY(analysis.leftSamples, true);
  const arrivalY = hideRightArm ? 0 : getEndpointY(analysis.rightSamples, false);
  const arrivalAccent =
    simulationPhase === 'finished' ? SCENE_COLORS.success : SCENE_COLORS.accent;

  return (
    <group>
      {/* Kalkış İstasyonu (x = -6) */}
      <group position={[SCENE_DOMAIN.xMin, 0, 0]}>
        <group position={[0, departureY - 0.06, -0.45]}>
          <SilentErrorBoundary fallback={<ProceduralStation accentColor={SCENE_COLORS.accent} />}>
            <Suspense fallback={<ProceduralStation accentColor={SCENE_COLORS.accent} />}>
              <GLBStationModel />
            </Suspense>
          </SilentErrorBoundary>
        </group>
        <StationSupportPillar topY={departureY - 0.06} />
      </group>

      {/* Varış İstasyonu (x = +6) */}
      <group position={[SCENE_DOMAIN.xMax, 0, 0]} visible={!hideRightArm}>
        <group position={[0, arrivalY - 0.06, -0.45]}>
          <SilentErrorBoundary fallback={<ProceduralStation accentColor={arrivalAccent} />}>
            <Suspense fallback={<ProceduralStation accentColor={arrivalAccent} />}>
              <GLBStationModel />
            </Suspense>
          </SilentErrorBoundary>
        </group>
        <StationSupportPillar topY={arrivalY - 0.06} />
      </group>
    </group>
  );
}

useGLTF.preload(MODEL_PATHS.station, false);
