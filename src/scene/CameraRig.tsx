import { useEffect, useRef, type ComponentRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sceneTelemetry } from '../store/telemetry';
import { useAppStore } from '../store/useAppStore';
import { clampRenderY, type CameraPreset } from './contracts';

type OrbitControlsHandle = ComponentRef<typeof OrbitControls>;

const PRESET_VIEWS: Record<
  Exclude<CameraPreset, 'fpv'>,
  { pos: readonly [number, number, number]; target: readonly [number, number, number] }
> = {
  side: {
    pos: [0, 1.35, 17.6],
    target: [0, 1.15, 0],
  },
  iso: {
    pos: [4.2, 4.6, 14.8],
    target: [0, 0.95, 0],
  },
};

export function CameraRig() {
  const cameraPreset = useAppStore((s) => s.cameraPreset);
  const analysis = useAppStore((s) => s.analysis);
  const simulationPhase = useAppStore((s) => s.simulationPhase);

  const controlsRef = useRef<OrbitControlsHandle>(null);
  const { camera } = useThree();

  const animatingPresetRef = useRef(true);
  const userInteractingRef = useRef(false);
  const userMovedRef = useRef(false);
  const prevPresetRef = useRef<CameraPreset>(cameraPreset);
  const prevPhaseRef = useRef(simulationPhase);

  const desiredPosRef = useRef(new THREE.Vector3(4.2, 4.6, 14.8));
  const desiredTargetRef = useRef(new THREE.Vector3(0, 0.95, 0));

  useEffect(() => {
    if (prevPresetRef.current !== cameraPreset) {
      prevPresetRef.current = cameraPreset;
      animatingPresetRef.current = true;
      userMovedRef.current = false;
    }
  }, [cameraPreset]);

  useEffect(() => {
    if (
      (prevPhaseRef.current === 'slowmo_kink' && simulationPhase === 'idle') ||
      (prevPhaseRef.current !== 'running' && simulationPhase === 'running')
    ) {
      animatingPresetRef.current = true;
      userMovedRef.current = false;
    }
    prevPhaseRef.current = simulationPhase;
  }, [simulationPhase]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const lerpAlpha = 1 - Math.exp(-5.5 * dt);
    const phase = sceneTelemetry.phase;

    if (cameraPreset === 'fpv') {
      const vx = sceneTelemetry.x;
      const vy = clampRenderY(sceneTelemetry.y);
      const slope = Number.isFinite(sceneTelemetry.dy)
        ? Math.max(-2.5, Math.min(2.5, sceneTelemetry.dy))
        : 0;
      const speedFactor = Math.min(1.25, Math.max(0, sceneTelemetry.speed / 2.6));
      const t = state.clock.elapsedTime;
      const vibY = phase === 'running' ? Math.sin(t * 28) * 0.008 * speedFactor : 0;
      const vibZ = phase === 'running' ? Math.cos(t * 19) * 0.004 * speedFactor : 0;
      const lookAhead = 3.0 + speedFactor * 0.6;

      desiredPosRef.current.set(vx - 1.55, vy + 0.78 + vibY, 0.85 + vibZ);
      desiredTargetRef.current.set(
        vx + lookAhead,
        vy + slope * 1.4 + 0.3 + vibY * 0.45,
        0
      );

      camera.position.lerp(desiredPosRef.current, lerpAlpha * 1.35);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(desiredTargetRef.current, lerpAlpha * 1.35);
        controlsRef.current.update();
      } else {
        camera.lookAt(desiredTargetRef.current);
      }
      return;
    }

    if (phase === 'slowmo_kink') {
      const jointY = clampRenderY(
        analysis.pointZeroValue ??
          (analysis.limitLeft.kind === 'finite' ? analysis.limitLeft.value : 0)
      );
      if (cameraPreset === 'side') {
        desiredPosRef.current.set(0, jointY + 0.4, 6.4);
      } else {
        desiredPosRef.current.set(2.0, jointY + 1.5, 6.0);
      }
      desiredTargetRef.current.set(0, jointY + 0.2, 0);

      camera.position.lerp(desiredPosRef.current, lerpAlpha * 0.9);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(desiredTargetRef.current, lerpAlpha * 0.9);
        controlsRef.current.update();
      }
      return;
    }

    if (animatingPresetRef.current && !userInteractingRef.current) {
      const view = PRESET_VIEWS[cameraPreset];
      desiredPosRef.current.set(view.pos[0], view.pos[1], view.pos[2]);
      desiredTargetRef.current.set(view.target[0], view.target[1], view.target[2]);

      camera.position.lerp(desiredPosRef.current, lerpAlpha);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(desiredTargetRef.current, lerpAlpha);
        controlsRef.current.update();
      }

      if (
        camera.position.distanceTo(desiredPosRef.current) < 0.04 &&
        (!controlsRef.current ||
          controlsRef.current.target.distanceTo(desiredTargetRef.current) < 0.04)
      ) {
        animatingPresetRef.current = false;
      }
      return;
    }

    // Yüksek hızda dinamik takip: kullanıcı OrbitControls ile döndürürken müdahale etmez
    if (
      phase === 'running' &&
      !userInteractingRef.current &&
      !userMovedRef.current &&
      controlsRef.current
    ) {
      const view = PRESET_VIEWS[cameraPreset];
      const followX = sceneTelemetry.x * 0.16;
      const followY = clampRenderY(sceneTelemetry.y) * 0.1;
      const speedFactor = Math.min(1, sceneTelemetry.speed / 2.6);
      const subtleVib =
        cameraPreset === 'iso'
          ? Math.sin(state.clock.elapsedTime * 22) * 0.004 * speedFactor
          : 0;

      desiredTargetRef.current.set(
        view.target[0] + followX,
        view.target[1] + followY + subtleVib,
        view.target[2]
      );
      controlsRef.current.target.lerp(desiredTargetRef.current, lerpAlpha * 0.55);
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={cameraPreset !== 'fpv'}
      enableDamping
      dampingFactor={0.08}
      minDistance={3.2}
      maxDistance={28}
      maxPolarAngle={Math.PI * 0.62}
      minPolarAngle={0.15}
      onStart={() => {
        animatingPresetRef.current = false;
        userInteractingRef.current = true;
        userMovedRef.current = true;
      }}
      onEnd={() => {
        userInteractingRef.current = false;
      }}
    />
  );
}
