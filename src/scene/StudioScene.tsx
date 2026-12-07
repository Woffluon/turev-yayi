import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ContactShadows, Environment } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { sceneTelemetry } from '../store/telemetry';
import { useAppStore } from '../store/useAppStore';
import { CameraRig } from './CameraRig';
import { MODEL_PATHS, SCENE_COLORS, type SceneEventCallbacks } from './contracts';
import { KinkVectors } from './KinkVectors';
import { Particles, type ParticleSystemHandle } from './Particles';
import { StationProps } from './StationProps';
import { TrackMesh } from './TrackMesh';
import { useSimulationLoop } from './useSimulationLoop';
import { VehicleRig } from './VehicleRig';
import { SilentErrorBoundary, WebGLFallback } from './WebGLFallback';

const PHASE_LABELS: Record<string, string> = {
  idle: 'Hazır',
  running: 'Sürüş',
  slowmo_kink: '0.25× Ağır Çekim',
  crashed: 'Kopma / Savrulma',
  finished: 'Tamamlandı',
};

function ProceduralStudioLights() {
  return (
    <>
      <hemisphereLight args={[SCENE_COLORS.air, '#e2e8f0', 1.1]} />
      <directionalLight position={[-6, 10, 8]} intensity={0.55} color="#e0f2fe" />
    </>
  );
}

function StudioGridGuides() {
  return (
    <group position={[0, 0, -0.08]}>
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[12.4, 0.012, 0.012]} />
        <meshBasicMaterial color="#94a3b8" transparent opacity={0.35} />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[0.012, 13.6, 0.012]} />
        <meshBasicMaterial color={SCENE_COLORS.accent} transparent opacity={0.28} />
      </mesh>
      <mesh position={[0, -6.8, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[32, 18]} />
        <shadowMaterial transparent opacity={0.14} />
      </mesh>
    </group>
  );
}

interface SceneContentProps {
  callbacks?: Partial<SceneEventCallbacks>;
  lowQuality: boolean;
  onDegradeQuality: () => void;
}

function StudioSceneContent({
  callbacks,
  lowQuality,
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
      <ambientLight intensity={0.45} />
      <directionalLight
        position={[7, 12, 9]}
        intensity={1.35}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={38}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0005}
      />

      <SilentErrorBoundary fallback={<ProceduralStudioLights />}>
        <Suspense fallback={<ProceduralStudioLights />}>
          <Environment files={MODEL_PATHS.hdri} environmentIntensity={0.72} />
        </Suspense>
      </SilentErrorBoundary>

      <StudioGridGuides />
      <TrackMesh />
      <StationProps />
      <VehicleRig />
      <KinkVectors />
      <Particles controllerRef={particleControllerRef} lowQuality={lowQuality} />

      <ContactShadows
        position={[0, -6.8, 0]}
        opacity={0.22}
        scale={24}
        blur={2.4}
        far={15}
        resolution={256}
        frames={1}
        color="#0f172a"
      />

      <CameraRig />
    </>
  );
}

function TelemetryHudOverlay() {
  const xRef = useRef<HTMLSpanElement>(null);
  const yRef = useRef<HTMLSpanElement>(null);
  const dyRef = useRef<HTMLSpanElement>(null);
  const phaseRef = useRef<HTMLSpanElement>(null);
  const hideTelemetry = useAppStore(
    (s) =>
      (s.activeTab === 'ayt' && !s.aytState.tested) ||
      (s.activeTab === 'tahmin' && s.prediction.enabled && !s.prediction.revealed)
  );

  useEffect(() => {
    let rafId = 0;

    const formatVal = (v: number): string => {
      if (!Number.isFinite(v)) return 'Tanımsız';
      return v.toFixed(2);
    };

    const tick = () => {
      if (xRef.current) {
        xRef.current.textContent = formatVal(sceneTelemetry.x);
      }
      if (yRef.current) {
        yRef.current.textContent =
          hideTelemetry && Math.abs(sceneTelemetry.x) <= 0.8
            ? 'Gizli'
            : formatVal(sceneTelemetry.y);
      }
      if (dyRef.current) {
        dyRef.current.textContent =
          hideTelemetry && Math.abs(sceneTelemetry.x) <= 0.8
            ? 'Gizli'
            : formatVal(sceneTelemetry.dy);
      }
      if (phaseRef.current) {
        phaseRef.current.textContent = PHASE_LABELS[sceneTelemetry.phase] ?? 'Hazır';
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [hideTelemetry]);

  return (
    <div
      aria-live="off"
      style={{
        position: 'absolute',
        left: '16px',
        bottom: '16px',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '12px',
        padding: '8px 14px',
        borderRadius: 'var(--radius-pill)',
        border: '1px solid var(--color-edge)',
        background: 'rgba(255, 255, 255, 0.9)',
        backdropFilter: 'blur(8px)',
        boxShadow: 'var(--shadow-chip)',
        fontSize: '13px',
        fontFamily: 'var(--font-mono)',
        color: 'var(--color-ink)',
        pointerEvents: 'none',
        zIndex: 10,
      }}
    >
      <span ref={phaseRef} style={{ fontFamily: 'var(--font-sans)', fontWeight: 600 }}>
        Hazır
      </span>
      <span style={{ color: 'var(--color-edge)' }}>|</span>
      <span className="tabular-nums">
        <strong style={{ fontWeight: 600 }}>x:</strong> <span ref={xRef}>-6.00</span>
      </span>
      <span style={{ color: 'var(--color-edge)' }}>|</span>
      <span className="tabular-nums">
        <strong style={{ fontWeight: 600 }}>f(x):</strong> <span ref={yRef}>0.00</span>
      </span>
      <span style={{ color: 'var(--color-edge)' }}>|</span>
      <span className="tabular-nums">
        <strong style={{ fontWeight: 600 }}>f′(x):</strong> <span ref={dyRef}>0.00</span>
      </span>
    </div>
  );
}

export interface StudioSceneProps {
  callbacks?: Partial<SceneEventCallbacks>;
}

export function StudioScene({ callbacks }: StudioSceneProps) {
  const [contextLost, setContextLost] = useState(false);
  const [lowQuality, setLowQuality] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const cleanupRef = useRef<(() => void) | null>(null);

  const handleDegradeQuality = useCallback(() => {
    setLowQuality(true);
  }, []);

  const handleRetry = useCallback(() => {
    setContextLost(false);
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
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          background: 'var(--surface-blue-atmosphere)',
        }}
      >
        <Canvas
          key={retryKey}
          shadows
          dpr={lowQuality ? 1 : [1, 2]}
          camera={{ position: [4.2, 4.6, 14.8], fov: 45, near: 0.1, far: 120 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            cleanupRef.current?.();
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
            lowQuality={lowQuality}
            onDegradeQuality={handleDegradeQuality}
          />
        </Canvas>
        <TelemetryHudOverlay />
      </div>
    </WebGLFallback>
  );
}
