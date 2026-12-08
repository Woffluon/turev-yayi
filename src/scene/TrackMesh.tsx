import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../store/useAppStore';
import {
  PREDICTION_CURTAIN_RANGE,
  RAILWAY_COLORS,
  RAIL_HALF_GAUGE,
  SCENE_COLORS,
  SLEEPER_WIDTH,
  TRACK_TUBE_RADIUS,
  clampRenderY,
  type QualityProfile,
  type TrackSample,
} from './contracts';
import { createBallastTextures, createWoodSleeperTextures } from './pbrTextures';
import { resolveQualityProfile } from './quality';

const GROUND_Y = -6.84;
const SEGMENT_JUMP_CUTOFF = 11;
const RAIL_TUBE_RADIUS = 0.022;
const RAIL_CENTER_Y_OFFSET = TRACK_TUBE_RADIUS - RAIL_TUBE_RADIUS;
const BALLAST_Y_OFFSET = -0.026;
const CHORD_Y_OFFSET = -0.18;
const MAX_SLEEPERS = 260;
const MAX_TRUSS_POSTS = 140;

interface PlacementSample {
  x: number;
  y: number;
  angleZ: number;
}

interface BuiltTrackArm {
  railGeometries: THREE.TubeGeometry[];
  deckGeometries: THREE.TubeGeometry[];
  chordGeometries: THREE.TubeGeometry[];
  sleepers: PlacementSample[];
  trussPosts: PlacementSample[];
}

function buildOffsetCurve(pts: THREE.Vector3[], offsetY: number, offsetZ: number): THREE.CatmullRomCurve3 {
  const shifted = pts.map((p) => new THREE.Vector3(p.x, p.y + offsetY, p.z + offsetZ));
  return new THREE.CatmullRomCurve3(shifted, false, 'centripetal', 0.2);
}

function buildTrackArm(
  samples: readonly TrackSample[],
  profile: QualityProfile,
  bridgeEndpoint?: { x: number; y: number; prepend: boolean }
): BuiltTrackArm {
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

  const railGeometries: THREE.TubeGeometry[] = [];
  const deckGeometries: THREE.TubeGeometry[] = [];
  const chordGeometries: THREE.TubeGeometry[] = [];
  const sleepers: PlacementSample[] = [];
  const trussPosts: PlacementSample[] = [];

  for (const pts of segments) {
    const tubularSegments = Math.max(
      16,
      Math.min(profile.trackTubeSegmentsMax, pts.length * 2)
    );
    const radialSegments = profile.trackRadialSegments;

    // Çift paralel parlatılmış çelik ray (z = -RAIL_HALF_GAUGE ve z = +RAIL_HALF_GAUGE)
    const leftRailCurve = buildOffsetCurve(pts, RAIL_CENTER_Y_OFFSET, -RAIL_HALF_GAUGE);
    const rightRailCurve = buildOffsetCurve(pts, RAIL_CENTER_Y_OFFSET, RAIL_HALF_GAUGE);
    railGeometries.push(
      new THREE.TubeGeometry(leftRailCurve, tubularSegments, RAIL_TUBE_RADIUS, radialSegments, false),
      new THREE.TubeGeometry(rightRailCurve, tubularSegments, RAIL_TUBE_RADIUS, radialSegments, false)
    );

    // Kırma taş balast yatağı ve viyadük alt çelik kirişi
    const centerCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.2);
    const deckCurve = buildOffsetCurve(pts, BALLAST_Y_OFFSET, 0);
    deckGeometries.push(
      new THREE.TubeGeometry(
        deckCurve,
        Math.max(14, Math.floor(tubularSegments * 0.75)),
        0.042,
        Math.max(6, radialSegments - 1),
        false
      )
    );

    if (profile.sceneryDetail !== 'minimal') {
      const chordCurve = buildOffsetCurve(pts, CHORD_Y_OFFSET, 0);
      chordGeometries.push(
        new THREE.TubeGeometry(
          chordCurve,
          Math.max(12, Math.floor(tubularSegments * 0.55)),
          0.02,
          6,
          false
        )
      );
    }

    if (profile.sleeperStep > 0) {
      const totalLen = Math.max(0.2, centerCurve.getLength());
      const spacing = 0.2 * profile.sleeperStep;
      const sleeperCount = Math.min(130, Math.max(2, Math.floor(totalLen / spacing)));
      for (let i = 0; i <= sleeperCount; i++) {
        const u = i / sleeperCount;
        const p = centerCurve.getPointAt(u);
        const t = centerCurve.getTangentAt(u);
        sleepers.push({
          x: p.x,
          y: p.y + 0.004,
          angleZ: Math.atan2(t.y, t.x),
        });
      }

      const trussCount = Math.min(48, Math.max(2, Math.floor(totalLen / 0.84)));
      for (let i = 0; i <= trussCount; i++) {
        const u = i / trussCount;
        const p = centerCurve.getPointAt(u);
        const t = centerCurve.getTangentAt(u);
        trussPosts.push({
          x: p.x,
          y: p.y + (BALLAST_Y_OFFSET + CHORD_Y_OFFSET) * 0.5,
          angleZ: Math.atan2(t.y, t.x),
        });
      }
    }
  }

  return {
    railGeometries,
    deckGeometries,
    chordGeometries,
    sleepers,
    trussPosts,
  };
}

function disposeTrackArm(arm: BuiltTrackArm): void {
  for (const geom of arm.railGeometries) geom.dispose();
  for (const geom of arm.deckGeometries) geom.dispose();
  for (const geom of arm.chordGeometries) geom.dispose();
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

/**
 * x = 0 kritik ekleminde zemine (GROUND_Y) kadar inen zarif kemerli taş/çelik merkez köprü ayağı.
 * Havada asılı çubuklar yerine tam zemine oturan mimari bir destek oluşturur.
 */
function CenterJointBridgePier({ topY, castShadow }: { topY: number; castShadow: boolean }) {
  const capY = topY - 0.16;
  const height = Math.max(0.28, capY - GROUND_Y);
  const midY = GROUND_Y + height * 0.5;
  const showArch = height > 1.3;

  return (
    <group position={[0, 0, -0.34]}>
      {/* Üst taş/çelik başlık tablası */}
      <mesh position={[0, capY, 0.12]} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[0.92, 0.12, 0.56]} />
        <meshStandardMaterial color="#b8b3a6" roughness={0.78} metalness={0.08} />
      </mesh>
      {/* İnce cam/çelik ölçüm eşiği */}
      <mesh position={[0, capY + 0.07, 0.34]}>
        <boxGeometry args={[0.88, 0.024, 0.42]} />
        <meshPhysicalMaterial
          color="#bae6fd"
          transparent
          opacity={0.45}
          roughness={0.14}
          metalness={0.12}
        />
      </mesh>

      {/* İki yan kemerli taş ayak sütunu — zemine (GROUND_Y) tam oturur */}
      <mesh position={[-0.31, midY, 0]} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[0.22, height, 0.34]} />
        <meshStandardMaterial color="#aba496" roughness={0.84} metalness={0.05} />
      </mesh>
      <mesh position={[0.31, midY, 0]} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[0.22, height, 0.34]} />
        <meshStandardMaterial color="#aba496" roughness={0.84} metalness={0.05} />
      </mesh>

      {/* Kemerli üst bağlantı ve çelik çapraz destek */}
      {showArch && (
        <>
          <mesh position={[0, capY - 0.24, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow={castShadow}>
            <torusGeometry args={[0.26, 0.065, 8, 18, Math.PI]} />
            <meshStandardMaterial color="#9e9788" roughness={0.82} metalness={0.06} />
          </mesh>
          <mesh position={[0, capY - 0.14, 0]} receiveShadow>
            <boxGeometry args={[0.78, 0.12, 0.28]} />
            <meshStandardMaterial color="#b8b3a6" roughness={0.8} metalness={0.06} />
          </mesh>
          {height > 3.2 && (
            <mesh position={[0, GROUND_Y + height * 0.45, 0]} receiveShadow>
              <boxGeometry args={[0.72, 0.14, 0.26]} />
              <meshStandardMaterial color="#969083" roughness={0.84} metalness={0.06} />
            </mesh>
          )}
        </>
      )}

      {/* Beton/taş geniş temel pabucu */}
      <mesh position={[0, GROUND_Y + 0.12, 0]} receiveShadow>
        <boxGeometry args={[1.18, 0.24, 0.56]} />
        <meshStandardMaterial color="#8c867a" roughness={0.9} metalness={0.04} />
      </mesh>
    </group>
  );
}

export function TrackMesh() {
  const analysis = useAppStore((s) => s.analysis);
  const activeTab = useAppStore((s) => s.activeTab);
  const aytTested = useAppStore((s) => s.aytState.tested);
  const predictionEnabled = useAppStore((s) => s.prediction.enabled);
  const predictionRevealed = useAppStore((s) => s.prediction.revealed);
  const effectiveTier = useAppStore((s) => s.effectiveTier);

  const profile = resolveQualityProfile(effectiveTier);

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

  const leftArm = useMemo(
    () =>
      buildTrackArm(
        analysis.leftSamples,
        profile,
        leftLimitY !== null
          ? { x: isHoleKind ? -0.14 : 0, y: leftLimitY, prepend: false }
          : undefined
      ),
    [analysis.leftSamples, isHoleKind, leftLimitY, profile]
  );

  const rightArm = useMemo(
    () =>
      hideRightArm
        ? {
            railGeometries: [],
            deckGeometries: [],
            chordGeometries: [],
            sleepers: [],
            trussPosts: [],
          }
        : buildTrackArm(
            analysis.rightSamples,
            profile,
            rightLimitY !== null
              ? { x: isHoleKind ? 0.14 : 0, y: rightLimitY, prepend: true }
              : undefined
          ),
    [analysis.rightSamples, hideRightArm, isHoleKind, profile, rightLimitY]
  );

  useEffect(() => {
    return () => {
      disposeTrackArm(leftArm);
    };
  }, [leftArm]);

  useEffect(() => {
    return () => {
      disposeTrackArm(rightArm);
    };
  }, [rightArm]);

  const sleeperTextures = useMemo(() => {
    if (profile.pbrTextureSize === 0) return null;
    return createWoodSleeperTextures(profile.pbrTextureSize, profile.enableNormalMaps);
  }, [profile.enableNormalMaps, profile.pbrTextureSize]);

  const ballastTextures = useMemo(() => {
    if (profile.pbrTextureSize === 0) return null;
    return createBallastTextures(profile.pbrTextureSize, profile.enableNormalMaps);
  }, [profile.enableNormalMaps, profile.pbrTextureSize]);

  useEffect(() => {
    return () => {
      sleeperTextures?.dispose();
    };
  }, [sleeperTextures]);

  useEffect(() => {
    return () => {
      ballastTextures?.dispose();
    };
  }, [ballastTextures]);

  const sleeperGeo = useMemo(() => new THREE.BoxGeometry(0.072, 0.034, SLEEPER_WIDTH + 0.04), []);
  const trussGeo = useMemo(() => new THREE.BoxGeometry(0.036, 0.16, 0.11), []);

  useEffect(() => {
    return () => {
      sleeperGeo.dispose();
      trussGeo.dispose();
    };
  }, [sleeperGeo, trussGeo]);

  const sleeperMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: sleeperTextures ? '#ffffff' : RAILWAY_COLORS.sleeperCreosote,
        map: sleeperTextures?.map ?? null,
        normalMap: sleeperTextures?.normalMap ?? null,
        roughnessMap: sleeperTextures?.roughnessMap ?? null,
        roughness: 0.86,
        metalness: 0.06,
      }),
    [sleeperTextures]
  );

  const ballastMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: ballastTextures ? '#ffffff' : '#646c75',
        map: ballastTextures?.map ?? null,
        normalMap: ballastTextures?.normalMap ?? null,
        roughnessMap: ballastTextures?.roughnessMap ?? null,
        roughness: 0.88,
        metalness: 0.08,
      }),
    [ballastTextures]
  );

  useEffect(() => {
    return () => {
      sleeperMaterial.dispose();
    };
  }, [sleeperMaterial]);

  useEffect(() => {
    return () => {
      ballastMaterial.dispose();
    };
  }, [ballastMaterial]);

  const sleeperMeshRef = useRef<THREE.InstancedMesh>(null);
  const trussMeshRef = useRef<THREE.InstancedMesh>(null);

  const combinedSleepers = useMemo(
    () => [...leftArm.sleepers, ...rightArm.sleepers].slice(0, MAX_SLEEPERS),
    [leftArm.sleepers, rightArm.sleepers]
  );

  const combinedTruss = useMemo(
    () => [...leftArm.trussPosts, ...rightArm.trussPosts].slice(0, MAX_TRUSS_POSTS),
    [leftArm.trussPosts, rightArm.trussPosts]
  );

  useEffect(() => {
    const mesh = sleeperMeshRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();
    const count = combinedSleepers.length;
    mesh.count = count;
    for (let i = 0; i < count; i++) {
      const s = combinedSleepers[i];
      dummy.position.set(s.x, s.y, 0);
      dummy.rotation.set(0, 0, s.angleZ);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [combinedSleepers]);

  useEffect(() => {
    const mesh = trussMeshRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();
    const count = combinedTruss.length;
    mesh.count = count;
    for (let i = 0; i < count; i++) {
      const p = combinedTruss[i];
      dummy.position.set(p.x, p.y, 0);
      dummy.rotation.set(0, 0, p.angleZ);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [combinedTruss]);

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
      {/* Sol ray kolu (x < 0): Çift parlatılmış çelik ray + balast yatağı + alt çelik kiriş */}
      {leftArm.railGeometries.map((geometry, idx) => (
        <mesh key={`left-rail-${idx}`} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial color="#d4dce6" metalness={0.86} roughness={0.18} />
        </mesh>
      ))}
      {leftArm.deckGeometries.map((geometry, idx) => (
        <mesh key={`left-deck-${idx}`} geometry={geometry} material={ballastMaterial} receiveShadow />
      ))}
      {leftArm.chordGeometries.map((geometry, idx) => (
        <mesh key={`left-chord-${idx}`} geometry={geometry} castShadow>
          <meshStandardMaterial color="#4b5563" metalness={0.62} roughness={0.38} />
        </mesh>
      ))}

      {/* Sağ ray kolu (x > 0) — AYT Hesapla'da test edilmeden gizli */}
      {rightArm.railGeometries.map((geometry, idx) => (
        <mesh key={`right-rail-${idx}`} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial color="#d4dce6" metalness={0.86} roughness={0.18} />
        </mesh>
      ))}
      {rightArm.deckGeometries.map((geometry, idx) => (
        <mesh key={`right-deck-${idx}`} geometry={geometry} material={ballastMaterial} receiveShadow />
      ))}
      {rightArm.chordGeometries.map((geometry, idx) => (
        <mesh key={`right-chord-${idx}`} geometry={geometry} castShadow>
          <meshStandardMaterial color="#4b5563" metalness={0.62} roughness={0.38} />
        </mesh>
      ))}

      {/* Kreozotlu ahşap traversler ve köprü kafes dikmeleri */}
      {profile.sleeperStep > 0 && (
        <group>
          <instancedMesh
            ref={sleeperMeshRef}
            args={[sleeperGeo, sleeperMaterial, MAX_SLEEPERS]}
            castShadow={profile.shadows}
            receiveShadow
            frustumCulled={false}
          />
          <instancedMesh
            ref={trussMeshRef}
            args={[trussGeo, undefined, MAX_TRUSS_POSTS]}
            frustumCulled={false}
          >
            <meshStandardMaterial color="#4b5563" metalness={0.68} roughness={0.34} />
          </instancedMesh>
        </group>
      )}

      {/* x = 0 Ekleminde Zemine Oturan Kemerli Taş/Çelik Merkez Köprü Ayağı */}
      {!isAsymptote && (
        <CenterJointBridgePier topY={jointBridgeY} castShadow={profile.shadows} />
      )}

      {/* Kritik eklem işaretçileri (gizlilik modunda gizli) */}
      {!hideJointMarkers && (
        <group>
          {isHoleOrMismatch && (
            <group>
              <mesh position={[0, leftLimitY ?? rightLimitY ?? 0, 0]}>
                <torusGeometry args={[0.17, 0.036, 14, 32]} />
                <meshStandardMaterial
                  color={SCENE_COLORS.danger}
                  emissive={SCENE_COLORS.danger}
                  emissiveIntensity={1.5}
                  roughness={0.2}
                />
              </mesh>
              {kind === 'point_mismatch' && pointZeroY !== null && (
                <group>
                  <mesh position={[0, pointZeroY, 0]}>
                    <sphereGeometry args={[0.12, 20, 20]} />
                    <meshStandardMaterial
                      color={SCENE_COLORS.warning}
                      emissive={SCENE_COLORS.warning}
                      emissiveIntensity={0.95}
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
                        0.016,
                        0.016,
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
                      opacity={0.75}
                    />
                  </mesh>
                </group>
              )}
            </group>
          )}

          {isAsymptote && (
            <group position={[0, 0, 0]}>
              <mesh>
                <boxGeometry args={[0.045, 15.2, 1.35]} />
                <meshPhysicalMaterial
                  color={SCENE_COLORS.danger}
                  transparent
                  opacity={0.24}
                  roughness={0.18}
                  metalness={0.1}
                />
              </mesh>
              <mesh position={[0, 0, 0.68]}>
                <boxGeometry args={[0.048, 15.2, 0.022]} />
                <meshStandardMaterial
                  color={SCENE_COLORS.danger}
                  emissive={SCENE_COLORS.danger}
                  emissiveIntensity={1.0}
                />
              </mesh>
            </group>
          )}

          {isJump && (
            <group>
              {leftLimitY !== null && (
                <mesh position={[-0.03, leftLimitY, 0]}>
                  <sphereGeometry args={[0.11, 16, 16]} />
                  <meshStandardMaterial
                    color={SCENE_COLORS.danger}
                    emissive={SCENE_COLORS.danger}
                    emissiveIntensity={0.85}
                  />
                </mesh>
              )}
              {rightLimitY !== null && (
                <mesh position={[0.03, rightLimitY, 0]}>
                  <torusGeometry args={[0.13, 0.03, 12, 24]} />
                  <meshStandardMaterial
                    color={SCENE_COLORS.accent}
                    emissive={SCENE_COLORS.accent}
                    emissiveIntensity={0.95}
                  />
                </mesh>
              )}
            </group>
          )}

          {isDiff && (
            <mesh position={[0, jointBridgeY, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.14, 0.024, 12, 28]} />
              <meshStandardMaterial
                color={SCENE_COLORS.success}
                emissive={SCENE_COLORS.accent}
                emissiveIntensity={1.0}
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
