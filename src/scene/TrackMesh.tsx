import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../store/useAppStore';
import {
  PREDICTION_CURTAIN_RANGE,
  SCENE_COLORS,
  TRACK_TUBE_RADIUS,
  clampRenderY,
  type TrackSample,
} from './contracts';

const SEGMENT_JUMP_CUTOFF = 11;

function buildTubeGeometries(
  samples: readonly TrackSample[],
  bridgeEndpoint?: { x: number; y: number; prepend: boolean }
): THREE.TubeGeometry[] {
  const segments: THREE.Vector3[][] = [];
  let current: THREE.Vector3[] = [];
  let prevY: number | null = null;

  if (bridgeEndpoint && bridgeEndpoint.prepend) {
    const wy = clampRenderY(bridgeEndpoint.y);
    current.push(new THREE.Vector3(bridgeEndpoint.x, wy, 0));
    prevY = wy;
  }

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (!Number.isFinite(s.y)) {
      if (current.length >= 2) {
        segments.push(current);
      }
      current = [];
      prevY = null;
      continue;
    }

    const wy = clampRenderY(s.y);
    if (prevY !== null && Math.abs(wy - prevY) > SEGMENT_JUMP_CUTOFF) {
      if (current.length >= 2) {
        segments.push(current);
      }
      current = [];
    }

    current.push(new THREE.Vector3(s.x, wy, 0));
    prevY = wy;
  }

  if (bridgeEndpoint && !bridgeEndpoint.prepend && current.length > 0 && prevY !== null) {
    const wy = clampRenderY(bridgeEndpoint.y);
    if (Math.abs(wy - prevY) <= SEGMENT_JUMP_CUTOFF) {
      current.push(new THREE.Vector3(bridgeEndpoint.x, wy, 0));
    }
  }

  if (current.length >= 2) {
    segments.push(current);
  }

  return segments.map((pts) => {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.2);
    const tubularSegments = Math.max(16, Math.min(180, pts.length * 2));
    return new THREE.TubeGeometry(curve, tubularSegments, TRACK_TUBE_RADIUS, 10, false);
  });
}

function getFiniteLimitY(
  outcome:
    | { kind: 'finite'; value: number }
    | { kind: 'infinite'; sign: 1 | -1 }
    | { kind: 'undefined' }
): number | null {
  if (outcome.kind === 'finite') return clampRenderY(outcome.value);
  return null;
}

export function TrackMesh() {
  const analysis = useAppStore((s) => s.analysis);
  const activeTab = useAppStore((s) => s.activeTab);
  const aytTested = useAppStore((s) => s.aytState.tested);
  const predictionEnabled = useAppStore((s) => s.prediction.enabled);
  const predictionRevealed = useAppStore((s) => s.prediction.revealed);

  const hideRightArm = activeTab === 'ayt' && !aytTested;
  const curtainActive = activeTab === 'tahmin' && predictionEnabled;
  const hideJointMarkers = hideRightArm || (curtainActive && !predictionRevealed);

  const leftLimitY = getFiniteLimitY(analysis.limitLeft);
  const rightLimitY = getFiniteLimitY(analysis.limitRight);
  const pointZeroY =
    analysis.pointZeroValue !== null ? clampRenderY(analysis.pointZeroValue) : null;

  const isHoleKind =
    analysis.classification === 'undefined_at_zero' ||
    analysis.classification === 'point_mismatch';

  const leftGeometries = useMemo(
    () =>
      buildTubeGeometries(
        analysis.leftSamples,
        leftLimitY !== null
          ? { x: isHoleKind ? -0.14 : 0, y: leftLimitY, prepend: false }
          : undefined
      ),
    [analysis.leftSamples, isHoleKind, leftLimitY]
  );

  const rightGeometries = useMemo(
    () =>
      hideRightArm
        ? []
        : buildTubeGeometries(
            analysis.rightSamples,
            rightLimitY !== null
              ? { x: isHoleKind ? 0.14 : 0, y: rightLimitY, prepend: true }
              : undefined
          ),
    [analysis.rightSamples, hideRightArm, isHoleKind, rightLimitY]
  );

  useEffect(() => {
    return () => {
      for (const geom of leftGeometries) {
        geom.dispose();
      }
    };
  }, [leftGeometries]);

  useEffect(() => {
    return () => {
      for (const geom of rightGeometries) {
        geom.dispose();
      }
    };
  }, [rightGeometries]);

  const jointBridgeY = useMemo(() => {
    if (pointZeroY !== null) return pointZeroY;
    if (leftLimitY !== null) return leftLimitY;
    if (rightLimitY !== null) return rightLimitY;
    return 0;
  }, [leftLimitY, pointZeroY, rightLimitY]);

  const curtainMeshRef = useRef<THREE.Mesh>(null);
  const curtainMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const curtainOpacityRef = useRef(curtainActive && !predictionRevealed ? 0.92 : 0);

  useFrame((_, rawDelta) => {
    const mesh = curtainMeshRef.current;
    const mat = curtainMatRef.current;
    if (!mesh || !mat) return;

    const targetOpacity = curtainActive && !predictionRevealed ? 0.92 : 0;
    const dt = Math.min(rawDelta, 0.05);
    const speed = 1 / PREDICTION_CURTAIN_RANGE.fadeDurationSec;
    const diff = targetOpacity - curtainOpacityRef.current;
    if (Math.abs(diff) > 0.005) {
      curtainOpacityRef.current = Math.max(
        0,
        Math.min(0.92, curtainOpacityRef.current + Math.sign(diff) * speed * dt)
      );
    } else {
      curtainOpacityRef.current = targetOpacity;
    }

    mat.opacity = curtainOpacityRef.current;
    mesh.visible = curtainOpacityRef.current > 0.01;
  });

  const kind = analysis.classification;
  const isHoleOrMismatch = kind === 'undefined_at_zero' || kind === 'point_mismatch';
  const isAsymptote = kind === 'asymptote_discontinuity';
  const isJump = kind === 'jump_discontinuity';
  const isDiff = kind === 'differentiable';
  const curtainWidth = PREDICTION_CURTAIN_RANGE.maxX - PREDICTION_CURTAIN_RANGE.minX;

  return (
    <group>
      {/* Sol ray kolu (x < 0) */}
      {leftGeometries.map((geometry, idx) => (
        <mesh key={`left-${idx}`} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial
            color={SCENE_COLORS.rail}
            metalness={0.62}
            roughness={0.28}
          />
        </mesh>
      ))}

      {/* Sağ ray kolu (x > 0) — AYT Hesapla'da test edilmeden gizli */}
      {rightGeometries.map((geometry, idx) => (
        <mesh key={`right-${idx}`} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial
            color={SCENE_COLORS.rail}
            metalness={0.62}
            roughness={0.28}
          />
        </mesh>
      ))}

      {/* x = 0 Cam/Çelik Kritik Eklem Köprüsü Çerçevesi */}
      <group position={[0, jointBridgeY, 0]}>
        <mesh position={[-0.36, -0.35, -0.32]} castShadow>
          <boxGeometry args={[0.045, 1.35, 0.045]} />
          <meshStandardMaterial
            color={SCENE_COLORS.bridgeSteel}
            metalness={0.75}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0.36, -0.35, -0.32]} castShadow>
          <boxGeometry args={[0.045, 1.35, 0.045]} />
          <meshStandardMaterial
            color={SCENE_COLORS.bridgeSteel}
            metalness={0.75}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, -0.14, 0]}>
          <boxGeometry args={[0.76, 0.03, 0.44]} />
          <meshPhysicalMaterial
            color={SCENE_COLORS.curtain}
            transparent
            opacity={0.42}
            roughness={0.12}
            metalness={0.05}
          />
        </mesh>
      </group>

      {/* Kritik eklem işaretçileri (gizlilik modunda gizli) */}
      {!hideJointMarkers && (
        <group>
          {isHoleOrMismatch && (
            <group>
              <mesh position={[0, leftLimitY ?? rightLimitY ?? 0, 0]}>
                <torusGeometry args={[0.16, 0.034, 14, 32]} />
                <meshStandardMaterial
                  color={SCENE_COLORS.danger}
                  emissive={SCENE_COLORS.danger}
                  emissiveIntensity={1.4}
                  roughness={0.2}
                />
              </mesh>
              {kind === 'point_mismatch' && pointZeroY !== null && (
                <group>
                  <mesh position={[0, pointZeroY, 0]}>
                    <sphereGeometry args={[0.11, 20, 20]} />
                    <meshStandardMaterial
                      color={SCENE_COLORS.warning}
                      emissive={SCENE_COLORS.warning}
                      emissiveIntensity={0.8}
                      roughness={0.25}
                    />
                  </mesh>
                  <mesh
                    position={[
                      0,
                      (pointZeroY + (leftLimitY ?? rightLimitY ?? 0)) * 0.5,
                      0,
                    ]}
                  >
                    <cylinderGeometry
                      args={[
                        0.015,
                        0.015,
                        Math.max(
                          0.05,
                          Math.abs(pointZeroY - (leftLimitY ?? rightLimitY ?? 0))
                        ),
                        8,
                      ]}
                    />
                    <meshBasicMaterial
                      color={SCENE_COLORS.danger}
                      transparent
                      opacity={0.65}
                    />
                  </mesh>
                </group>
              )}
            </group>
          )}

          {isAsymptote && (
            <group position={[0, 0, 0]}>
              <mesh>
                <boxGeometry args={[0.04, 15.2, 1.35]} />
                <meshPhysicalMaterial
                  color={SCENE_COLORS.danger}
                  transparent
                  opacity={0.22}
                  roughness={0.18}
                  metalness={0.1}
                />
              </mesh>
              <mesh position={[0, 0, 0.68]}>
                <boxGeometry args={[0.045, 15.2, 0.02]} />
                <meshStandardMaterial
                  color={SCENE_COLORS.danger}
                  emissive={SCENE_COLORS.danger}
                  emissiveIntensity={0.9}
                />
              </mesh>
            </group>
          )}

          {isJump && (
            <group>
              {leftLimitY !== null && (
                <mesh position={[-0.03, leftLimitY, 0]}>
                  <sphereGeometry args={[0.1, 16, 16]} />
                  <meshStandardMaterial
                    color={SCENE_COLORS.danger}
                    emissive={SCENE_COLORS.danger}
                    emissiveIntensity={0.7}
                  />
                </mesh>
              )}
              {rightLimitY !== null && (
                <mesh position={[0.03, rightLimitY, 0]}>
                  <torusGeometry args={[0.12, 0.028, 12, 24]} />
                  <meshStandardMaterial
                    color={SCENE_COLORS.accent}
                    emissive={SCENE_COLORS.accent}
                    emissiveIntensity={0.8}
                  />
                </mesh>
              )}
            </group>
          )}

          {isDiff && (
            <mesh position={[0, jointBridgeY, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.13, 0.022, 12, 28]} />
              <meshStandardMaterial
                color={SCENE_COLORS.success}
                emissive={SCENE_COLORS.accent}
                emissiveIntensity={0.9}
                roughness={0.2}
              />
            </mesh>
          )}
        </group>
      )}

      {/* Sınıf Tahmin Modu: x in [-0.8, 0.8] buzlu cam perde */}
      <mesh
        ref={curtainMeshRef}
        position={[0, jointBridgeY, 0]}
        visible={curtainActive && !predictionRevealed}
      >
        <boxGeometry args={[curtainWidth, 4.4, 0.95]} />
        <meshPhysicalMaterial
          ref={curtainMatRef}
          color={SCENE_COLORS.curtain}
          transparent
          opacity={curtainActive && !predictionRevealed ? 0.92 : 0}
          roughness={0.45}
          metalness={0.05}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
