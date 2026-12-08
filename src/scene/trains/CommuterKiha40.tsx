import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RAIL_HALF_GAUGE } from '../contracts';
import {
  useCommuterMaterials,
  type CommuterMaterialPack,
  type TrainComponentProps,
  type WagonComponentProps,
} from './trainMaterials';

const REFERENCE_WHEEL_RADIUS = 0.068;
const COMMUTER_WHEEL_RADIUS = 0.044;
const LOCO_BOGIE_CENTERS = [-0.31, 0.31] as const;
const COACH_BOGIE_CENTERS = [-0.26, 0.26] as const;
const AXLE_LOCAL_XS = [-0.092, 0.092] as const;
const LOCO_WINDOW_XS = [-0.32, -0.17, -0.02, 0.13, 0.28] as const;
const COACH_WINDOW_XS = [-0.31, -0.185, -0.06, 0.06, 0.185, 0.31] as const;

function getRadialSegments(level: 'low' | 'medium' | 'high'): number {
  if (level === 'low') return 10;
  if (level === 'medium') return 16;
  return 22;
}

interface CommuterWheelProps {
  zOffset: number;
  radialSegments: number;
  materials: CommuterMaterialPack;
  castShadow: boolean;
}

function CommuterWheel({
  zOffset,
  radialSegments,
  materials,
  castShadow,
}: CommuterWheelProps) {
  const zSign = zOffset >= 0 ? 1 : -1;
  return (
    <group position={[0, 0, zOffset]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.wheelSteel} castShadow={castShadow}>
        <cylinderGeometry args={[COMMUTER_WHEEL_RADIUS, COMMUTER_WHEEL_RADIUS, 0.016, radialSegments]} />
      </mesh>
      <mesh
        position={[0, 0, -zSign * 0.007]}
        rotation={[Math.PI / 2, 0, 0]}
        material={materials.wheelSteel}
      >
        <cylinderGeometry
          args={[
            COMMUTER_WHEEL_RADIUS + 0.006,
            COMMUTER_WHEEL_RADIUS + 0.006,
            0.004,
            radialSegments,
          ]}
        />
      </mesh>
      <mesh
        position={[0, 0, zSign * 0.005]}
        rotation={[Math.PI / 2, 0, 0]}
        material={materials.chassis}
      >
        <cylinderGeometry args={[0.02, 0.02, 0.009, 10]} />
      </mesh>
    </group>
  );
}

interface RoofHvacUnitProps {
  x: number;
  y: number;
  materials: CommuterMaterialPack;
  castShadow: boolean;
  detailed: boolean;
}

function RoofHvacUnit({ x, y, materials, castShadow, detailed }: RoofHvacUnitProps) {
  return (
    <group position={[x, y, 0]}>
      <mesh material={materials.roof} castShadow={castShadow}>
        <boxGeometry args={[0.2, 0.032, 0.142]} />
      </mesh>
      <mesh position={[0, 0.016, 0]} material={materials.chassis}>
        <boxGeometry args={[0.16, 0.006, 0.106]} />
      </mesh>
      {detailed && (
        <>
          <mesh position={[-0.045, 0.017, 0]} material={materials.glass}>
            <cylinderGeometry args={[0.028, 0.028, 0.006, 12]} />
          </mesh>
          <mesh position={[0.045, 0.017, 0]} material={materials.glass}>
            <cylinderGeometry args={[0.028, 0.028, 0.006, 12]} />
          </mesh>
        </>
      )}
    </group>
  );
}

export function CommuterKiha40({
  tier,
  wheelAngleRef,
  throttleRef: _throttleRef,
  headlightIntensity,
  meshSegments,
}: TrainComponentProps) {
  const materials = useCommuterMaterials(tier.pbrTextureSize, tier.enableNormalMaps);
  const radialSegments = getRadialSegments(meshSegments);
  const axleRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);

  useEffect(() => {
    materials.headlight.emissiveIntensity = 0.65 + headlightIntensity * 0.9;
  }, [headlightIntensity, materials]);

  useFrame(() => {
    const angle = -wheelAngleRef.current * (REFERENCE_WHEEL_RADIUS / COMMUTER_WHEEL_RADIUS);
    for (let i = 0; i < axleRefs.current.length; i++) {
      const grp = axleRefs.current[i];
      if (grp) grp.rotation.z = angle;
    }
  });

  const cast = tier.shadows;
  const detailed = meshSegments !== 'low';

  return (
    <group>
      {/* Underframe & Equipment Boxes */}
      <mesh position={[0, 0.094, 0]} material={materials.chassis} castShadow={cast} receiveShadow={cast}>
        <boxGeometry args={[1.05, 0.032, 0.2]} />
      </mesh>
      <mesh position={[0, 0.066, 0]} material={materials.chassis} castShadow={cast}>
        <boxGeometry args={[0.28, 0.04, 0.16]} />
      </mesh>

      {/* Two-Tone Terracotta Lower Body & Upper Header + Warm Cream Window Band */}
      <mesh position={[0, 0.145, 0]} material={materials.body} castShadow={cast} receiveShadow={cast}>
        <boxGeometry args={[1.06, 0.085, 0.218]} />
      </mesh>
      <mesh position={[0, 0.23, 0]} material={materials.creamPanel} castShadow={cast} receiveShadow={cast}>
        <boxGeometry args={[1.056, 0.086, 0.214]} />
      </mesh>
      <mesh position={[0, 0.296, 0]} material={materials.body} castShadow={cast}>
        <boxGeometry args={[1.06, 0.048, 0.218]} />
      </mesh>
      {/* Arched Light-Gray Roof */}
      <mesh
        position={[0, 0.32, 0]}
        rotation={[0, 0, Math.PI / 2]}
        scale={[0.2, 1, 1]}
        material={materials.roof}
        castShadow={cast}
      >
        <cylinderGeometry args={[0.109, 0.109, 1.06, radialSegments, 1, false, 0, Math.PI]} />
      </mesh>

      {/* Front & Rear Gangway Passage Doors (Ön/Arka Kapı Geçidi) */}
      {[0.532, -0.532].map((fx, endIdx) => {
        const xSign = fx >= 0 ? 1 : -1;
        return (
          <group key={`end-${endIdx}`} position={[fx, 0, 0]}>
            {/* Rubber Gangway Bellows Frame */}
            <mesh position={[xSign * 0.008, 0.215, 0]} material={materials.gangwayRubber}>
              <boxGeometry args={[0.022, 0.175, 0.072]} />
            </mesh>
            {/* Gangway Door Recessed Glass */}
            <mesh position={[xSign * 0.02, 0.235, 0]} material={materials.cabinGlowGlass}>
              <boxGeometry args={[0.005, 0.068, 0.036]} />
            </mesh>
            {/* Flanking Panoramic Cab Windshields */}
            {[-0.07, 0.07].map((wz, wIdx) => (
              <mesh key={`cw-${wIdx}`} position={[0, 0.236, wz]} material={materials.glass}>
                <boxGeometry args={[0.008, 0.068, 0.048]} />
              </mesh>
            ))}
            {/* Front Skirt / Snowplow Apron */}
            <mesh position={[xSign * 0.006, 0.074, 0]} material={materials.chassis}>
              <boxGeometry args={[0.02, 0.036, 0.205]} />
            </mesh>
          </group>
        );
      })}

      {/* Front LED Route / Destination Sign ("TÜREV" Hat Tabelası) */}
      <group position={[0.534, 0.296, 0]}>
        <mesh material={materials.gangwayRubber}>
          <boxGeometry args={[0.012, 0.028, 0.104]} />
        </mesh>
        <mesh position={[0.007, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.ledSign}>
          <planeGeometry args={[0.094, 0.021]} />
        </mesh>
      </group>

      {/* Krom Çerçeveli Ön Far Mercekleri + Üst İşaret Lambası (Sahte Koni Yok) */}
      {[-0.068, 0.068].map((lz, idx) => (
        <group key={`khead-${idx}`} position={[0.532, 0.145, lz]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={materials.chrome}>
            <cylinderGeometry args={[0.015, 0.015, 0.012, 12]} />
          </mesh>
          <mesh position={[0.006, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.headlight}>
            <cylinderGeometry args={[0.011, 0.011, 0.005, 12]} />
          </mesh>
        </group>
      ))}
      <group position={[0.532, 0.324, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={materials.chrome}>
          <cylinderGeometry args={[0.012, 0.012, 0.012, 10]} />
        </mesh>
        <mesh position={[0.005, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.headlight}>
          <cylinderGeometry args={[0.009, 0.009, 0.005, 10]} />
        </mesh>
      </group>

      {/* Recessed Side Cab/Passenger Windows (Sıcak Kabin İç Işıklı), Sliding Doors & Side "TÜREV" Board */}
      {[-0.109, 0.109].map((sz, sideIdx) => {
        const sSign = sz >= 0 ? 1 : -1;
        return (
          <group key={`kside-${sideIdx}`}>
            {/* Cab side window */}
            <mesh position={[0.45, 0.236, sz]} material={materials.glass}>
              <boxGeometry args={[0.064, 0.064, 0.006]} />
            </mesh>
            {/* Vestibule Passenger Doors (front & rear) */}
            {[0.38, -0.43].map((dx, dIdx) => (
              <group key={`door-${dIdx}`} position={[dx, 0.206, sz]}>
                <mesh material={materials.chassis}>
                  <boxGeometry args={[0.068, 0.175, 0.005]} />
                </mesh>
                <mesh position={[0, 0.032, sSign * 0.002]} material={materials.cabinGlowGlass}>
                  <boxGeometry args={[0.044, 0.062, 0.005]} />
                </mesh>
              </group>
            ))}
            {/* 5 Recessed Passenger Windows with Warm Cabin Glow */}
            {LOCO_WINDOW_XS.map((wx, wIdx) => (
              <group key={`win-${wIdx}`} position={[wx, 0.234, sz]}>
                <mesh material={materials.chrome}>
                  <boxGeometry args={[0.098, 0.07, 0.004]} />
                </mesh>
                <mesh position={[0, 0, sSign * 0.002]} material={materials.cabinGlowGlass}>
                  <boxGeometry args={[0.088, 0.058, 0.005]} />
                </mesh>
              </group>
            ))}
            {/* Side "TÜREV" LED Destination Strip */}
            <mesh
              position={[0.06, 0.165, sz + sSign * 0.003]}
              rotation={[0, sSign > 0 ? 0 : Math.PI, 0]}
              material={materials.ledSign}
            >
              <planeGeometry args={[0.082, 0.022]} />
            </mesh>
          </group>
        );
      })}

      {/* Rooftop HVAC Units & Exhaust Stack */}
      <RoofHvacUnit x={0.2} y={0.346} materials={materials} castShadow={cast} detailed={detailed} />
      <RoofHvacUnit x={-0.2} y={0.346} materials={materials} castShadow={cast} detailed={detailed} />
      <mesh position={[0, 0.348, 0.035]} material={materials.chassis}>
        <cylinderGeometry args={[0.011, 0.013, 0.032, 8]} />
      </mesh>

      {/* Twin Bogies */}
      {LOCO_BOGIE_CENTERS.map((bx, bIdx) => (
        <group key={`kbogie-${bIdx}`} position={[bx, 0, 0]}>
          {[RAIL_HALF_GAUGE + 0.016, -(RAIL_HALF_GAUGE + 0.016)].map((sz, sIdx) => (
            <mesh
              key={`kbf-${sIdx}`}
              position={[0, COMMUTER_WHEEL_RADIUS + 0.008, sz]}
              material={materials.chassis}
              castShadow={cast}
            >
              <boxGeometry args={[0.24, 0.028, 0.015]} />
            </mesh>
          ))}
          {AXLE_LOCAL_XS.map((ax, aIdx) => {
            const globalIdx = bIdx * 2 + aIdx;
            return (
              <group
                key={`kaxle-${globalIdx}`}
                ref={(el) => {
                  axleRefs.current[globalIdx] = el;
                }}
                position={[ax, COMMUTER_WHEEL_RADIUS, 0]}
              >
                <CommuterWheel
                  zOffset={RAIL_HALF_GAUGE}
                  radialSegments={radialSegments}
                  materials={materials}
                  castShadow={cast}
                />
                <CommuterWheel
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

export function CommuterCoach({ tier, wheelAngleRef, meshSegments }: WagonComponentProps) {
  const materials = useCommuterMaterials(tier.pbrTextureSize, tier.enableNormalMaps);
  const radialSegments = getRadialSegments(meshSegments);
  const axleRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);

  useFrame(() => {
    const angle = -wheelAngleRef.current * (REFERENCE_WHEEL_RADIUS / COMMUTER_WHEEL_RADIUS);
    for (let i = 0; i < axleRefs.current.length; i++) {
      const grp = axleRefs.current[i];
      if (grp) grp.rotation.z = angle;
    }
  });

  const cast = tier.shadows;
  const detailed = meshSegments !== 'low';

  return (
    <group>
      {/* Coach Underframe */}
      <mesh position={[0, 0.094, 0]} material={materials.chassis} castShadow={cast} receiveShadow={cast}>
        <boxGeometry args={[0.92, 0.032, 0.198]} />
      </mesh>
      <mesh position={[0, 0.068, 0]} material={materials.chassis}>
        <boxGeometry args={[0.24, 0.036, 0.15]} />
      </mesh>

      {/* Matching Two-Tone Coach Body */}
      <mesh position={[0, 0.145, 0]} material={materials.body} castShadow={cast} receiveShadow={cast}>
        <boxGeometry args={[0.93, 0.085, 0.216]} />
      </mesh>
      <mesh position={[0, 0.23, 0]} material={materials.creamPanel} castShadow={cast} receiveShadow={cast}>
        <boxGeometry args={[0.926, 0.086, 0.212]} />
      </mesh>
      <mesh position={[0, 0.296, 0]} material={materials.body} castShadow={cast}>
        <boxGeometry args={[0.93, 0.048, 0.216]} />
      </mesh>
      <mesh
        position={[0, 0.32, 0]}
        rotation={[0, 0, Math.PI / 2]}
        scale={[0.2, 1, 1]}
        material={materials.roof}
        castShadow={cast}
      >
        <cylinderGeometry args={[0.108, 0.108, 0.93, radialSegments, 1, false, 0, Math.PI]} />
      </mesh>

      {/* Front & Rear Rubber Gangways + Rear Tail Lights */}
      {[0.468, -0.468].map((fx, idx) => (
        <mesh
          key={`cgang-${idx}`}
          position={[fx, 0.215, 0]}
          material={materials.gangwayRubber}
        >
          <boxGeometry args={[0.024, 0.172, 0.072]} />
        </mesh>
      ))}
      {[-0.068, 0.068].map((tz, idx) => (
        <mesh
          key={`ctail-${idx}`}
          position={[-0.468, 0.145, tz]}
          rotation={[0, 0, Math.PI / 2]}
          material={materials.taillight}
        >
          <cylinderGeometry args={[0.011, 0.011, 0.008, 8]} />
        </mesh>
      ))}

      {/* Side Passenger Windows (Sıcak Kabin İç Işıklı) & Doors */}
      {[-0.108, 0.108].map((sz, sideIdx) => {
        const sSign = sz >= 0 ? 1 : -1;
        return (
          <group key={`cside-${sideIdx}`}>
            {[0.4, -0.4].map((dx, dIdx) => (
              <group key={`cdoor-${dIdx}`} position={[dx, 0.206, sz]}>
                <mesh material={materials.chassis}>
                  <boxGeometry args={[0.062, 0.175, 0.005]} />
                </mesh>
                <mesh position={[0, 0.032, sSign * 0.002]} material={materials.cabinGlowGlass}>
                  <boxGeometry args={[0.04, 0.062, 0.005]} />
                </mesh>
              </group>
            ))}
            {COACH_WINDOW_XS.map((wx, wIdx) => (
              <group key={`cwin-${wIdx}`} position={[wx, 0.234, sz]}>
                <mesh material={materials.chrome}>
                  <boxGeometry args={[0.092, 0.07, 0.004]} />
                </mesh>
                <mesh position={[0, 0, sSign * 0.002]} material={materials.cabinGlowGlass}>
                  <boxGeometry args={[0.082, 0.058, 0.005]} />
                </mesh>
              </group>
            ))}
          </group>
        );
      })}

      {/* Rooftop HVAC Units */}
      <RoofHvacUnit x={0.18} y={0.346} materials={materials} castShadow={cast} detailed={detailed} />
      <RoofHvacUnit x={-0.18} y={0.346} materials={materials} castShadow={cast} detailed={detailed} />

      {/* Twin Coach Bogies */}
      {COACH_BOGIE_CENTERS.map((bx, bIdx) => (
        <group key={`cbogie-${bIdx}`} position={[bx, 0, 0]}>
          {[RAIL_HALF_GAUGE + 0.016, -(RAIL_HALF_GAUGE + 0.016)].map((sz, sIdx) => (
            <mesh
              key={`cbf-${sIdx}`}
              position={[0, COMMUTER_WHEEL_RADIUS + 0.008, sz]}
              material={materials.chassis}
              castShadow={cast}
            >
              <boxGeometry args={[0.24, 0.028, 0.015]} />
            </mesh>
          ))}
          {AXLE_LOCAL_XS.map((ax, aIdx) => {
            const globalIdx = bIdx * 2 + aIdx;
            return (
              <group
                key={`caxle-${globalIdx}`}
                ref={(el) => {
                  axleRefs.current[globalIdx] = el;
                }}
                position={[ax, COMMUTER_WHEEL_RADIUS, 0]}
              >
                <CommuterWheel
                  zOffset={RAIL_HALF_GAUGE}
                  radialSegments={radialSegments}
                  materials={materials}
                  castShadow={cast}
                />
                <CommuterWheel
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
