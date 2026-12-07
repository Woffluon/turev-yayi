import { useEffect, useImperativeHandle, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const POOL_SIZE = 80;

export interface ParticleSystemHandle {
  emitBurst: (
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: string,
    speed?: number
  ) => void;
  clear: () => void;
}

export interface ParticlesProps {
  controllerRef: RefObject<ParticleSystemHandle | null>;
  lowQuality?: boolean;
}

interface ParticlePoolState {
  active: Uint8Array;
  pos: Float32Array;
  vel: Float32Array;
  life: Float32Array;
  maxLife: Float32Array;
  cursor: number;
}

/**
 * Sabit havuzlu InstancedMesh partikül sistemi; useFrame içinde yeni nesne tahsis etmez.
 */
export function Particles({ controllerRef, lowQuality = false }: ParticlesProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);

  const pool = useMemo<ParticlePoolState>(
    () => ({
      active: new Uint8Array(POOL_SIZE),
      pos: new Float32Array(POOL_SIZE * 3),
      vel: new Float32Array(POOL_SIZE * 3),
      life: new Float32Array(POOL_SIZE),
      maxLife: new Float32Array(POOL_SIZE),
      cursor: 0,
    }),
    []
  );

  const geometry = useMemo(() => new THREE.OctahedronGeometry(0.055, 0), []);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#f97316',
        emissiveIntensity: 1.4,
        roughness: 0.3,
        metalness: 0.1,
      }),
    []
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (mesh) {
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      for (let i = 0; i < POOL_SIZE; i++) {
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, tempColor.set('#f97316'));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [dummy, geometry, material, tempColor]);

  useImperativeHandle(
    controllerRef,
    () => ({
      emitBurst(x, y, z, count, colorHex, speed = 4.2) {
        const mesh = meshRef.current;
        const effectiveCount = lowQuality ? Math.max(4, Math.ceil(count * 0.5)) : count;
        tempColor.set(colorHex);

        for (let i = 0; i < effectiveCount; i++) {
          const idx = pool.cursor;
          pool.cursor = (pool.cursor + 1) % POOL_SIZE;

          pool.active[idx] = 1;
          pool.life[idx] = 0;
          pool.maxLife[idx] = 0.45 + Math.random() * 0.45;

          const p3 = idx * 3;
          pool.pos[p3] = x + (Math.random() - 0.5) * 0.12;
          pool.pos[p3 + 1] = y + (Math.random() - 0.5) * 0.12;
          pool.pos[p3 + 2] = z + (Math.random() - 0.5) * 0.12;

          const theta = Math.random() * Math.PI * 2;
          const phi = Math.random() * Math.PI * 0.75;
          const spd = speed * (0.45 + Math.random() * 0.85);
          pool.vel[p3] = Math.cos(theta) * Math.sin(phi) * spd;
          pool.vel[p3 + 1] = Math.abs(Math.cos(phi)) * spd + 1.2;
          pool.vel[p3 + 2] = Math.sin(theta) * Math.sin(phi) * spd;

          if (mesh) {
            mesh.setColorAt(idx, tempColor);
          }
        }

        if (mesh && mesh.instanceColor) {
          mesh.instanceColor.needsUpdate = true;
        }
      },

      clear() {
        const mesh = meshRef.current;
        pool.active.fill(0);
        if (!mesh) return;
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        for (let i = 0; i < POOL_SIZE; i++) {
          mesh.setMatrixAt(i, dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      },
    }),
    [dummy, lowQuality, pool, tempColor]
  );

  useFrame((_, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const dt = Math.min(rawDelta, 0.05);
    let dirty = false;

    for (let i = 0; i < POOL_SIZE; i++) {
      if (pool.active[i] === 0) continue;
      dirty = true;

      const nextLife = pool.life[i] + dt;
      if (nextLife >= pool.maxLife[i]) {
        pool.active[i] = 0;
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      pool.life[i] = nextLife;
      const p3 = i * 3;
      pool.vel[p3 + 1] -= 9.8 * dt;
      pool.pos[p3] += pool.vel[p3] * dt;
      pool.pos[p3 + 1] += pool.vel[p3 + 1] * dt;
      pool.pos[p3 + 2] += pool.vel[p3 + 2] * dt;

      const t = 1 - nextLife / pool.maxLife[i];
      dummy.position.set(pool.pos[p3], pool.pos[p3 + 1], pool.pos[p3 + 2]);
      dummy.rotation.set(nextLife * 8, nextLife * 6, 0);
      dummy.scale.setScalar(Math.max(0.01, t));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    if (dirty) {
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, POOL_SIZE]}
      frustumCulled={false}
    />
  );
}
