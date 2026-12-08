import { useEffect, useMemo, type RefObject } from 'react';
import * as THREE from 'three';
import type { QualityProfile } from '../../types/contracts';
import {
  createBrushedMetalTextures,
  createPaintedSteelTextures,
  type PbrTextureSize,
  type TextureMapBundle,
} from '../pbrTextures';

export type PbrSizeSetting = QualityProfile['pbrTextureSize'];

export interface TrainComponentProps {
  tier: QualityProfile;
  wheelAngleRef: RefObject<number>;
  throttleRef: RefObject<number>;
  headlightIntensity: number;
  meshSegments: 'low' | 'medium' | 'high';
}

export interface WagonComponentProps {
  tier: QualityProfile;
  wheelAngleRef: RefObject<number>;
  meshSegments: 'low' | 'medium' | 'high';
}

export interface SteamMaterialPack {
  boiler: THREE.MeshStandardMaterial;
  chassis: THREE.MeshStandardMaterial;
  trimRed: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  rodSteel: THREE.MeshStandardMaterial;
  coal: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  fireboxGlow: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  taillight: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export interface DieselMaterialPack {
  body: THREE.MeshStandardMaterial;
  creamAccent: THREE.MeshStandardMaterial;
  chassis: THREE.MeshStandardMaterial;
  rustAccent: THREE.MeshStandardMaterial;
  badgeGold: THREE.MeshStandardMaterial;
  wheelSteel: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  cabWarmGlass: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  taillight: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export interface CommuterMaterialPack {
  body: THREE.MeshStandardMaterial;
  creamPanel: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  chassis: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  gangwayRubber: THREE.MeshStandardMaterial;
  wheelSteel: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  cabinGlowGlass: THREE.MeshStandardMaterial;
  ledSign: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  taillight: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function toPbrSize(size: PbrSizeSetting): PbrTextureSize | null {
  if (size === 128 || size === 256) return size;
  return null;
}

function makeTexturedStandardMaterial(
  bundle: TextureMapBundle | null,
  fallbackHex: string,
  metalness: number,
  fallbackRoughness: number
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: bundle ? '#ffffff' : fallbackHex,
    map: bundle ? bundle.map : null,
    normalMap: bundle ? bundle.normalMap : null,
    roughnessMap: bundle ? bundle.roughnessMap : null,
    metalness,
    roughness: bundle?.roughnessMap ? 1.0 : fallbackRoughness,
  });
}

function createRouteSignTexture(text: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.fillStyle = '#fde68a';
  ctx.font = '700 34px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function disposePackResources(
  bundles: Array<TextureMapBundle | null>,
  materials: THREE.Material[],
  extraTextures: Array<THREE.Texture | null> = []
): void {
  for (let i = 0; i < bundles.length; i++) {
    bundles[i]?.dispose();
  }
  for (let i = 0; i < extraTextures.length; i++) {
    extraTextures[i]?.dispose();
  }
  for (let i = 0; i < materials.length; i++) {
    materials[i].dispose();
  }
}

export function createSteamMaterialPack(
  pbrTextureSize: PbrSizeSetting,
  enableNormalMaps: boolean
): SteamMaterialPack {
  const texSize = toPbrSize(pbrTextureSize);
  const boilerBundle = texSize
    ? createPaintedSteelTextures('#1c2026', '#2b313b', texSize, enableNormalMaps, 0.34)
    : null;
  const chassisBundle = texSize
    ? createBrushedMetalTextures('#181c22', texSize, enableNormalMaps, 0.38)
    : null;
  const redBundle = texSize
    ? createPaintedSteelTextures('#b82323', '#8f1a1a', texSize, enableNormalMaps, 0.16)
    : null;
  const brassBundle = texSize
    ? createBrushedMetalTextures('#e0a938', texSize, enableNormalMaps, 0.08)
    : null;
  const rodBundle = texSize
    ? createBrushedMetalTextures('#dbe4ee', texSize, enableNormalMaps, 0.1)
    : null;

  const boiler = makeTexturedStandardMaterial(boilerBundle, '#1c2026', 0.52, 0.46);
  const chassis = makeTexturedStandardMaterial(chassisBundle, '#181c22', 0.68, 0.44);
  const trimRed = makeTexturedStandardMaterial(redBundle, '#b82323', 0.32, 0.38);
  const brass = makeTexturedStandardMaterial(brassBundle, '#e0a938', 0.9, 0.2);
  const rodSteel = makeTexturedStandardMaterial(rodBundle, '#dbe4ee', 0.88, 0.22);
  const coal = new THREE.MeshStandardMaterial({
    color: '#111419',
    roughness: 0.92,
    metalness: 0.08,
  });
  const glass = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.14,
    metalness: 0.78,
  });
  const fireboxGlow = new THREE.MeshStandardMaterial({
    color: '#fb923c',
    emissive: '#f97316',
    emissiveIntensity: 1.35,
    roughness: 0.25,
    metalness: 0.1,
  });
  const headlight = new THREE.MeshStandardMaterial({
    color: '#fffbeb',
    emissive: '#fde68a',
    emissiveIntensity: 1.4,
    roughness: 0.1,
    metalness: 0.08,
  });
  const taillight = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#dc2626',
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.1,
  });

  const bundles = [boilerBundle, chassisBundle, redBundle, brassBundle, rodBundle];
  const materials = [
    boiler,
    chassis,
    trimRed,
    brass,
    rodSteel,
    coal,
    glass,
    fireboxGlow,
    headlight,
    taillight,
  ];

  return {
    boiler,
    chassis,
    trimRed,
    brass,
    rodSteel,
    coal,
    glass,
    fireboxGlow,
    headlight,
    taillight,
    dispose() {
      disposePackResources(bundles, materials);
    },
  };
}

export function createDieselMaterialPack(
  pbrTextureSize: PbrSizeSetting,
  enableNormalMaps: boolean
): DieselMaterialPack {
  const texSize = toPbrSize(pbrTextureSize);
  const bodyBundle = texSize
    ? createPaintedSteelTextures('#445c38', '#ede2c6', texSize, enableNormalMaps, 0.36)
    : null;
  const creamBundle = texSize
    ? createPaintedSteelTextures('#ede2c6', '#445c38', texSize, enableNormalMaps, 0.22)
    : null;
  const chassisBundle = texSize
    ? createBrushedMetalTextures('#262422', texSize, enableNormalMaps, 0.42)
    : null;
  const rustBundle = texSize
    ? createBrushedMetalTextures('#854728', texSize, enableNormalMaps, 0.5)
    : null;
  const badgeBundle = texSize
    ? createBrushedMetalTextures('#dfa837', texSize, enableNormalMaps, 0.08)
    : null;
  const wheelBundle = texSize
    ? createBrushedMetalTextures('#a8b6c7', texSize, enableNormalMaps, 0.16)
    : null;

  const body = makeTexturedStandardMaterial(bodyBundle, '#445c38', 0.38, 0.46);
  const creamAccent = makeTexturedStandardMaterial(creamBundle, '#ede2c6', 0.26, 0.42);
  const chassis = makeTexturedStandardMaterial(chassisBundle, '#262422', 0.66, 0.48);
  const rustAccent = makeTexturedStandardMaterial(rustBundle, '#854728', 0.34, 0.68);
  const badgeGold = makeTexturedStandardMaterial(badgeBundle, '#dfa837', 0.88, 0.22);
  const wheelSteel = makeTexturedStandardMaterial(wheelBundle, '#a8b6c7', 0.84, 0.26);
  const glass = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.12,
    metalness: 0.82,
  });
  const cabWarmGlass = new THREE.MeshStandardMaterial({
    color: '#2b394a',
    emissive: '#f59e0b',
    emissiveIntensity: 0.32,
    roughness: 0.14,
    metalness: 0.65,
  });
  const headlight = new THREE.MeshStandardMaterial({
    color: '#fffbeb',
    emissive: '#fde68a',
    emissiveIntensity: 1.4,
    roughness: 0.1,
    metalness: 0.08,
  });
  const taillight = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#dc2626',
    emissiveIntensity: 0.8,
    roughness: 0.2,
    metalness: 0.1,
  });

  const bundles = [
    bodyBundle,
    creamBundle,
    chassisBundle,
    rustBundle,
    badgeBundle,
    wheelBundle,
  ];
  const materials = [
    body,
    creamAccent,
    chassis,
    rustAccent,
    badgeGold,
    wheelSteel,
    glass,
    cabWarmGlass,
    headlight,
    taillight,
  ];

  return {
    body,
    creamAccent,
    chassis,
    rustAccent,
    badgeGold,
    wheelSteel,
    glass,
    cabWarmGlass,
    headlight,
    taillight,
    dispose() {
      disposePackResources(bundles, materials);
    },
  };
}

export function createCommuterMaterialPack(
  pbrTextureSize: PbrSizeSetting,
  enableNormalMaps: boolean
): CommuterMaterialPack {
  const texSize = toPbrSize(pbrTextureSize);
  const bodyBundle = texSize
    ? createPaintedSteelTextures('#c44734', '#f3ead6', texSize, enableNormalMaps, 0.1)
    : null;
  const creamBundle = texSize
    ? createPaintedSteelTextures('#f3ead6', '#c44734', texSize, enableNormalMaps, 0.08)
    : null;
  const roofBundle = texSize
    ? createPaintedSteelTextures('#b8c4d1', '#8fa0b3', texSize, enableNormalMaps, 0.08)
    : null;
  const chassisBundle = texSize
    ? createBrushedMetalTextures('#2e3846', texSize, enableNormalMaps, 0.22)
    : null;
  const wheelBundle = texSize
    ? createBrushedMetalTextures('#a8b6c7', texSize, enableNormalMaps, 0.14)
    : null;

  const routeSignTexture = createRouteSignTexture('TÜREV');

  const body = makeTexturedStandardMaterial(bodyBundle, '#c44734', 0.26, 0.36);
  const creamPanel = makeTexturedStandardMaterial(creamBundle, '#f3ead6', 0.22, 0.36);
  const roof = makeTexturedStandardMaterial(roofBundle, '#b8c4d1', 0.38, 0.4);
  const chassis = makeTexturedStandardMaterial(chassisBundle, '#2e3846', 0.65, 0.4);
  const chrome = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    metalness: 0.9,
    roughness: 0.18,
  });
  const gangwayRubber = new THREE.MeshStandardMaterial({
    color: '#1b222c',
    roughness: 0.86,
    metalness: 0.08,
  });
  const wheelSteel = makeTexturedStandardMaterial(wheelBundle, '#a8b6c7', 0.84, 0.26);
  const glass = new THREE.MeshStandardMaterial({
    color: '#172334',
    roughness: 0.1,
    metalness: 0.82,
  });
  const cabinGlowGlass = new THREE.MeshStandardMaterial({
    color: '#f5deb3',
    emissive: '#f59e0b',
    emissiveIntensity: 0.42,
    roughness: 0.16,
    metalness: 0.45,
  });
  const ledSign = new THREE.MeshStandardMaterial({
    color: routeSignTexture ? '#ffffff' : '#111827',
    map: routeSignTexture,
    emissive: '#fbbf24',
    emissiveMap: routeSignTexture,
    emissiveIntensity: routeSignTexture ? 1.15 : 0.9,
    roughness: 0.22,
    metalness: 0.1,
  });
  const headlight = new THREE.MeshStandardMaterial({
    color: '#fffbeb',
    emissive: '#fde68a',
    emissiveIntensity: 1.4,
    roughness: 0.1,
    metalness: 0.08,
  });
  const taillight = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#dc2626',
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.1,
  });

  const bundles = [bodyBundle, creamBundle, roofBundle, chassisBundle, wheelBundle];
  const materials = [
    body,
    creamPanel,
    roof,
    chassis,
    chrome,
    gangwayRubber,
    wheelSteel,
    glass,
    cabinGlowGlass,
    ledSign,
    headlight,
    taillight,
  ];

  return {
    body,
    creamPanel,
    roof,
    chassis,
    chrome,
    gangwayRubber,
    wheelSteel,
    glass,
    cabinGlowGlass,
    ledSign,
    headlight,
    taillight,
    dispose() {
      disposePackResources(bundles, materials, [routeSignTexture]);
    },
  };
}

function useDisposedPack<T extends { dispose: () => void }>(
  factory: (size: PbrSizeSetting, withNormal: boolean) => T,
  pbrTextureSize: PbrSizeSetting,
  enableNormalMaps: boolean
): T {
  const pack = useMemo(
    () => factory(pbrTextureSize, enableNormalMaps),
    [factory, pbrTextureSize, enableNormalMaps]
  );

  useEffect(() => {
    return () => {
      pack.dispose();
    };
  }, [pack]);

  return pack;
}

export function useSteamMaterials(
  pbrTextureSize: PbrSizeSetting,
  enableNormalMaps: boolean
): SteamMaterialPack {
  return useDisposedPack(createSteamMaterialPack, pbrTextureSize, enableNormalMaps);
}

export function useDieselMaterials(
  pbrTextureSize: PbrSizeSetting,
  enableNormalMaps: boolean
): DieselMaterialPack {
  return useDisposedPack(createDieselMaterialPack, pbrTextureSize, enableNormalMaps);
}

export function useCommuterMaterials(
  pbrTextureSize: PbrSizeSetting,
  enableNormalMaps: boolean
): CommuterMaterialPack {
  return useDisposedPack(createCommuterMaterialPack, pbrTextureSize, enableNormalMaps);
}
