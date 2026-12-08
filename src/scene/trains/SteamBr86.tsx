import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RAIL_HALF_GAUGE } from '../contracts';
import {
  useSteamMaterials,
  type SteamMaterialPack,
  type TrainComponentProps,
  type WagonComponentProps,
} from './trainMaterials';

const DRIVE_WHEEL_RADIUS = 0.068;
const PONY_WHEEL_RADIUS = 0.042;
const TENDER_WHEEL_RADIUS = 0.044;
const CRANK_RADIUS = 0.036;
const MAIN_ROD_LENGTH = 0.25;
const DRIVE_WHEEL_XS = [-0.17, 0, 0.17] as const;

function getRadialSegments(level: 'low' | 'medium' | 'high'): number {
  if (level === 'low') return 10;
  if (level === 'medium') return 16;
  return 24;
}

function getSpokeAngles(level: 'low' | 'medium' | 'high'): number[] {
  const count = level === 'low' ? 4 : level === 'medium' ? 6 : 8;
  const angles: number[] = [];
  for (let i = 0; i < count; i++) {
    angles.push((i * Math.PI) / count);
  }
  return angles;
}

interface SpokedWheelProps {
  radius: number;
  zOffset: number;
  crankOffsetAngle: number | null;
  radialSegments: number;
  spokeAngles: readonly number[];
  materials: SteamMaterialPack;
  castShadow: boolean;
}

function SpokedWheel({
  radius,
  zOffset,
  crankOffsetAngle,
  radialSegments,
  spokeAngles,
  materials,
  castShadow,
}: SpokedWheelProps) {
  const zSign = zOffset >= 0 ? 1 : -1;
  const rimWidth = 0.018;
  const flangeRadius = radius + 0.008;

  return (
    <group position={[0, 0, zOffset]}>
      {/* Steel tread */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.rodSteel} castShadow={castShadow}>
        <cylinderGeometry args={[radius, radius, rimWidth, radialSegments]} />
      </mesh>
      {/* Inner rail flange */}
      <mesh
        position={[0, 0, -zSign * 0.009]}
        rotation={[Math.PI / 2, 0, 0]}
        material={materials.rodSteel}
      >
        <cylinderGeometry args={[flangeRadius, flangeRadius, 0.004, radialSegments]} />
      </mesh>
      {/* Red wheel center ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.trimRed}>
        <cylinderGeometry args={[radius * 0.82, radius * 0.82, 0.011, radialSegments]} />
      </mesh>
      {/* Spokes */}
      {spokeAngles.map((angle, idx) => (
        <mesh
          key={idx}
          rotation={[0, 0, angle]}
          position={[0, 0, zSign * 0.006]}
          material={materials.trimRed}
        >
          <boxGeometry args={[radius * 1.56, 0.007, 0.005]} />
        </mesh>
      ))}
      {/* Central axle hub */}
      <mesh
        position={[0, 0, zSign * 0.008]}
        rotation={[Math.PI / 2, 0, 0]}
        material={materials.brass}
      >
        <cylinderGeometry args={[radius * 0.25, radius * 0.25, 0.011, 10]} />
      </mesh>
      {/* Crankpin (quartered 90 deg between left/right sides) */}
      {crankOffsetAngle !== null && (
        <group rotation={[0, 0, crankOffsetAngle]}>
          <mesh position={[CRANK_RADIUS * 0.52, 0, zSign * 0.007]} material={materials.trimRed}>
            <boxGeometry args={[CRANK_RADIUS * 1.1, 0.016, 0.006]} />
          </mesh>
          <mesh
            position={[CRANK_RADIUS, 0, zSign * 0.014]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.rodSteel}
          >
            <cylinderGeometry args={[0.007, 0.007, 0.016, 10]} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function SteamBr86({
  tier,
  wheelAngleRef,
  throttleRef: _throttleRef,
  headlightIntensity,
  meshSegments,
}: TrainComponentProps) {
  const materials = useSteamMaterials(tier.pbrTextureSize, tier.enableNormalMaps);
  const radialSegments = getRadialSegments(meshSegments);
  const spokeAngles = useMemo(() => getSpokeAngles(meshSegments), [meshSegments]);

  const driveWheelRefs = useRef<Array<THREE.Group | null>>([null, null, null]);
  const ponyWheelRef = useRef<THREE.Group | null>(null);
  const trailWheelRef = useRef<THREE.Group | null>(null);
  const couplingRodRRef = useRef<THREE.Group | null>(null);
  const couplingRodLRef = useRef<THREE.Group | null>(null);
  const mainRodRRef = useRef<THREE.Group | null>(null);
  const mainRodLRef = useRef<THREE.Group | null>(null);
  const crossheadRRef = useRef<THREE.Group | null>(null);
  const crossheadLRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    materials.headlight.emissiveIntensity = 0.65 + headlightIntensity * 0.9;
  }, [headlightIntensity, materials]);

  useFrame(() => {
    const theta = wheelAngleRef.current;

    for (let i = 0; i < driveWheelRefs.current.length; i++) {
      const grp = driveWheelRefs.current[i];
      if (grp) grp.rotation.z = -theta;
    }

    const ponyAngle = -theta * (DRIVE_WHEEL_RADIUS / PONY_WHEEL_RADIUS);
    if (ponyWheelRef.current) ponyWheelRef.current.rotation.z = ponyAngle;
    if (trailWheelRef.current) trailWheelRef.current.rotation.z = ponyAngle;

    // Right side (+Z): crankpin starts at (CRANK_RADIUS, 0), angle = -theta
    const dxR = CRANK_RADIUS * Math.cos(theta);
    const dyR = -CRANK_RADIUS * Math.sin(theta);
    const reachR = Math.sqrt(MAIN_ROD_LENGTH * MAIN_ROD_LENGTH - dyR * dyR);
    const crossXR = dxR + reachR;
    const rodAngleR = Math.atan2(-dyR, reachR);

    if (couplingRodRRef.current) {
      couplingRodRRef.current.position.set(dxR, DRIVE_WHEEL_RADIUS + dyR, RAIL_HALF_GAUGE + 0.017);
    }
    if (crossheadRRef.current) {
      crossheadRRef.current.position.set(crossXR, DRIVE_WHEEL_RADIUS, RAIL_HALF_GAUGE + 0.024);
    }
    if (mainRodRRef.current) {
      mainRodRRef.current.position.set(dxR, DRIVE_WHEEL_RADIUS + dyR, RAIL_HALF_GAUGE + 0.024);
      mainRodRRef.current.rotation.z = rodAngleR;
    }

    // Left side (-Z): crankpin quartered 90 deg ahead -> thetaL = theta - PI/2
    const thetaL = theta - Math.PI / 2;
    const dxL = CRANK_RADIUS * Math.cos(thetaL);
    const dyL = -CRANK_RADIUS * Math.sin(thetaL);
    const reachL = Math.sqrt(MAIN_ROD_LENGTH * MAIN_ROD_LENGTH - dyL * dyL);
    const crossXL = dxL + reachL;
    const rodAngleL = Math.atan2(-dyL, reachL);

    if (couplingRodLRef.current) {
      couplingRodLRef.current.position.set(dxL, DRIVE_WHEEL_RADIUS + dyL, -(RAIL_HALF_GAUGE + 0.017));
    }
    if (crossheadLRef.current) {
      crossheadLRef.current.position.set(crossXL, DRIVE_WHEEL_RADIUS, -(RAIL_HALF_GAUGE + 0.024));
    }
    if (mainRodLRef.current) {
      mainRodLRef.current.position.set(dxL, DRIVE_WHEEL_RADIUS + dyL, -(RAIL_HALF_GAUGE + 0.024));
      mainRodLRef.current.rotation.z = rodAngleL;
    }
  });

  const cast = tier.shadows;

  return (
    <group>
      {/* Main Steel Frame & Running Gear */}
      <mesh position={[0.02, 0.095, 0]} material={materials.chassis} castShadow={cast} receiveShadow={cast}>
        <boxGeometry args={[0.96, 0.052, 0.142]} />
      </mesh>
      {/* Running Boards (left/right walkways) */}
      <mesh position={[0.04, 0.132, 0.096]} material={materials.chassis} castShadow={cast}>
        <boxGeometry args={[0.88, 0.015, 0.056]} />
      </mesh>
      <mesh position={[0.04, 0.132, -0.096]} material={materials.chassis} castShadow={cast}>
        <boxGeometry args={[0.88, 0.015, 0.056]} />
      </mesh>
      {/* Red Running Board Trim */}
      <mesh position={[0.04, 0.125, 0.125]} material={materials.trimRed}>
        <boxGeometry args={[0.88, 0.011, 0.005]} />
      </mesh>
      <mesh position={[0.04, 0.125, -0.125]} material={materials.trimRed}>
        <boxGeometry args={[0.88, 0.011, 0.005]} />
      </mesh>

      {/* Front & Rear Red Buffer Beams + Steel Buffers + Rear Coupler */}
      <mesh position={[0.495, 0.105, 0]} material={materials.trimRed} castShadow={cast}>
        <boxGeometry args={[0.032, 0.068, 0.24]} />
      </mesh>
      <mesh position={[-0.465, 0.105, 0]} material={materials.trimRed} castShadow={cast}>
        <boxGeometry args={[0.03, 0.064, 0.23]} />
      </mesh>
      <mesh position={[-0.515, 0.096, 0]} material={materials.chassis}>
        <boxGeometry args={[0.09, 0.014, 0.024]} />
      </mesh>
      {[-0.072, 0.072].map((bz, idx) => (
        <group key={`buf-${idx}`}>
          <mesh
            position={[0.525, 0.105, bz]}
            rotation={[0, 0, Math.PI / 2]}
            material={materials.rodSteel}
          >
            <cylinderGeometry args={[0.016, 0.011, 0.034, 10]} />
          </mesh>
          <mesh
            position={[-0.49, 0.105, bz]}
            rotation={[0, 0, Math.PI / 2]}
            material={materials.rodSteel}
          >
            <cylinderGeometry args={[0.014, 0.01, 0.028, 10]} />
          </mesh>
        </group>
      ))}

      {/* Front Cowcatcher (Izgaralı Kar Küreyici) */}
      <group position={[0.505, 0.052, 0]}>
        <mesh position={[0.02, 0.005, 0]} rotation={[0, 0, -0.45]} material={materials.chassis} castShadow={cast}>
          <boxGeometry args={[0.076, 0.065, 0.195]} />
        </mesh>
        <mesh position={[0.055, -0.026, 0]} material={materials.trimRed}>
          <boxGeometry args={[0.016, 0.012, 0.205]} />
        </mesh>
        {[-0.078, -0.052, -0.026, 0, 0.026, 0.052, 0.078].map((cz, idx) => (
          <mesh
            key={`cow-${idx}`}
            position={[0.048, -0.005, cz]}
            rotation={[0, 0, -0.58]}
            material={materials.rodSteel}
          >
            <boxGeometry args={[0.011, 0.074, 0.008]} />
          </mesh>
        ))}
      </group>

      {/* Boiler & Smokebox */}
      <mesh
        position={[0.13, 0.215, 0]}
        rotation={[0, 0, Math.PI / 2]}
        material={materials.boiler}
        castShadow={cast}
        receiveShadow={cast}
      >
        <cylinderGeometry args={[0.088, 0.088, 0.56, radialSegments]} />
      </mesh>
      {/* Smokebox Front Section */}
      <mesh
        position={[0.37, 0.215, 0]}
        rotation={[0, 0, Math.PI / 2]}
        material={materials.chassis}
        castShadow={cast}
      >
        <cylinderGeometry args={[0.091, 0.091, 0.115, radialSegments]} />
      </mesh>
      {/* Smokebox Convex Door & Red/Brass Medallion + Hinges */}
      <mesh
        position={[0.429, 0.215, 0]}
        rotation={[0, 0, Math.PI / 2]}
        material={materials.chassis}
      >
        <cylinderGeometry args={[0.068, 0.08, 0.018, radialSegments]} />
      </mesh>
      <mesh
        position={[0.44, 0.215, 0]}
        rotation={[0, 0, Math.PI / 2]}
        material={materials.trimRed}
      >
        <cylinderGeometry args={[0.028, 0.028, 0.009, radialSegments]} />
      </mesh>
      <mesh
        position={[0.445, 0.215, 0]}
        rotation={[0, 0, Math.PI / 2]}
        material={materials.brass}
      >
        <cylinderGeometry args={[0.015, 0.015, 0.009, 12]} />
      </mesh>
      {/* Smokebox Locking Dart */}
      <mesh position={[0.448, 0.215, 0]} material={materials.rodSteel}>
        <boxGeometry args={[0.006, 0.058, 0.006]} />
      </mesh>

      {/* Riveted Steel & Brass Boiler Bands */}
      {[-0.08, 0.03, 0.14, 0.25].map((bx, idx) => (
        <mesh
          key={`band-${idx}`}
          position={[bx, 0.215, 0]}
          rotation={[0, 0, Math.PI / 2]}
          material={idx % 2 === 0 ? materials.brass : materials.rodSteel}
        >
          <cylinderGeometry args={[0.091, 0.091, 0.012, radialSegments]} />
        </mesh>
      ))}

      {/* Steam Dome, Sand Dome & Brass Safety Whistle */}
      <mesh position={[0.16, 0.305, 0]} material={materials.boiler} castShadow={cast}>
        <cylinderGeometry args={[0.042, 0.049, 0.056, radialSegments]} />
      </mesh>
      <mesh position={[0.16, 0.334, 0]} material={materials.brass}>
        <sphereGeometry args={[0.042, radialSegments, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh position={[0.01, 0.302, 0]} material={materials.boiler} castShadow={cast}>
        <cylinderGeometry args={[0.036, 0.043, 0.046, radialSegments]} />
      </mesh>
      <mesh position={[0.01, 0.326, 0]} material={materials.brass}>
        <sphereGeometry args={[0.035, radialSegments, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh position={[-0.09, 0.315, 0.02]} material={materials.brass}>
        <cylinderGeometry args={[0.009, 0.011, 0.04, 10]} />
      </mesh>
      <mesh position={[-0.09, 0.315, -0.02]} material={materials.brass}>
        <cylinderGeometry args={[0.007, 0.009, 0.032, 10]} />
      </mesh>

      {/* Smokestack / Chimney (Baca) with Brass Crown */}
      <mesh position={[0.355, 0.338, 0]} material={materials.chassis} castShadow={cast}>
        <cylinderGeometry args={[0.033, 0.024, 0.088, radialSegments]} />
      </mesh>
      <mesh position={[0.355, 0.382, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.brass}>
        <torusGeometry args={[0.032, 0.0065, 8, radialSegments]} />
      </mesh>

      {/* Pirinç Çerçeveli Ön Far & Tampon Fenerleri (Sahte Koni Yok) */}
      <group position={[0.422, 0.308, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={materials.chassis}>
          <cylinderGeometry args={[0.023, 0.023, 0.036, 14]} />
        </mesh>
        <mesh position={[0.017, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brass}>
          <cylinderGeometry args={[0.025, 0.025, 0.009, 14]} />
        </mesh>
        <mesh position={[0.021, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.headlight}>
          <cylinderGeometry args={[0.018, 0.018, 0.006, 14]} />
        </mesh>
      </group>
      {[-0.072, 0.072].map((lz, idx) => (
        <group key={`lamp-${idx}`} position={[0.495, 0.148, lz]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={materials.chassis}>
            <cylinderGeometry args={[0.014, 0.014, 0.022, 10]} />
          </mesh>
          <mesh position={[0.01, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brass}>
            <cylinderGeometry args={[0.015, 0.015, 0.005, 10]} />
          </mesh>
          <mesh position={[0.013, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.headlight}>
            <cylinderGeometry args={[0.011, 0.011, 0.004, 10]} />
          </mesh>
        </group>
      ))}

      {/* Characteristic BR 86 Side Water Tanks + Brass Handrails */}
      {[-0.095, 0.095].map((tz, idx) => (
        <group key={`tank-${idx}`}>
          <mesh
            position={[0.07, 0.195, tz]}
            material={materials.boiler}
            castShadow={cast}
            receiveShadow={cast}
          >
            <boxGeometry args={[0.38, 0.112, 0.045]} />
          </mesh>
          <mesh position={[0.07, 0.252, tz]} material={materials.trimRed}>
            <boxGeometry args={[0.382, 0.008, 0.047]} />
          </mesh>
          {meshSegments !== 'low' && (
            <mesh
              position={[0.14, 0.262, tz > 0 ? 0.104 : -0.104]}
              rotation={[0, 0, Math.PI / 2]}
              material={materials.brass}
            >
              <cylinderGeometry args={[0.0045, 0.0045, 0.52, 8]} />
            </mesh>
          )}
        </group>
      ))}

      {/* Driver's Cab (Makinist Kabini) with Warm Firebox Glow */}
      <group position={[-0.31, 0.23, 0]}>
        <mesh material={materials.boiler} castShadow={cast} receiveShadow={cast}>
          <boxGeometry args={[0.27, 0.214, 0.222]} />
        </mesh>
        {/* Cab Arched Roof */}
        <mesh
          position={[0, 0.108, 0]}
          rotation={[0, 0, Math.PI / 2]}
          scale={[0.26, 1, 1.05]}
          material={materials.chassis}
          castShadow={cast}
        >
          <cylinderGeometry args={[0.116, 0.116, 0.3, radialSegments, 1, false, 0, Math.PI]} />
        </mesh>
        {/* Roof Ventilator Hatch */}
        <mesh position={[0, 0.145, 0]} material={materials.chassis}>
          <boxGeometry args={[0.09, 0.014, 0.11]} />
        </mesh>
        {/* Sıcak Ateş Kutusu Parıltılı Yan Kabin Pencereleri */}
        {[-0.112, 0.112].map((wz, idx) => (
          <group key={`cabw-${idx}`}>
            {/* Pirinç çerçeve */}
            <mesh position={[0.025, 0.032, wz]} material={materials.brass}>
              <boxGeometry args={[0.132, 0.074, 0.005]} />
            </mesh>
            {/* Sıcak ateş kutusu parıltısı */}
            <mesh position={[0.025, 0.032, wz * 1.012]} material={materials.fireboxGlow}>
              <boxGeometry args={[0.118, 0.062, 0.005]} />
            </mesh>
            {/* Orta pencere kayıtı */}
            <mesh position={[0.025, 0.032, wz * 1.022]} material={materials.chassis}>
              <boxGeometry args={[0.009, 0.066, 0.005]} />
            </mesh>
            {/* Yan BR 86 pirinç numara plakası */}
            <mesh position={[0.025, -0.042, wz * 1.01]} material={materials.brass}>
              <boxGeometry args={[0.096, 0.026, 0.004]} />
            </mesh>
          </group>
        ))}
        {/* Front Cab Spectacle Portholes */}
        {[-0.065, 0.065].map((pz, idx) => (
          <group key={`porthole-${idx}`} position={[0.136, 0.045, pz]}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={materials.brass}>
              <cylinderGeometry args={[0.021, 0.021, 0.006, 10]} />
            </mesh>
            <mesh position={[0.002, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.fireboxGlow}>
              <cylinderGeometry args={[0.016, 0.016, 0.005, 10]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Side Steam Cylinders & Slidebars */}
      {[RAIL_HALF_GAUGE + 0.024, -(RAIL_HALF_GAUGE + 0.024)].map((cz, idx) => (
        <group key={`cyl-${idx}`}>
          <mesh
            position={[0.37, DRIVE_WHEEL_RADIUS, cz]}
            rotation={[0, 0, Math.PI / 2]}
            material={materials.chassis}
            castShadow={cast}
          >
            <cylinderGeometry args={[0.034, 0.034, 0.135, radialSegments]} />
          </mesh>
          <mesh
            position={[0.439, DRIVE_WHEEL_RADIUS, cz]}
            rotation={[0, 0, Math.PI / 2]}
            material={materials.brass}
          >
            <cylinderGeometry args={[0.032, 0.032, 0.01, radialSegments]} />
          </mesh>
          {/* Slidebars */}
          <mesh position={[0.255, DRIVE_WHEEL_RADIUS + 0.016, cz]} material={materials.rodSteel}>
            <boxGeometry args={[0.115, 0.006, 0.008]} />
          </mesh>
          <mesh position={[0.255, DRIVE_WHEEL_RADIUS - 0.016, cz]} material={materials.rodSteel}>
            <boxGeometry args={[0.115, 0.006, 0.008]} />
          </mesh>
        </group>
      ))}

      {/* 3 Pairs of Spoked Driving Wheels */}
      {DRIVE_WHEEL_XS.map((wx, idx) => (
        <group
          key={`drv-${idx}`}
          ref={(el) => {
            driveWheelRefs.current[idx] = el;
          }}
          position={[wx, DRIVE_WHEEL_RADIUS, 0]}
        >
          <SpokedWheel
            radius={DRIVE_WHEEL_RADIUS}
            zOffset={RAIL_HALF_GAUGE}
            crankOffsetAngle={0}
            radialSegments={radialSegments}
            spokeAngles={spokeAngles}
            materials={materials}
            castShadow={cast}
          />
          <SpokedWheel
            radius={DRIVE_WHEEL_RADIUS}
            zOffset={-RAIL_HALF_GAUGE}
            crankOffsetAngle={Math.PI / 2}
            radialSegments={radialSegments}
            spokeAngles={spokeAngles}
            materials={materials}
            castShadow={cast}
          />
        </group>
      ))}

      {/* Leading Pony & Trailing Wheels */}
      <group ref={ponyWheelRef} position={[0.34, PONY_WHEEL_RADIUS, 0]}>
        <SpokedWheel
          radius={PONY_WHEEL_RADIUS}
          zOffset={RAIL_HALF_GAUGE}
          crankOffsetAngle={null}
          radialSegments={radialSegments}
          spokeAngles={spokeAngles}
          materials={materials}
          castShadow={cast}
        />
        <SpokedWheel
          radius={PONY_WHEEL_RADIUS}
          zOffset={-RAIL_HALF_GAUGE}
          crankOffsetAngle={null}
          radialSegments={radialSegments}
          spokeAngles={spokeAngles}
          materials={materials}
          castShadow={cast}
        />
      </group>
      <group ref={trailWheelRef} position={[-0.34, PONY_WHEEL_RADIUS, 0]}>
        <SpokedWheel
          radius={PONY_WHEEL_RADIUS}
          zOffset={RAIL_HALF_GAUGE}
          crankOffsetAngle={null}
          radialSegments={radialSegments}
          spokeAngles={spokeAngles}
          materials={materials}
          castShadow={cast}
        />
        <SpokedWheel
          radius={PONY_WHEEL_RADIUS}
          zOffset={-RAIL_HALF_GAUGE}
          crankOffsetAngle={null}
          radialSegments={radialSegments}
          spokeAngles={spokeAngles}
          materials={materials}
          castShadow={cast}
        />
      </group>

      {/* Coupling Rods (Right & Left) */}
      <group ref={couplingRodRRef} position={[0, DRIVE_WHEEL_RADIUS, RAIL_HALF_GAUGE + 0.017]}>
        <mesh material={materials.rodSteel}>
          <boxGeometry args={[0.365, 0.012, 0.008]} />
        </mesh>
      </group>
      <group ref={couplingRodLRef} position={[0, DRIVE_WHEEL_RADIUS, -(RAIL_HALF_GAUGE + 0.017)]}>
        <mesh material={materials.rodSteel}>
          <boxGeometry args={[0.365, 0.012, 0.008]} />
        </mesh>
      </group>

      {/* Main Connecting Rods (Ana Biyel Kolları) */}
      <group ref={mainRodRRef} position={[0, DRIVE_WHEEL_RADIUS, RAIL_HALF_GAUGE + 0.024]}>
        <mesh position={[MAIN_ROD_LENGTH * 0.5, 0, 0]} material={materials.rodSteel}>
          <boxGeometry args={[MAIN_ROD_LENGTH, 0.013, 0.007]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brass}>
          <cylinderGeometry args={[0.011, 0.011, 0.01, 10]} />
        </mesh>
      </group>
      <group ref={mainRodLRef} position={[0, DRIVE_WHEEL_RADIUS, -(RAIL_HALF_GAUGE + 0.024)]}>
        <mesh position={[MAIN_ROD_LENGTH * 0.5, 0, 0]} material={materials.rodSteel}>
          <boxGeometry args={[MAIN_ROD_LENGTH, 0.013, 0.007]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brass}>
          <cylinderGeometry args={[0.011, 0.011, 0.01, 10]} />
        </mesh>
      </group>

      {/* Piston Crossheads & Piston Rods */}
      <group ref={crossheadRRef} position={[0.25, DRIVE_WHEEL_RADIUS, RAIL_HALF_GAUGE + 0.024]}>
        <mesh material={materials.chassis}>
          <boxGeometry args={[0.032, 0.024, 0.014]} />
        </mesh>
        <mesh position={[0.075, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.rodSteel}>
          <cylinderGeometry args={[0.0055, 0.0055, 0.145, 8]} />
        </mesh>
      </group>
      <group ref={crossheadLRef} position={[0.25, DRIVE_WHEEL_RADIUS, -(RAIL_HALF_GAUGE + 0.024)]}>
        <mesh material={materials.chassis}>
          <boxGeometry args={[0.032, 0.024, 0.014]} />
        </mesh>
        <mesh position={[0.075, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.rodSteel}>
          <cylinderGeometry args={[0.0055, 0.0055, 0.145, 8]} />
        </mesh>
      </group>
    </group>
  );
}

const TENDER_AXLE_XS = [-0.27, -0.14, 0.14, 0.27] as const;

export function CoalTender({ tier, wheelAngleRef, meshSegments }: WagonComponentProps) {
  const materials = useSteamMaterials(tier.pbrTextureSize, tier.enableNormalMaps);
  const radialSegments = getRadialSegments(meshSegments);
  const spokeAngles = useMemo(() => getSpokeAngles(meshSegments), [meshSegments]);
  const axleRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);

  useFrame(() => {
    const angle = -wheelAngleRef.current * (DRIVE_WHEEL_RADIUS / TENDER_WHEEL_RADIUS);
    for (let i = 0; i < axleRefs.current.length; i++) {
      const grp = axleRefs.current[i];
      if (grp) grp.rotation.z = angle;
    }
  });

  const cast = tier.shadows;

  return (
    <group>
      {/* Tender Frame */}
      <mesh position={[0, 0.095, 0]} material={materials.chassis} castShadow={cast} receiveShadow={cast}>
        <boxGeometry args={[0.76, 0.042, 0.2]} />
      </mesh>
      {/* Front Coupler Drawbar */}
      <mesh position={[0.425, 0.096, 0]} material={materials.chassis}>
        <boxGeometry args={[0.09, 0.014, 0.024]} />
      </mesh>
      {/* Red Buffer Beams */}
      <mesh position={[0.38, 0.095, 0]} material={materials.trimRed}>
        <boxGeometry args={[0.024, 0.052, 0.22]} />
      </mesh>
      <mesh position={[-0.38, 0.095, 0]} material={materials.trimRed}>
        <boxGeometry args={[0.024, 0.052, 0.22]} />
      </mesh>
      {/* Coal Hopper Body */}
      <mesh position={[0, 0.186, 0]} material={materials.boiler} castShadow={cast} receiveShadow={cast}>
        <boxGeometry args={[0.72, 0.145, 0.212]} />
      </mesh>
      {/* Side Brass Stripe */}
      {[-0.107, 0.107].map((sz, idx) => (
        <mesh key={`tstripe-${idx}`} position={[0, 0.185, sz]} material={materials.brass}>
          <boxGeometry args={[0.68, 0.01, 0.004]} />
        </mesh>
      ))}
      {/* Flared Hopper Rim */}
      <mesh position={[0, 0.26, 0]} material={materials.trimRed}>
        <boxGeometry args={[0.74, 0.015, 0.228]} />
      </mesh>
      {/* Coal Load */}
      <mesh position={[0.02, 0.262, 0]} scale={[1.8, 0.44, 0.72]} material={materials.coal}>
        <dodecahedronGeometry args={[0.13, meshSegments === 'low' ? 0 : 1]} />
      </mesh>
      {meshSegments !== 'low' && (
        <>
          <mesh position={[-0.14, 0.268, 0.03]} material={materials.coal}>
            <dodecahedronGeometry args={[0.052, 0]} />
          </mesh>
          <mesh position={[0.15, 0.266, -0.02]} material={materials.coal}>
            <dodecahedronGeometry args={[0.054, 0]} />
          </mesh>
        </>
      )}
      {/* Rear Marker Lamps */}
      {[-0.068, 0.068].map((tz, idx) => (
        <mesh
          key={`tlight-${idx}`}
          position={[-0.392, 0.125, tz]}
          rotation={[0, 0, Math.PI / 2]}
          material={materials.taillight}
        >
          <cylinderGeometry args={[0.011, 0.011, 0.008, 8]} />
        </mesh>
      ))}
      {/* Bogie Sideframes */}
      {[-0.205, 0.205].map((bx, idx) => (
        <group key={`tbogie-${idx}`} position={[bx, 0.052, 0]}>
          <mesh position={[0, 0, RAIL_HALF_GAUGE + 0.016]} material={materials.chassis}>
            <boxGeometry args={[0.21, 0.028, 0.014]} />
          </mesh>
          <mesh position={[0, 0, -(RAIL_HALF_GAUGE + 0.016)]} material={materials.chassis}>
            <boxGeometry args={[0.21, 0.028, 0.014]} />
          </mesh>
        </group>
      ))}
      {/* 4 Tender Wheelsets */}
      {TENDER_AXLE_XS.map((ax, idx) => (
        <group
          key={`twheel-${idx}`}
          ref={(el) => {
            axleRefs.current[idx] = el;
          }}
          position={[ax, TENDER_WHEEL_RADIUS, 0]}
        >
          <SpokedWheel
            radius={TENDER_WHEEL_RADIUS}
            zOffset={RAIL_HALF_GAUGE}
            crankOffsetAngle={null}
            radialSegments={radialSegments}
            spokeAngles={spokeAngles}
            materials={materials}
            castShadow={cast}
          />
          <SpokedWheel
            radius={TENDER_WHEEL_RADIUS}
            zOffset={-RAIL_HALF_GAUGE}
            crankOffsetAngle={null}
            radialSegments={radialSegments}
            spokeAngles={spokeAngles}
            materials={materials}
            castShadow={cast}
          />
        </group>
      ))}
    </group>
  );
}
