import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ContactShadows, Environment } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../store/useAppStore';
import { StageOverlayHud } from '../ui/StageOverlayHud';
import { CameraRig } from './CameraRig';
import {
  MODEL_PATHS,
  type QualityProfile,
  type SceneEventCallbacks,
} from './contracts';
import { EnvironmentDiorama } from './EnvironmentDiorama';
import { KinkVectors } from './KinkVectors';
import { Particles, type ParticleSystemHandle } from './Particles';
import { probeWebGLHardwareTier, resolveQualityProfile } from './quality';
import { StationProps } from './StationProps';
import { TrackMesh } from './TrackMesh';
import { useSimulationLoop } from './useSimulationLoop';
import { VehicleRig } from './VehicleRig';
import { SilentErrorBoundary, WebGLFallback } from './WebGLFallback';

function SceneFillLights() {
  return (
    <>
      {/* Serin gündüz gökyüzü + yeşil vadi yarımküre dolgu ışığı */}
      <hemisphereLight args={['#8ec5fc', '#5c6b57', 0.85]} />
      {/* Arkadan hafif rim / kenar ayırıcı ışık */}
      <directionalLight position={[-12, 10, -12]} intensity={0.55} color="#dbeafe" />
    </>
  );
}

interface SceneContentProps {
  callbacks?: Partial<SceneEventCallbacks>;
  profile: QualityProfile;
  onDegradeQuality: () => void;
}

function StudioSceneContent({
  callbacks,
  profile,
  onDegradeQuality,
}: SceneContentProps) {
  const particleControllerRef = useRef<ParticleSystemHandle | null>(null);

  useSimulationLoop({
    callbacks,
    particleControllerRef,
    onDegradeQuality,
  });

  return (
    <>
      <ambientLight intensity={0.28} color="#eef6ff" />
      <SceneFillLights />

      {/* Zengin sıcak güneş ana ışığı */}
      <directionalLight
        position={[14, 20, 15]}
        color="#fff3db"
        intensity={1.8}
        castShadow={profile.shadows}
        shadow-mapSize-width={profile.shadowMapSize}
        shadow-mapSize-height={profile.shadowMapSize}
        shadow-camera-near={1}
        shadow-camera-far={48}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />

      {profile.useHdri && (
        <SilentErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <Environment files={MODEL_PATHS.hdri} environmentIntensity={0.55} />
          </Suspense>
        </SilentErrorBoundary>
      )}

      <EnvironmentDiorama sceneryDetail={profile.sceneryDetail} />
      <TrackMesh />
      <StationProps />
      <VehicleRig />
      <KinkVectors />
      <Particles
        controllerRef={particleControllerRef}
        lowQuality={profile.tier === 'faz1'}
        maxParticles={profile.maxParticles}
      />

      {profile.contactShadows && (
        <ContactShadows
          position={[0, -6.82, 0]}
          opacity={0.28}
          scale={26}
          blur={2.2}
          far={15}
          resolution={256}
          frames={1}
          color="#1e293b"
        />
      )}

      <CameraRig />
    </>
  );
}

export interface StudioSceneProps {
  callbacks?: Partial<SceneEventCallbacks>;
}

export function StudioScene({ callbacks }: StudioSceneProps) {
  const effectiveTier = useAppStore((s) => s.effectiveTier);
  const qualityMode = useAppStore((s) => s.qualityMode);
  const setDetectedTier = useAppStore((s) => s.setDetectedTier);
  const degradeEffectiveTier = useAppStore((s) => s.degradeEffectiveTier);

  const profile = resolveQualityProfile(effectiveTier);

  const [contextLost, setContextLost] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const cleanupRef = useRef<(() => void) | null>(null);
  const hardwareProbedRef = useRef(false);

  const handleRetry = useCallback(() => {
    setContextLost(false);
    hardwareProbedRef.current = false;
    setRetryKey((k) => k + 1);
  }, []);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  return (
    <WebGLFallback contextLost={contextLost} onRetry={handleRetry}>
      <div
        data-quality-tier={effectiveTier}
        data-quality-mode={qualityMode}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          background: '#b7dbf7',
        }}
      >
        <Canvas
          key={retryKey}
          shadows={profile.shadows}
          dpr={[1, profile.maxDpr]}
          camera={{ position: [4.2, 4.6, 14.8], fov: 45, near: 0.1, far: 140 }}
          gl={{
            antialias: profile.antialias,
            alpha: false,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.02,
          }}
          onCreated={({ gl }) => {
            cleanupRef.current?.();
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.02;

            if (!hardwareProbedRef.current) {
              hardwareProbedRef.current = true;
              const detected = probeWebGLHardwareTier(gl.getContext());
              setDetectedTier(detected);
            }

            const canvas = gl.domElement;
            const onLost = (event: Event) => {
              event.preventDefault();
              setContextLost(true);
            };
            const onRestored = () => {
              setContextLost(false);
            };
            canvas.addEventListener('webglcontextlost', onLost, false);
            canvas.addEventListener('webglcontextrestored', onRestored, false);
            cleanupRef.current = () => {
              canvas.removeEventListener('webglcontextlost', onLost, false);
              canvas.removeEventListener('webglcontextrestored', onRestored, false);
            };
          }}
        >
          <StudioSceneContent
            callbacks={callbacks}
            profile={profile}
            onDegradeQuality={degradeEffectiveTier}
          />
        </Canvas>
        <StageOverlayHud />
      </div>
    </WebGLFallback>
  );
}
