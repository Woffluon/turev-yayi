import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RAIL_HALF_GAUGE } from '../contracts';
import {
  useDieselMaterials,
  type DieselMaterialPack,
  type TrainComponentProps,
} from './trainMaterials';

const REFERENCE_WHEEL_RADIUS = 0.068;
const DIESEL_WHEEL_RADIUS = 0.048;
const BOGIE_CENTERS = [-0.27, 0.27] as const;
const AXLE_LOCAL_XS = [-0.1, 0.1] as const;
const ROOF_FAN_XS = [-0.04, -0.21, -0.38] as const;
const PORTHOLE_XS = [-0.13, -0.26, -0.39] as const;

function getRadialSegments(level: 'low' | 'medium' | 'high'): number {
  if (level === 'low') return 10;
  if (level === 'medium') return 16;
  return 22;
}

interface DieselBogieWheelProps {
  zOffset: number;
  radialSegments: number;
  materials: DieselMaterialPack;
  castShadow: boolean;
}

function DieselBogieWheel({
  zOffset,
  radialSegments,
  materials,
  castShadow,
}: DieselBogieWheelProps) {
  const zSign = zOffset >= 0 ? 1 : -1;
  return (
    <group position={[0, 0, zOffset]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.wheelSteel} castShadow={castShadow}>
        <cylinderGeometry args={[DIESEL_WHEEL_RADIUS, DIESEL_WHEEL_RADIUS, 0.018, radialSegments]} />
      </mesh>
      <mesh
        position={[0, 0, -zSign * 0.008]}
        rotation={[Math.PI / 2, 0, 0]}
        material={materials.wheelSteel}
      >
        <cylinderGeometry
          args={[DIESEL_WHEEL_RADIUS + 0.007, DIESEL_WHEEL_RADIUS + 0.007, 0.004, radialSegments]}
        />
      </mesh>
      <mesh
        position={[0, 0, zSign * 0.006]}
        rotation={[Math.PI / 2, 0, 0]}
        material={materials.chassis}
      >
        <cylinderGeometry args={[0.022, 0.022, 0.01, 10]} />
      </mesh>
    </group>
  );
}

export function DieselF4nv({
  tier,
  wheelAngleRef,
  throttleRef,
  headlightIntensity,
  meshSegments,
}: TrainComponentProps) {
  const materials = useDieselMaterials(tier.pbrTextureSize, tier.enableNormalMaps);
  const radialSegments = getRadialSegments(meshSegments);

  const axleRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const fanRefs = useRef<Array<THREE.Group | null>>([null, null, null]);

  useEffect(() => {
    materials.headlight.emissiveIntensity = 0.65 + headlightIntensity * 0.9;
  }, [headlightIntensity, materials]);

  useFrame((_, rawDelta) => {
    const wheelAngle = -wheelAngleRef.current * (REFERENCE_WHEEL_RADIUS / DIESEL_WHEEL_RADIUS);
    for (let i = 0; i < axleRefs.current.length; i++) {
      const grp = axleRefs.current[i];
      if (grp) grp.rotation.z = wheelAngle;
    }

    const dt = Math.min(rawDelta, 0.05);
    const fanSpeed = 2.4 + throttleRef.current * 14.0;
    for (let i = 0; i < fanRefs.current.length; i++) {
      const fan = fanRefs.current[i];
      if (fan) fan.rotation.y += fanSpeed * dt;
    }
  });

  const cast = tier.shadows;

  return (
    <group>
      {/* Heavy Underframe Sill & Skirt */}
      <mesh position={[0, 0.106, 0]} material={materials.chassis} castShadow={cast} receiveShadow={cast}>
        <boxGeometry args={[1.04, 0.044, 0.215]} />
      </mesh>

      {/* Underbelly Fuel Tank & Air Reservoirs (between bogies) */}
      <mesh position={[0, 0.068, 0]} material={materials.rustAccent} castShadow={cast}>
        <boxGeometry args={[0.26, 0.058, 0.18]} />
      </mesh>
      <mesh
        position={[0, 0.065, 0.094]}
        rotation={[0, 0, Math.PI / 2]}
        material={materials.chassis}
      >
        <cylinderGeometry args={[0.02, 0.02, 0.22, 10]} />
      </mesh>
      <mesh
        position={[0, 0.065, -0.094]}
        rotation={[0, 0, Math.PI / 2]}
        material={materials.chassis}
      >
        <cylinderGeometry args={[0.02, 0.02, 0.22, 10]} />
      </mesh>

      {/* Main Olive-Green & Warm Cream Carbody */}
      <mesh position={[-0.09, 0.222, 0]} material={materials.body} castShadow={cast} receiveShadow={cast}>
        <boxGeometry args={[0.82, 0.195, 0.224]} />
      </mesh>
      {/* Cream Side Mid-Stripe */}
      <mesh position={[-0.09, 0.21, 0]} material={materials.creamAccent}>
        <boxGeometry args={[0.824, 0.032, 0.227]} />
      </mesh>
      {/* Cream Upper Nose/Cab Accent Band */}
      <mesh position={[0.24, 0.27, 0]} material={materials.creamAccent} castShadow={cast}>
        <boxGeometry args={[0.19, 0.098, 0.226]} />
      </mesh>
      {/* Arched Roof Crown */}
      <mesh
        position={[-0.09, 0.318, 0]}
        rotation={[0, 0, Math.PI / 2]}
        scale={[0.24, 1, 1]}
        material={materials.chassis}
        castShadow={cast}
      >
        <cylinderGeometry args={[0.112, 0.112, 0.82, radialSegments, 1, false, 0, Math.PI]} />
      </mesh>

      {/* Sloped Bulldog Nose (Yuvarlatılmış Buldog Burun) */}
      <group position={[0.33, 0.115, 0]}>
        {/* Lower Nose Cowling */}
        <mesh position={[0.085, 0.055, 0]} material={materials.body} castShadow={cast} receiveShadow={cast}>
          <boxGeometry args={[0.19, 0.105, 0.216]} />
        </mesh>
        {/* Sloped Bulldog Hood */}
        <mesh
          position={[0.1, 0.088, 0]}
          rotation={[0, 0, -0.34]}
          material={materials.creamAccent}
          castShadow={cast}
        >
          <boxGeometry args={[0.175, 0.078, 0.206]} />
        </mesh>
        {/* Rounded Nose Tip */}
        <mesh
          position={[0.178, 0.048, 0]}
          rotation={[0, 0, -0.2]}
          material={materials.body}
          castShadow={cast}
        >
          <cylinderGeometry args={[0.095, 0.102, 0.098, radialSegments]} />
        </mesh>
        {/* Front Heavy Pilot & Rust-Weathered Skirt */}
        <mesh position={[0.185, -0.025, 0]} rotation={[0, 0, -0.32]} material={materials.rustAccent}>
          <boxGeometry args={[0.052, 0.068, 0.214]} />
        </mesh>
        {/* Sloped Cab Windshield Brow */}
        <mesh position={[0.03, 0.15, 0]} rotation={[0, 0, -0.28]} material={materials.creamAccent} castShadow={cast}>
          <boxGeometry args={[0.115, 0.085, 0.214]} />
        </mesh>
        {/* Framed Twin Angled Cab Windshields */}
        {[-0.052, 0.052].map((wz, idx) => (
          <group key={`fwin-${idx}`} position={[0.072, 0.162, wz]} rotation={[0, 0, -0.28]}>
            <mesh material={materials.chassis}>
              <boxGeometry args={[0.03, 0.056, 0.082]} />
            </mesh>
            <mesh position={[0.004, 0, 0]} material={materials.cabWarmGlass}>
              <boxGeometry args={[0.028, 0.046, 0.072]} />
            </mesh>
          </group>
        ))}

        {/* Pirinç/Krom Çerçeveli Ön Far Mercekleri (Sahte Koni Yok) */}
        <group position={[0.178, 0.102, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={materials.chassis}>
            <cylinderGeometry args={[0.021, 0.023, 0.026, 14]} />
          </mesh>
          <mesh position={[0.011, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.badgeGold}>
            <cylinderGeometry args={[0.022, 0.022, 0.006, 14]} />
          </mesh>
          <mesh position={[0.015, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.headlight}>
            <cylinderGeometry args={[0.016, 0.016, 0.005, 14]} />
          </mesh>
        </group>
        {[-0.056, 0.056].map((lz, idx) => (
          <group key={`proj-${idx}`} position={[0.195, 0.036, lz]}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={materials.badgeGold}>
              <cylinderGeometry args={[0.015, 0.015, 0.018, 12]} />
            </mesh>
            <mesh position={[0.01, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.headlight}>
              <cylinderGeometry args={[0.011, 0.011, 0.005, 12]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Rear End Bulkhead & Tail Lights */}
      <mesh position={[-0.505, 0.22, 0]} material={materials.rustAccent}>
        <boxGeometry args={[0.02, 0.185, 0.218]} />
      </mesh>
      {[-0.068, 0.068].map((tz, idx) => (
        <mesh
          key={`dtail-${idx}`}
          position={[-0.517, 0.165, tz]}
          rotation={[0, 0, Math.PI / 2]}
          material={materials.taillight}
        >
          <cylinderGeometry args={[0.011, 0.011, 0.006, 8]} />
        </mesh>
      ))}

      {/* Side Cab Windows + EXPRESS Medallion Plaque + Round Portholes + Louver Grilles */}
      {[-0.114, 0.114].map((sz, sideIdx) => {
        const sSign = sz >= 0 ? 1 : -1;
        return (
          <group key={`side-${sideIdx}`}>
            {/* Framed Cab Side Window */}
            <mesh position={[0.25, 0.268, sz]} material={materials.chassis}>
              <boxGeometry args={[0.104, 0.062, 0.005]} />
            </mesh>
            <mesh position={[0.25, 0.268, sz + sSign * 0.002]} material={materials.cabWarmGlass}>
              <boxGeometry args={[0.094, 0.052, 0.005]} />
            </mesh>

            {/* Side EXPRESS Emblem Plaque */}
            <group position={[0.06, 0.215, sz]}>
              <mesh material={materials.badgeGold}>
                <boxGeometry args={[0.145, 0.048, 0.008]} />
              </mesh>
              <mesh position={[0, 0, sSign * 0.003]} material={materials.creamAccent}>
                <boxGeometry args={[0.128, 0.034, 0.005]} />
              </mesh>
              <mesh position={[0, 0, sSign * 0.005]} material={materials.body}>
                <boxGeometry args={[0.11, 0.016, 0.004]} />
              </mesh>
            </group>

            {/* 3 Round Side Portholes (Yuvarlak Yan Lombozlar) */}
            {PORTHOLE_XS.map((px, pIdx) => (
              <group key={`port-${pIdx}`} position={[px, 0.244, sz]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.badgeGold}>
                  <cylinderGeometry args={[0.025, 0.025, 0.008, radialSegments]} />
                </mesh>
                <mesh position={[0, 0, sSign * 0.003]} rotation={[Math.PI / 2, 0, 0]} material={materials.glass}>
                  <cylinderGeometry args={[0.018, 0.018, 0.006, radialSegments]} />
                </mesh>
              </group>
            ))}

            {/* Side Engine Louver Grille */}
            {meshSegments !== 'low' && (
              <group position={[-0.26, 0.165, sz]}>
                <mesh material={materials.chassis}>
                  <boxGeometry args={[0.29, 0.044, 0.005]} />
                </mesh>
                <mesh position={[0, 0.01, sSign * 0.003]} material={materials.rustAccent}>
                  <boxGeometry args={[0.27, 0.006, 0.004]} />
                </mesh>
                <mesh position={[0, -0.01, sSign * 0.003]} material={materials.rustAccent}>
                  <boxGeometry args={[0.27, 0.006, 0.004]} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}

      {/* Roof Ventilation Grilles, Exhaust Stacks & 3 Rotating Exhaust Fans */}
      <mesh position={[0.09, 0.348, 0.032]} material={materials.rustAccent}>
        <cylinderGeometry args={[0.015, 0.019, 0.036, 10]} />
      </mesh>
      <mesh position={[0.09, 0.348, -0.032]} material={materials.rustAccent}>
        <cylinderGeometry args={[0.015, 0.019, 0.036, 10]} />
      </mesh>
      <mesh position={[0.26, 0.35, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.badgeGold}>
        <cylinderGeometry args={[0.008, 0.013, 0.048, 8]} />
      </mesh>

      {ROOF_FAN_XS.map((fx, idx) => (
        <group key={`rfan-${idx}`} position={[fx, 0.342, 0]}>
          {/* Shroud Ring */}
          <mesh material={materials.chassis} castShadow={cast}>
            <cylinderGeometry args={[0.058, 0.064, 0.02, radialSegments]} />
          </mesh>
          {/* Dark Recessed Plenum */}
          <mesh position={[0, 0.004, 0]} material={materials.glass}>
            <cylinderGeometry args={[0.048, 0.048, 0.015, radialSegments]} />
          </mesh>
          {/* Rotating Fan Blades */}
          <group
            ref={(el) => {
              fanRefs.current[idx] = el;
            }}
            position={[0, 0.01, 0]}
          >
            <mesh material={materials.wheelSteel}>
              <boxGeometry args={[0.088, 0.004, 0.014]} />
            </mesh>
            <mesh rotation={[0, Math.PI / 2, 0]} material={materials.wheelSteel}>
              <boxGeometry args={[0.088, 0.004, 0.014]} />
            </mesh>
            <mesh material={materials.badgeGold}>
              <cylinderGeometry args={[0.014, 0.014, 0.008, 8]} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Twin 4-Wheel Bogie Trucks (Çift 4 Tekerlekli Boji) */}
      {BOGIE_CENTERS.map((bx, bIdx) => (
        <group key={`bogie-${bIdx}`} position={[bx, 0, 0]}>
          {/* Bogie Sideframes & Springs */}
          {[RAIL_HALF_GAUGE + 0.018, -(RAIL_HALF_GAUGE + 0.018)].map((sz, sIdx) => (
            <group key={`bframe-${sIdx}`} position={[0, DIESEL_WHEEL_RADIUS + 0.008, sz]}>
              <mesh material={materials.chassis} castShadow={cast}>
                <boxGeometry args={[0.28, 0.032, 0.018]} />
              </mesh>
              <mesh position={[0, -0.006, 0]} material={materials.rustAccent}>
                <boxGeometry args={[0.072, 0.028, 0.022]} />
              </mesh>
              {/* Axleboxes */}
              {AXLE_LOCAL_XS.map((ax, aIdx) => (
                <mesh key={`abox-${aIdx}`} position={[ax, -0.008, 0]} material={materials.chassis}>
                  <boxGeometry args={[0.03, 0.026, 0.024]} />
                </mesh>
              ))}
            </group>
          ))}

          {/* 2 Axles (4 Wheels) per Bogie */}
          {AXLE_LOCAL_XS.map((ax, aIdx) => {
            const globalAxleIdx = bIdx * 2 + aIdx;
            return (
              <group
                key={`axle-${globalAxleIdx}`}
                ref={(el) => {
                  axleRefs.current[globalAxleIdx] = el;
                }}
                position={[ax, DIESEL_WHEEL_RADIUS, 0]}
              >
                <DieselBogieWheel
                  zOffset={RAIL_HALF_GAUGE}
                  radialSegments={radialSegments}
                  materials={materials}
                  castShadow={cast}
                />
                <DieselBogieWheel
                  zOffset={-RAIL_HALF_GAUGE}
                  radialSegments={radialSegments}
                  materials={materials}
                  castShadow={cast}
                />
              </group>
            );
          })}
        </group>
      ))}
    </group>
  );
}
