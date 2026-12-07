import { useEffect, useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { sceneTelemetry } from '../store/telemetry';
import { useAppStore } from '../store/useAppStore';
import type { LimitOutcome } from '../types/contracts';
import { SCENE_COLORS, clampRenderY } from './contracts';

function outcomeAngleRad(outcome: LimitOutcome): number {
  if (outcome.kind === 'finite') {
    return Math.atan2(outcome.value, 1);
  }
  if (outcome.kind === 'infinite') {
    return Math.atan2(outcome.sign, 0);
  }
  return 0;
}

interface TangentArrowProps {
  angleRad: number;
  color: string;
  length?: number;
}

function TangentArrow({ angleRad, color, length = 1.45 }: TangentArrowProps) {
  const shaftLength = Math.max(0.2, length - 0.22);
  const zRot = angleRad - Math.PI / 2;

  return (
    <group rotation={[0, 0, zRot]}>
      <mesh position={[0, shaftLength * 0.5, 0]}>
        <cylinderGeometry args={[0.028, 0.028, shaftLength, 12]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.85}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[0, shaftLength + 0.11, 0]}>
        <coneGeometry args={[0.078, 0.22, 14]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.0}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}

export function KinkVectors() {
  const analysis = useAppStore((s) => s.analysis);
  const activeTab = useAppStore((s) => s.activeTab);
  const aytTested = useAppStore((s) => s.aytState.tested);
  const predictionEnabled = useAppStore((s) => s.prediction.enabled);
  const predictionRevealed = useAppStore((s) => s.prediction.revealed);
  const simulationPhase = useAppStore((s) => s.simulationPhase);

  const hideRightArm = activeTab === 'ayt' && !aytTested;
  const hideCurtain = activeTab === 'tahmin' && predictionEnabled && !predictionRevealed;
  const hidden = hideRightArm || hideCurtain;

  const isKink =
    analysis.classification === 'continuous_kink' ||
    analysis.classification === 'continuous_vertical_tangent';
  const isDiff = analysis.classification === 'differentiable';

  const jointY = useMemo(() => {
    if (analysis.pointZeroValue !== null) return clampRenderY(analysis.pointZeroValue);
    if (analysis.limitLeft.kind === 'finite') return clampRenderY(analysis.limitLeft.value);
    return 0;
  }, [analysis.limitLeft, analysis.pointZeroValue]);

  const leftAngle = useMemo(() => outcomeAngleRad(analysis.derivLeft), [analysis.derivLeft]);
  const rightAngle = useMemo(() => outcomeAngleRad(analysis.derivRight), [analysis.derivRight]);

  const arcGeometry = useMemo(() => {
    if (!isKink) return null;
    const minA = Math.min(leftAngle, rightAngle);
    const span = Math.max(0.08, Math.abs(rightAngle - leftAngle));
    return new THREE.RingGeometry(0.56, 0.64, 28, 1, minA, span);
  }, [isKink, leftAngle, rightAngle]);

  useEffect(() => {
    return () => {
      arcGeometry?.dispose();
    };
  }, [arcGeometry]);

  const kinkGroupRef = useRef<THREE.Group>(null);
  const smoothLineRef = useRef<THREE.Mesh>(null);
  const openFactorRef = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const phase = sceneTelemetry.phase;

    if (kinkGroupRef.current) {
      let targetOpen = 0;
      if (!hidden && isKink) {
        if (phase === 'slowmo_kink') {
          targetOpen = Math.max(0.25, Math.min(1, sceneTelemetry.slowMoProgress * 1.4));
        } else if (phase === 'crashed') {
          targetOpen = 1;
        }
      }
      openFactorRef.current += (targetOpen - openFactorRef.current) * Math.min(1, dt * 10);
      const s = openFactorRef.current;
      kinkGroupRef.current.visible = s > 0.02;
      kinkGroupRef.current.scale.setScalar(Math.max(0.01, s));
    }

    if (smoothLineRef.current) {
      const active = !hidden && isDiff && (phase === 'running' || phase === 'finished');
      const nearJoint = Math.abs(sceneTelemetry.x) < 1.1;
      const targetScale = active ? (nearJoint ? 1.15 : 0.92) : 0.72;
      const current = smoothLineRef.current.scale.x;
      const next = current + (targetScale - current) * Math.min(1, dt * 8);
      smoothLineRef.current.scale.set(next, 1, 1);
    }
  });

  if (hidden) return null;

  const angleLabel =
    analysis.classification === 'continuous_vertical_tangent'
      ? 'Dikey Teğet · 90°'
      : analysis.kinkAngleDeg !== null
        ? `θ = ${analysis.kinkAngleDeg.toFixed(1)}°`
        : 'Kırılma';

  const showKinkBadge =
    isKink && (simulationPhase === 'slowmo_kink' || simulationPhase === 'crashed');

  return (
    <group position={[0, jointY, 0]}>
      {isKink && (
        <group ref={kinkGroupRef} position={[0, 0, 0.04]} visible={false}>
          <TangentArrow angleRad={leftAngle} color={SCENE_COLORS.accent} />
          <TangentArrow angleRad={rightAngle} color={SCENE_COLORS.warning} />

          {arcGeometry && (
            <mesh geometry={arcGeometry}>
              <meshBasicMaterial
                color={SCENE_COLORS.warning}
                transparent
                opacity={0.48}
                side={THREE.DoubleSide}
              />
            </mesh>
          )}

          {showKinkBadge && (
            <Html position={[0.95, 0.85, 0.1]} center distanceFactor={10}>
              <div
                style={{
                  padding: '4px 10px',
                  borderRadius: '9999px',
                  background: 'rgba(255, 255, 255, 0.94)',
                  border: '1px solid rgba(0, 0, 0, 0.14)',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#000000',
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {angleLabel}
              </div>
            </Html>
          )}
        </group>
      )}

      {isDiff && (
        <mesh ref={smoothLineRef} position={[0, 0, 0.04]} rotation={[0, 0, leftAngle]}>
          <boxGeometry args={[2.1, 0.036, 0.036]} />
          <meshStandardMaterial
            color={SCENE_COLORS.success}
            emissive={SCENE_COLORS.accent}
            emissiveIntensity={1.1}
            roughness={0.2}
          />
        </mesh>
      )}
    </group>
  );
}
