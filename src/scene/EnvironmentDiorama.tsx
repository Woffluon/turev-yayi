import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { SCENE_COLORS, SCENE_DOMAIN, type QualityProfile } from './contracts';

export interface EnvironmentDioramaProps {
  sceneryDetail: QualityProfile['sceneryDetail'];
}

interface HillDef {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  color: string;
}

interface TreeTransform {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
}

const GROUND_Y = -6.84;

const BALANCED_HILLS: readonly HillDef[] = [
  { x: -16.5, y: GROUND_Y, z: -15.5, rx: 10.5, ry: 4.8, rz: 7.5, color: '#6c8c5e' },
  { x: -4.5, y: GROUND_Y, z: -19.5, rx: 12.5, ry: 5.8, rz: 8.5, color: '#56754d' },
  { x: 7.5, y: GROUND_Y, z: -18.5, rx: 11.5, ry: 5.3, rz: 8.0, color: '#6c8c5e' },
  { x: 19.0, y: GROUND_Y, z: -14.5, rx: 10.0, ry: 4.6, rz: 7.2, color: '#8ea672' },
  { x: -14.5, y: GROUND_Y, z: 8.5, rx: 7.5, ry: 2.2, rz: 5.8, color: '#8ea672' },
  { x: 15.0, y: GROUND_Y, z: 8.5, rx: 7.8, ry: 2.4, rz: 6.0, color: '#8ea672' },
];

const RICH_EXTRA_HILLS: readonly HillDef[] = [
  { x: -26.0, y: GROUND_Y, z: -25.0, rx: 15.0, ry: 8.2, rz: 10.5, color: '#6d8b74' },
  { x: 0.0, y: GROUND_Y, z: -28.0, rx: 17.5, ry: 9.0, rz: 11.5, color: '#789680' },
  { x: 26.0, y: GROUND_Y, z: -24.0, rx: 14.5, ry: 7.8, rz: 10.5, color: '#6d8b74' },
];

const TREE_PLACEMENTS: readonly TreeTransform[] = [
  { x: -11.4, y: GROUND_Y, z: -5.8, scale: 1.05, rotY: 0.4 },
  { x: -10.1, y: GROUND_Y, z: -7.4, scale: 1.25, rotY: 1.1 },
  { x: -8.8, y: GROUND_Y, z: -8.3, scale: 0.96, rotY: 2.2 },
  { x: -7.3, y: GROUND_Y, z: -9.1, scale: 1.18, rotY: 0.7 },
  { x: -5.5, y: GROUND_Y, z: -9.8, scale: 1.04, rotY: 1.9 },
  { x: -3.1, y: GROUND_Y, z: -10.4, scale: 1.22, rotY: 2.8 },
  { x: 2.8, y: GROUND_Y, z: -10.2, scale: 1.15, rotY: 0.9 },
  { x: 4.9, y: GROUND_Y, z: -9.5, scale: 0.98, rotY: 1.4 },
  { x: 7.5, y: GROUND_Y, z: -8.8, scale: 1.28, rotY: 2.4 },
  { x: 9.3, y: GROUND_Y, z: -7.9, scale: 0.96, rotY: 0.3 },
  { x: 10.8, y: GROUND_Y, z: -6.3, scale: 1.2, rotY: 1.7 },
  { x: -12.6, y: GROUND_Y, z: 3.6, scale: 0.96, rotY: 2.1 },
  { x: -10.9, y: GROUND_Y, z: 5.1, scale: 1.12, rotY: 0.6 },
  { x: 11.1, y: GROUND_Y, z: 4.7, scale: 1.06, rotY: 1.3 },
  { x: 12.7, y: GROUND_Y, z: 3.3, scale: 1.18, rotY: 2.6 },
  { x: -13.5, y: GROUND_Y, z: -2.8, scale: 1.24, rotY: 0.8 },
  { x: 13.4, y: GROUND_Y, z: -3.2, scale: 1.1, rotY: 2.0 },
  { x: -1.1, y: GROUND_Y, z: -10.8, scale: 1.04, rotY: 1.2 },
  // Faz 3-4 için ek orman kümeleri
  { x: -14.8, y: GROUND_Y, z: -9.2, scale: 1.32, rotY: 0.5 },
  { x: -12.8, y: GROUND_Y, z: -10.6, scale: 1.12, rotY: 1.8 },
  { x: -9.8, y: GROUND_Y, z: -11.2, scale: 1.26, rotY: 2.7 },
  { x: -6.5, y: GROUND_Y, z: -11.6, scale: 0.98, rotY: 0.9 },
  { x: -4.1, y: GROUND_Y, z: -11.8, scale: 1.34, rotY: 2.3 },
  { x: 1.2, y: GROUND_Y, z: -11.5, scale: 1.14, rotY: 1.1 },
  { x: 4.0, y: GROUND_Y, z: -11.4, scale: 1.28, rotY: 2.9 },
  { x: 6.4, y: GROUND_Y, z: -11.0, scale: 1.02, rotY: 0.4 },
  { x: 8.8, y: GROUND_Y, z: -10.6, scale: 1.3, rotY: 1.6 },
  { x: 12.1, y: GROUND_Y, z: -9.8, scale: 1.16, rotY: 2.5 },
  { x: 14.6, y: GROUND_Y, z: -8.6, scale: 1.22, rotY: 0.7 },
  { x: -9.6, y: GROUND_Y, z: 6.1, scale: 0.94, rotY: 1.5 },
  { x: 9.8, y: GROUND_Y, z: 6.0, scale: 0.96, rotY: 2.2 },
  { x: -14.4, y: GROUND_Y, z: 1.2, scale: 1.08, rotY: 1.0 },
  { x: 14.5, y: GROUND_Y, z: 1.0, scale: 1.14, rotY: 2.4 },
  { x: -8.2, y: GROUND_Y, z: -6.5, scale: 0.9, rotY: 1.9 },
  { x: 8.4, y: GROUND_Y, z: -6.4, scale: 0.92, rotY: 0.2 },
  { x: -1.8, y: GROUND_Y, z: -8.9, scale: 0.96, rotY: 2.8 },
];

const BALANCED_TREE_COUNT = 18;
const AXIS_TICKS = [-6, -4, -2, 2, 4, 6] as const;
const Y_GRID_LEVELS = [-4, -2, 2, 4] as const;

function buildSkyDomeGeometry(): THREE.SphereGeometry {
  const geom = new THREE.SphereGeometry(76, 28, 18);
  const posAttr = geom.attributes.position;
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);

  // Canlı gündüz gökyüzü gradyanı: üstte berrak mavi, ortada yumuşak mavi, ufukta sıcak krem
  const zenith = new THREE.Color('#6aa7e3');
  const midSky = new THREE.Color('#b7dbf7');
  const horizon = new THREE.Color('#f4ece0');
  const lowerHorizon = new THREE.Color('#e6dfd2');
  const tmp = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const ny = posAttr.getY(i) / 76;
    if (ny >= 0.32) {
      const t = (ny - 0.32) / 0.68;
      tmp.lerpColors(midSky, zenith, Math.min(1, t));
    } else if (ny >= 0) {
      const t = ny / 0.32;
      tmp.lerpColors(horizon, midSky, t);
    } else {
      const t = Math.min(1, -ny * 3.0);
      tmp.lerpColors(horizon, lowerHorizon, t);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geom;
}

/**
 * 3 katmanlı koyu çam yeşili instanced orman (#264d36, #2e5a3e, #346244).
 * Düz gri tekil koni yerine katmanlı organik siluet sunar.
 */
function InstancedPineForest({ count }: { count: number }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const tier1Ref = useRef<THREE.InstancedMesh>(null);
  const tier2Ref = useRef<THREE.InstancedMesh>(null);
  const tier3Ref = useRef<THREE.InstancedMesh>(null);

  const trunkGeo = useMemo(() => new THREE.CylinderGeometry(0.065, 0.1, 0.56, 7), []);
  const tier1Geo = useMemo(() => new THREE.ConeGeometry(0.52, 0.72, 8), []);
  const tier2Geo = useMemo(() => new THREE.ConeGeometry(0.4, 0.66, 8), []);
  const tier3Geo = useMemo(() => new THREE.ConeGeometry(0.26, 0.58, 8), []);

  useEffect(() => {
    const trunks = trunkRef.current;
    const t1 = tier1Ref.current;
    const t2 = tier2Ref.current;
    const t3 = tier3Ref.current;
    if (!trunks || !t1 || !t2 || !t3) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const active = Math.min(count, TREE_PLACEMENTS.length);

    for (let i = 0; i < active; i++) {
      const tree = TREE_PLACEMENTS[i];
      const s = tree.scale;

      // Kahverengi gövde
      dummy.position.set(tree.x, tree.y + 0.28 * s, tree.z);
      dummy.rotation.set(0, tree.rotY, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      // Alt geniş koyu çam katmanı
      dummy.position.set(tree.x, tree.y + 0.76 * s, tree.z);
      dummy.rotation.set(0, tree.rotY, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      t1.setMatrixAt(i, dummy.matrix);

      // Orta çam katmanı
      dummy.position.set(tree.x, tree.y + 1.18 * s, tree.z);
      dummy.rotation.set(0, tree.rotY + 0.4, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      t2.setMatrixAt(i, dummy.matrix);

      // Üst tepe katmanı
      dummy.position.set(tree.x, tree.y + 1.56 * s, tree.z);
      dummy.rotation.set(0, tree.rotY + 0.8, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      t3.setMatrixAt(i, dummy.matrix);

      const variation = 0.92 + (i % 4) * 0.05;
      color.set('#264d36').multiplyScalar(variation);
      t1.setColorAt(i, color);
      color.set('#2e5a3e').multiplyScalar(variation);
      t2.setColorAt(i, color);
      color.set('#346244').multiplyScalar(variation);
      t3.setColorAt(i, color);
    }

    trunks.instanceMatrix.needsUpdate = true;
    t1.instanceMatrix.needsUpdate = true;
    t2.instanceMatrix.needsUpdate = true;
    t3.instanceMatrix.needsUpdate = true;
    if (t1.instanceColor) t1.instanceColor.needsUpdate = true;
    if (t2.instanceColor) t2.instanceColor.needsUpdate = true;
    if (t3.instanceColor) t3.instanceColor.needsUpdate = true;
  }, [count]);

  useEffect(() => {
    return () => {
      trunkGeo.dispose();
      tier1Geo.dispose();
      tier2Geo.dispose();
      tier3Geo.dispose();
    };
  }, [tier1Geo, tier2Geo, tier3Geo, trunkGeo]);

  const activeCount = Math.min(count, TREE_PLACEMENTS.length);
  const castTreeShadows = activeCount > BALANCED_TREE_COUNT;

  return (
    <group>
      <instancedMesh
        ref={trunkRef}
        args={[trunkGeo, undefined, activeCount]}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#5c4232" roughness={0.92} metalness={0.02} />
      </instancedMesh>
      <instancedMesh
        ref={tier1Ref}
        args={[tier1Geo, undefined, activeCount]}
        castShadow={castTreeShadows}
        receiveShadow
        frustumCulled={false}
      >
        <meshStandardMaterial color="#ffffff" roughness={0.86} metalness={0.02} />
      </instancedMesh>
      <instancedMesh
        ref={tier2Ref}
        args={[tier2Geo, undefined, activeCount]}
        castShadow={castTreeShadows}
        receiveShadow
        frustumCulled={false}
      >
        <meshStandardMaterial color="#ffffff" roughness={0.84} metalness={0.02} />
      </instancedMesh>
      <instancedMesh
        ref={tier3Ref}
        args={[tier3Geo, undefined, activeCount]}
        castShadow={castTreeShadows}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#ffffff" roughness={0.82} metalness={0.02} />
      </instancedMesh>
    </group>
  );
}

export function EnvironmentDiorama({ sceneryDetail }: EnvironmentDioramaProps) {
  const skyGeometry = useMemo(() => buildSkyDomeGeometry(), []);
  // Sivri piramit yerine yumuşak yuvarlatılmış organik tepe kubbesi
  const hillGeometry = useMemo(
    () => new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    []
  );

  useEffect(() => {
    return () => {
      skyGeometry.dispose();
      hillGeometry.dispose();
    };
  }, [hillGeometry, skyGeometry]);

  const hills = useMemo(() => {
    if (sceneryDetail === 'minimal') return [];
    if (sceneryDetail === 'balanced') return BALANCED_HILLS;
    return [...BALANCED_HILLS, ...RICH_EXTRA_HILLS];
  }, [sceneryDetail]);

  const treeCount =
    sceneryDetail === 'minimal'
      ? 0
      : sceneryDetail === 'balanced'
        ? BALANCED_TREE_COUNT
        : TREE_PLACEMENTS.length;

  const axisSpan = SCENE_DOMAIN.xMax - SCENE_DOMAIN.xMin + 0.8;

  return (
    <group>
      {/* Doğal mesafe sisi — renkleri boğmadan atmosferik derinlik */}
      <fog attach="fog" args={['#dcebf7', 28, 78]} />

      {/* Canlı gündüz gökyüzü kubbesi */}
      <mesh geometry={skyGeometry}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} depthWrite={false} fog={false} />
      </mesh>

      {/* Zengin yeşil vadi çayır zemini */}
      <mesh position={[0, GROUND_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[58, 40]} />
        <meshStandardMaterial
          color={sceneryDetail === 'minimal' ? '#8ca37d' : '#7b9968'}
          roughness={0.94}
          metalness={0.0}
        />
      </mesh>

      {/* Vadi ortasında hafif ton farklı çayır bandı */}
      {sceneryDetail !== 'minimal' && (
        <mesh position={[0, GROUND_Y + 0.008, -2.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[52, 12]} />
          <meshStandardMaterial color="#87a372" roughness={0.94} metalness={0.0} />
        </mesh>
      )}

      {/* Katmanlı yeşil-zeytin yumuşak vadili tepeler */}
      {hills.map((hill, idx) => (
        <mesh
          key={`hill-${idx}`}
          geometry={hillGeometry}
          position={[hill.x, hill.y - 0.12, hill.z]}
          scale={[hill.rx, hill.ry, hill.rz]}
          receiveShadow
        >
          <meshStandardMaterial color={hill.color} roughness={0.92} metalness={0.0} />
        </mesh>
      ))}

      {/* Vadiden akan canlı mavi nehir şeridi ve kumlu dere kıyısı */}
      {sceneryDetail !== 'minimal' && (
        <group position={[0, GROUND_Y + 0.014, -12.6]} rotation={[0, 0.035, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[62, 3.1]} />
            <meshStandardMaterial color="#b5aa91" roughness={0.92} metalness={0.0} />
          </mesh>
          <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[62, 2.2]} />
            <meshStandardMaterial color="#4a9fd4" roughness={0.2} metalness={0.18} />
          </mesh>
        </group>
      )}

      {/* 3 katmanlı koyu çam yeşili orman kümeleri */}
      {treeCount > 0 && <InstancedPineForest count={treeCount} />}

      {/* Rich kademesinde yumuşak gündüz bulutları */}
      {sceneryDetail === 'rich' && (
        <group>
          <group position={[-13, 12.2, -30]}>
            <mesh position={[0, 0, 0]} scale={[3.0, 0.9, 1.2]}>
              <sphereGeometry args={[1, 12, 8]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.86} />
            </mesh>
            <mesh position={[2.1, -0.15, 0.25]} scale={[2.0, 0.7, 1.0]}>
              <sphereGeometry args={[1, 10, 8]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.82} />
            </mesh>
          </group>
          <group position={[12, 13.4, -32]}>
            <mesh position={[0, 0, 0]} scale={[3.3, 0.95, 1.2]}>
              <sphereGeometry args={[1, 12, 8]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.85} />
            </mesh>
            <mesh position={[-2.2, -0.2, 0.2]} scale={[1.9, 0.7, 1.0]}>
              <sphereGeometry args={[1, 10, 8]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.8} />
            </mesh>
          </group>
        </group>
      )}

      {/* Matematiksel okunabilirliği koruyan zarif koordinat eksen kılavuzları */}
      <group position={[0, 0, -0.18]}>
        {/* X ekseni */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[axisSpan, 0.018, 0.012]} />
          <meshBasicMaterial color="#334155" transparent opacity={0.42} />
        </mesh>
        {/* Y ekseni (x = 0 kritik kesit) */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.018, 14.4, 0.012]} />
          <meshBasicMaterial color={SCENE_COLORS.accent} transparent opacity={0.45} />
        </mesh>

        {/* X ekseni işaret çizgileri */}
        {AXIS_TICKS.map((tx) => (
          <mesh key={`xtick-${tx}`} position={[tx, 0, 0]}>
            <boxGeometry args={[0.015, 0.16, 0.012]} />
            <meshBasicMaterial color="#334155" transparent opacity={0.42} />
          </mesh>
        ))}

        {/* Y ekseni işaret çizgileri ve ince yatay referans çizgileri */}
        {Y_GRID_LEVELS.map((ty) => (
          <group key={`ygrid-${ty}`}>
            <mesh position={[0, ty, 0]}>
              <boxGeometry args={[0.16, 0.015, 0.012]} />
              <meshBasicMaterial color={SCENE_COLORS.accent} transparent opacity={0.42} />
            </mesh>
            <mesh position={[0, ty, -0.02]}>
              <boxGeometry args={[axisSpan - 0.6, 0.009, 0.008]} />
              <meshBasicMaterial color="#475569" transparent opacity={0.16} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
