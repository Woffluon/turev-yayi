import { useAppStore } from '../store/useAppStore';
import {
  RAILWAY_COLORS,
  SCENE_COLORS,
  SCENE_DOMAIN,
  clampRenderY,
  type SimulationPhase,
  type TrackSample,
} from './contracts';

const GROUND_Y = -6.84;
const PLATFORM_Z = -0.78;
const AMBER_SIGNAL = '#f59e0b';

function getEndpointY(samples: readonly TrackSample[], pickFirst: boolean): number {
  if (samples.length === 0) return 0;
  const sample = pickFirst ? samples[0] : samples[samples.length - 1];
  return Number.isFinite(sample.y) ? clampRenderY(sample.y) : 0;
}

function resolveSignalColor(phase: SimulationPhase, role: 'departure' | 'arrival'): string {
  if (phase === 'finished') return RAILWAY_COLORS.signalGreen;
  if (phase === 'crashed') return RAILWAY_COLORS.signalRed;
  if (phase === 'running' || phase === 'slowmo_kink') {
    return role === 'departure' ? RAILWAY_COLORS.signalGreen : AMBER_SIGNAL;
  }
  return role === 'departure' ? RAILWAY_COLORS.signalGreen : AMBER_SIGNAL;
}

function resolveSemaphoreAngle(phase: SimulationPhase, role: 'departure' | 'arrival'): number {
  if (phase === 'finished') return 0.45;
  if (phase === 'crashed') return 0;
  if (phase === 'running') return role === 'departure' ? 0.45 : 0.22;
  return 0.2;
}

/**
 * Ray ekseninin arkasında (z = -0.78) konumlanan yan peron ve eğimli kiremit çatılı istasyon binası.
 * Tren hangi eğimle başlarsa başlasın (f'(-6) = -2 dahil) asla istasyon döşemesiyle çakışmaz.
 */
function ArchitecturalStation({ accentColor }: { accentColor: string }) {
  return (
    <group position={[0, 0, PLATFORM_Z]}>
      {/* Ana taş/beton yan peron güvertesi (ön kenar z = -0.44, raydan tam güvenli) */}
      <mesh position={[0, -0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 0.12, 0.68]} />
        <meshStandardMaterial color="#c4bfb2" roughness={0.82} metalness={0.05} />
      </mesh>
      {/* Taş peron kenar bordürü */}
      <mesh position={[0, 0.024, 0.31]} receiveShadow>
        <boxGeometry args={[2.28, 0.018, 0.06]} />
        <meshStandardMaterial color="#e5e0d5" roughness={0.74} />
      </mesh>
      {/* Sarı güvenlik şeridi */}
      <mesh position={[0, 0.035, 0.255]}>
        <boxGeometry args={[2.22, 0.008, 0.032]} />
        <meshStandardMaterial color="#eab308" roughness={0.45} metalness={0.08} />
      </mesh>
      {/* İstasyon kimlik aksan şeridi */}
      <mesh position={[0, -0.025, 0.344]}>
        <boxGeometry args={[2.24, 0.028, 0.014]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={0.4}
          roughness={0.35}
        />
      </mesh>

      {/* İstasyon Bekleme Binası (arka tarafta) */}
      <group position={[0, 0.02, -0.14]}>
        {/* Ana sıvalı taş gövde */}
        <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.38, 0.56, 0.4]} />
          <meshStandardMaterial color="#ebe4d6" roughness={0.78} metalness={0.04} />
        </mesh>
        {/* Alt taş subasman */}
        <mesh position={[0, 0.07, 0]} receiveShadow>
          <boxGeometry args={[1.42, 0.14, 0.43]} />
          <meshStandardMaterial color="#9e9788" roughness={0.86} />
        </mesh>

        {/* Eğimli Terakota Kiremit Çatı (çift eğimli beşik çatı) */}
        <mesh position={[0, 0.65, 0.14]} rotation={[0.42, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.56, 0.045, 0.36]} />
          <meshStandardMaterial color="#9c4232" roughness={0.68} metalness={0.12} />
        </mesh>
        <mesh position={[0, 0.65, -0.14]} rotation={[-0.42, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.56, 0.045, 0.36]} />
          <meshStandardMaterial color="#8c392b" roughness={0.68} metalness={0.12} />
        </mesh>
        {/* Mahya kiremiti */}
        <mesh position={[0, 0.725, 0]} castShadow>
          <boxGeometry args={[1.58, 0.042, 0.055]} />
          <meshStandardMaterial color="#7c2d22" roughness={0.65} />
        </mesh>

        {/* Peron Üstü Metal Çıkma Saçak ve Destek Sütunları */}
        <mesh position={[0, 0.46, 0.32]} rotation={[0.16, 0, 0]} castShadow>
          <boxGeometry args={[1.52, 0.026, 0.34]} />
          <meshStandardMaterial color="#475569" roughness={0.48} metalness={0.45} />
        </mesh>
        {[-0.58, 0, 0.58].map((px, idx) => (
          <mesh key={`col-${idx}`} position={[px, 0.23, 0.43]} castShadow>
            <cylinderGeometry args={[0.018, 0.022, 0.44, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.34} />
          </mesh>
        ))}

        {/* Sıcak Yanan İstasyon Pencereleri ve Kapısı */}
        {[-0.42, 0.42].map((wx, idx) => (
          <group key={`win-${idx}`} position={[wx, 0.3, 0.204]}>
            <mesh>
              <boxGeometry args={[0.24, 0.22, 0.012]} />
              <meshStandardMaterial color="#5c4033" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0, 0.006]}>
              <boxGeometry args={[0.2, 0.18, 0.008]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#f59e0b"
                emissiveIntensity={0.65}
                roughness={0.22}
              />
            </mesh>
          </group>
        ))}
        {/* Giriş kapısı */}
        <mesh position={[0, 0.2, 0.204]}>
          <boxGeometry args={[0.2, 0.36, 0.014]} />
          <meshStandardMaterial color="#5c4033" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.27, 0.212]}>
          <boxGeometry args={[0.13, 0.13, 0.008]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#f59e0b"
            emissiveIntensity={0.55}
            roughness={0.22}
          />
        </mesh>
        {/* İstasyon saati */}
        <mesh position={[0, 0.54, 0.21]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.018, 16]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.54, 0.22]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.048, 0.048, 0.008, 16]} />
          <meshStandardMaterial
            color="#fffbeb"
            emissive="#fef3c7"
            emissiveIntensity={0.45}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Ahşap Bekleme Bankları */}
      {[-0.86, 0.86].map((bx, idx) => (
        <group key={`bench-${idx}`} position={[bx, 0.06, 0.14]}>
          <mesh castShadow>
            <boxGeometry args={[0.34, 0.032, 0.11]} />
            <meshStandardMaterial color="#6b4a35" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.055, -0.045]} castShadow>
            <boxGeometry args={[0.34, 0.07, 0.022]} />
            <meshStandardMaterial color="#6b4a35" roughness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Sıcak Yanan Klasik Peron Fenerleri */}
      {[-0.98, 0.98].map((lx, idx) => (
        <group key={`lantern-${idx}`} position={[lx, 0.02, 0.2]}>
          <mesh position={[0, 0.34, 0]} castShadow>
            <cylinderGeometry args={[0.015, 0.022, 0.68, 8]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
          </mesh>
          {/* Fener başlığı */}
          <mesh position={[0, 0.71, 0]}>
            <sphereGeometry args={[0.045, 10, 10]} />
            <meshStandardMaterial
              color="#fffbeb"
              emissive="#fbbf24"
              emissiveIntensity={1.5}
              roughness={0.15}
            />
          </mesh>
          <mesh position={[0, 0.76, 0]}>
            <coneGeometry args={[0.062, 0.045, 8]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.32} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function SemaphoreSignal({
  phase,
  role,
  offsetX,
}: {
  phase: SimulationPhase;
  role: 'departure' | 'arrival';
  offsetX: number;
}) {
  const signalColor = resolveSignalColor(phase, role);
  const armAngle = resolveSemaphoreAngle(phase, role);

  return (
    <group position={[offsetX, 0, -0.44]}>
      {/* Taş/beton kaide */}
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <boxGeometry args={[0.16, 0.1, 0.16]} />
        <meshStandardMaterial color="#9e9788" roughness={0.85} />
      </mesh>
      {/* Çelik kafes direk */}
      <mesh position={[0, 0.58, 0]} castShadow>
        <cylinderGeometry args={[0.02, 0.028, 1.06, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.72} roughness={0.32} />
      </mesh>
      {/* Sinyal fener yuvası */}
      <mesh position={[0, 0.99, 0.03]}>
        <boxGeometry args={[0.095, 0.14, 0.076]} />
        <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.38} />
      </mesh>
      {/* Durum lambası */}
      <mesh position={[0, 0.99, 0.072]}>
        <sphereGeometry args={[0.032, 10, 10]} />
        <meshStandardMaterial
          color={signalColor}
          emissive={signalColor}
          emissiveIntensity={1.7}
          roughness={0.18}
        />
      </mesh>
      {/* Hareketli mekanik semafor kolu */}
      <group position={[0, 0.9, 0.02]} rotation={[0, 0, armAngle]}>
        <mesh position={[0.17, 0, 0]} castShadow>
          <boxGeometry args={[0.34, 0.052, 0.015]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.42} />
        </mesh>
        <mesh position={[0.26, 0, 0.009]}>
          <boxGeometry args={[0.065, 0.052, 0.006]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.38} />
        </mesh>
      </group>
    </group>
  );
}

function WaterTower({ offsetX }: { offsetX: number }) {
  return (
    <group position={[offsetX, 0, -1.24]}>
      {/* 4 çelik ayak */}
      {[
        [-0.13, -0.13],
        [0.13, -0.13],
        [-0.13, 0.13],
        [0.13, 0.13],
      ].map(([lx, lz], idx) => (
        <mesh key={`wt-leg-${idx}`} position={[lx, 0.28, lz]} castShadow>
          <cylinderGeometry args={[0.018, 0.022, 0.56, 6]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.36} />
        </mesh>
      ))}
      {/* Ara kuşak */}
      <mesh position={[0, 0.28, 0]}>
        <boxGeometry args={[0.28, 0.028, 0.28]} />
        <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.36} />
      </mesh>
      {/* Ahşap fıçı su tankı */}
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.24, 0.42, 14]} />
        <meshStandardMaterial color="#73533d" roughness={0.78} metalness={0.08} />
      </mesh>
      {/* Çelik çemberler */}
      <mesh position={[0, 0.62, 0]}>
        <cylinderGeometry args={[0.246, 0.246, 0.022, 14]} />
        <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.82, 0]}>
        <cylinderGeometry args={[0.246, 0.246, 0.022, 14]} />
        <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.28} />
      </mesh>
      {/* Konik kiremit/arduvaz çatı */}
      <mesh position={[0, 1.03, 0]} castShadow>
        <coneGeometry args={[0.29, 0.22, 14]} />
        <meshStandardMaterial color="#5b4c47" roughness={0.65} metalness={0.25} />
      </mesh>
      {/* Su dolum borusu */}
      <mesh position={[0, 0.6, 0.29]} rotation={[Math.PI / 3, 0, 0]}>
        <cylinderGeometry args={[0.02, 0.024, 0.3, 8]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.28} />
      </mesh>
    </group>
  );
}

/**
 * Çirkin ince siyah merdivenler yerine kemerli taş/beton viyadük ayakları.
 * İstasyon peronunu vadi zeminine (GROUND_Y) mimari bir ağırlıkla bağlar.
 */
function ArchedStoneViaductPier({ topY }: { topY: number }) {
  const capY = topY - 0.1;
  const height = Math.max(0.32, capY - GROUND_Y);
  const midY = GROUND_Y + height * 0.5;
  const showArch = height > 1.5;
  const corniceCount = Math.max(0, Math.min(3, Math.floor(height / 2.6)));

  return (
    <group position={[0, 0, PLATFORM_Z]}>
      {/* Üst taş başlık kirişi */}
      <mesh position={[0, capY, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.16, 0.18, 0.58]} />
        <meshStandardMaterial color="#b4ad9f" roughness={0.82} metalness={0.05} />
      </mesh>

      {/* İki masif taş/beton yan kolon */}
      <mesh position={[-0.74, midY, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, height, 0.5]} />
        <meshStandardMaterial color="#aba496" roughness={0.86} metalness={0.04} />
      </mesh>
      <mesh position={[0.74, midY, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, height, 0.5]} />
        <meshStandardMaterial color="#aba496" roughness={0.86} metalness={0.04} />
      </mesh>

      {/* Üst taş kemer */}
      {showArch && (
        <>
          <mesh position={[0, capY - 0.52, 0]} rotation={[0, 0, 0]} castShadow receiveShadow>
            <torusGeometry args={[0.53, 0.13, 8, 18, Math.PI]} />
            <meshStandardMaterial color="#9e9788" roughness={0.84} metalness={0.05} />
          </mesh>
          <mesh position={[0, capY - 0.22, 0]} receiveShadow>
            <boxGeometry args={[1.24, 0.24, 0.44]} />
            <meshStandardMaterial color="#b4ad9f" roughness={0.84} metalness={0.04} />
          </mesh>
        </>
      )}

      {/* Kademeli yatay taş korniş kuşakları */}
      {Array.from({ length: corniceCount }, (_, idx) => {
        const y = GROUND_Y + ((idx + 1) * height) / (corniceCount + 1.15);
        return (
          <group key={`cornice-${idx}`} position={[0, y, 0]}>
            <mesh position={[-0.74, 0, 0]} receiveShadow>
              <boxGeometry args={[0.5, 0.12, 0.56]} />
              <meshStandardMaterial color="#969083" roughness={0.86} />
            </mesh>
            <mesh position={[0.74, 0, 0]} receiveShadow>
              <boxGeometry args={[0.5, 0.12, 0.56]} />
              <meshStandardMaterial color="#969083" roughness={0.86} />
            </mesh>
          </group>
        );
      })}

      {/* Geniş beton/taş temel pabucu */}
      <mesh position={[0, GROUND_Y + 0.14, 0]} receiveShadow>
        <boxGeometry args={[2.38, 0.28, 0.72]} />
        <meshStandardMaterial color="#8c867a" roughness={0.9} metalness={0.04} />
      </mesh>
    </group>
  );
}

export function StationProps() {
  const analysis = useAppStore((s) => s.analysis);
  const activeTab = useAppStore((s) => s.activeTab);
  const aytTested = useAppStore((s) => s.aytState.tested);
  const simulationPhase = useAppStore((s) => s.simulationPhase);

  const hideRightArm = activeTab === 'ayt' && !aytTested;
  const departureY = getEndpointY(analysis.leftSamples, true);
  const arrivalY = hideRightArm ? 0 : getEndpointY(analysis.rightSamples, false);
  const arrivalAccent =
    simulationPhase === 'finished'
      ? RAILWAY_COLORS.signalGreen
      : simulationPhase === 'crashed'
        ? RAILWAY_COLORS.signalRed
        : SCENE_COLORS.accent;

  return (
    <group>
      {/* Kalkış İstasyonu (x = -6, yan peron z = -0.78) */}
      <group position={[SCENE_DOMAIN.xMin, 0, 0]}>
        <group position={[0, departureY - 0.04, 0]}>
          <ArchitecturalStation accentColor={SCENE_COLORS.accent} />
          <SemaphoreSignal phase={simulationPhase} role="departure" offsetX={0.92} />
          <WaterTower offsetX={-1.08} />
        </group>
        <ArchedStoneViaductPier topY={departureY - 0.04} />
      </group>

      {/* Varış İstasyonu (x = +6, yan peron z = -0.78) */}
      <group position={[SCENE_DOMAIN.xMax, 0, 0]} visible={!hideRightArm}>
        <group position={[0, arrivalY - 0.04, 0]}>
          <ArchitecturalStation accentColor={arrivalAccent} />
          <SemaphoreSignal phase={simulationPhase} role="arrival" offsetX={-0.92} />
          <WaterTower offsetX={1.08} />
        </group>
        <ArchedStoneViaductPier topY={arrivalY - 0.04} />
      </group>
    </group>
  );
}
