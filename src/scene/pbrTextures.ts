import * as THREE from 'three';

export type PbrTextureSize = 128 | 256;

export interface TextureMapBundle {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
  dispose: () => void;
}

interface CanvasSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

function createCanvas2D(size: number): CanvasSurface | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

function makePrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampByte(v: number): number {
  if (v < 0) return 0;
  if (v > 255) return 255;
  return Math.round(v);
}

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.trim().replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  return [128, 128, 128];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function buildGrayscaleCanvas(values01: Float32Array, size: number): HTMLCanvasElement | null {
  const surface = createCanvas2D(size);
  if (!surface) return null;
  const img = surface.ctx.createImageData(size, size);
  const data = img.data;
  for (let i = 0; i < size * size; i++) {
    const g = clampByte(values01[i] * 255);
    const offset = i * 4;
    data[offset] = g;
    data[offset + 1] = g;
    data[offset + 2] = g;
    data[offset + 3] = 255;
  }
  surface.ctx.putImageData(img, 0, 0);
  return surface.canvas;
}

function buildNormalCanvasFromHeight(
  heightMap: Float32Array,
  size: number,
  strength: number
): HTMLCanvasElement | null {
  const surface = createCanvas2D(size);
  if (!surface) return null;
  const img = surface.ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const hL = heightMap[y * size + xm];
      const hR = heightMap[y * size + xp];
      const hU = heightMap[ym * size + x];
      const hD = heightMap[yp * size + x];

      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const offset = (y * size + x) * 4;
      data[offset] = clampByte((dx * invLen * 0.5 + 0.5) * 255);
      data[offset + 1] = clampByte((dy * invLen * 0.5 + 0.5) * 255);
      data[offset + 2] = clampByte((dz * invLen * 0.5 + 0.5) * 255);
      data[offset + 3] = 255;
    }
  }

  surface.ctx.putImageData(img, 0, 0);
  return surface.canvas;
}

function finalizeBundle(
  albedoCanvas: HTMLCanvasElement,
  roughnessCanvas: HTMLCanvasElement | null,
  normalCanvas: HTMLCanvasElement | null
): TextureMapBundle {
  const map = configureTexture(albedoCanvas, THREE.SRGBColorSpace);
  const normalMap = normalCanvas ? configureTexture(normalCanvas, THREE.NoColorSpace) : null;
  const roughnessMap = roughnessCanvas
    ? configureTexture(roughnessCanvas, THREE.NoColorSpace)
    : null;

  return {
    map,
    normalMap,
    roughnessMap,
    dispose() {
      map.dispose();
      normalMap?.dispose();
      roughnessMap?.dispose();
    },
  };
}

/**
 * Kreozotlu ahşap travers (sleeper) PBR dokuları üretir.
 */
export function createWoodSleeperTextures(
  size: PbrTextureSize,
  withNormal: boolean
): TextureMapBundle | null {
  const surface = createCanvas2D(size);
  if (!surface) return null;

  const rand = makePrng(0x51a9e3);
  const count = size * size;
  const heightMap = new Float32Array(count);
  const roughMap = new Float32Array(count);
  const img = surface.ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    const rowJitter = (rand() - 0.5) * 0.08;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const wave =
        Math.sin(ny * Math.PI * 18 + Math.sin(nx * Math.PI * 4) * 1.4) * 0.5 +
        Math.sin(ny * Math.PI * 42 + nx * Math.PI * 2) * 0.25;
      const grain = 0.5 + 0.35 * wave + rowJitter + (rand() - 0.5) * 0.14;
      const clampedGrain = Math.max(0, Math.min(1, grain));

      const creosote = Math.sin(nx * Math.PI * 2) * 0.08 + 0.12;
      const shade = Math.max(0.25, Math.min(1.0, clampedGrain - creosote));

      const idx = y * size + x;
      heightMap[idx] = clampedGrain;
      roughMap[idx] = 0.72 + (1 - clampedGrain) * 0.22;

      const offset = idx * 4;
      data[offset] = clampByte(72 + shade * 46);
      data[offset + 1] = clampByte(48 + shade * 32);
      data[offset + 2] = clampByte(35 + shade * 24);
      data[offset + 3] = 255;
    }
  }

  surface.ctx.putImageData(img, 0, 0);

  const roughnessCanvas = buildGrayscaleCanvas(roughMap, size);
  const normalCanvas = withNormal ? buildNormalCanvasFromHeight(heightMap, size, 2.4) : null;
  return finalizeBundle(surface.canvas, roughnessCanvas, normalCanvas);
}

/**
 * Kırma taş / granit demiryolu balast zemini PBR dokuları üretir.
 */
export function createBallastTextures(
  size: PbrTextureSize,
  withNormal: boolean
): TextureMapBundle | null {
  const surface = createCanvas2D(size);
  if (!surface) return null;

  const rand = makePrng(0xba11a57);
  const count = size * size;
  const heightMap = new Float32Array(count);
  const roughMap = new Float32Array(count);

  const { ctx } = surface;
  ctx.fillStyle = '#4f5761';
  ctx.fillRect(0, 0, size, size);

  const stoneCount = Math.floor(size * size * 0.045);
  const palette = ['#64748b', '#788290', '#525b66', '#8b95a3', '#3f464e'];

  for (let i = 0; i < stoneCount; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = (size / 64) * (1.2 + rand() * 2.1);
    const ry = rx * (0.65 + rand() * 0.6);
    const rot = rand() * Math.PI;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  for (let i = 0; i < count; i++) {
    const offset = i * 4;
    const micro = (rand() - 0.5) * 14;
    data[offset] = clampByte(data[offset] + micro);
    data[offset + 1] = clampByte(data[offset + 1] + micro);
    data[offset + 2] = clampByte(data[offset + 2] + micro);
    const lum = (data[offset] + data[offset + 1] + data[offset + 2]) / (3 * 255);
    heightMap[i] = lum;
    roughMap[i] = 0.8 + (1 - lum) * 0.18;
  }
  ctx.putImageData(img, 0, 0);

  const roughnessCanvas = buildGrayscaleCanvas(roughMap, size);
  const normalCanvas = withNormal ? buildNormalCanvasFromHeight(heightMap, size, 3.2) : null;
  return finalizeBundle(surface.canvas, roughnessCanvas, normalCanvas);
}

/**
 * Fırçalanmış ray/şasi çeliği için PBR dokuları üretir.
 */
export function createBrushedMetalTextures(
  baseHex: string,
  size: PbrTextureSize,
  withNormal: boolean,
  weatheringStrength = 0.25
): TextureMapBundle | null {
  const surface = createCanvas2D(size);
  if (!surface) return null;

  const [baseR, baseG, baseB] = parseHexColor(baseHex);
  const weather = Math.max(0, Math.min(1, weatheringStrength));
  const rand = makePrng(0x7e1101 ^ (baseR << 8) ^ baseG);
  const count = size * size;
  const heightMap = new Float32Array(count);
  const roughMap = new Float32Array(count);
  const img = surface.ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const streak = (rand() - 0.5) * 0.16;
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const nx = x / size;
      const ny = y / size;
      const brush = streak + Math.sin(ny * Math.PI * 36) * 0.04 + (rand() - 0.5) * 0.06;
      const grime =
        weather *
        Math.max(0, Math.sin(nx * Math.PI * 6 + ny * Math.PI * 4) * 0.5 + 0.5) *
        0.32;

      const factor = 1 + brush - grime;
      const offset = idx * 4;
      data[offset] = clampByte(baseR * factor + grime * 48);
      data[offset + 1] = clampByte(baseG * factor + grime * 28);
      data[offset + 2] = clampByte(baseB * factor + grime * 16);
      data[offset + 3] = 255;

      heightMap[idx] = Math.max(0, Math.min(1, 0.5 + brush * 1.4));
      roughMap[idx] = Math.max(0.18, Math.min(0.92, 0.34 + grime * 0.9 + Math.abs(brush) * 0.3));
    }
  }

  surface.ctx.putImageData(img, 0, 0);

  const roughnessCanvas = buildGrayscaleCanvas(roughMap, size);
  const normalCanvas = withNormal ? buildNormalCanvasFromHeight(heightMap, size, 1.5) : null;
  return finalizeBundle(surface.canvas, roughnessCanvas, normalCanvas);
}

/**
 * Boyalı lokomotif gövdesi (şeritli ve perçin dikişli çelik panel) PBR dokuları üretir.
 */
export function createPaintedSteelTextures(
  primaryHex: string,
  stripeHex: string,
  size: PbrTextureSize,
  withNormal: boolean,
  weatheringStrength = 0.2
): TextureMapBundle | null {
  const surface = createCanvas2D(size);
  if (!surface) return null;

  const [pR, pG, pB] = parseHexColor(primaryHex);
  const [sR, sG, sB] = parseHexColor(stripeHex);
  const weather = Math.max(0, Math.min(1, weatheringStrength));
  const rand = makePrng(0x41b3c7 ^ (pR << 8) ^ sB);

  const count = size * size;
  const heightMap = new Float32Array(count);
  const roughMap = new Float32Array(count);
  const img = surface.ctx.createImageData(size, size);
  const data = img.data;

  const stripeStart = Math.floor(size * 0.42);
  const stripeEnd = Math.floor(size * 0.56);
  const seamY = Math.floor(size * 0.22);
  const rivetStep = Math.max(8, Math.floor(size / 12));

  for (let y = 0; y < size; y++) {
    const isStripe = y >= stripeStart && y <= stripeEnd;
    const isSeam = Math.abs(y - seamY) <= 1 || Math.abs(y - (size - seamY)) <= 1;

    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const isRivetRow = Math.abs(y - (seamY + 4)) <= 1;
      const isRivet = isRivetRow && x % rivetStep <= 1;

      const noise = (rand() - 0.5) * 0.07;
      const soot = weather * (y / size) * 0.28;
      let r = isStripe ? sR : pR;
      let g = isStripe ? sG : pG;
      let b = isStripe ? sB : pB;

      let height = 0.5 + noise;
      let rough = (isStripe ? 0.36 : 0.42) + soot * 0.45 + Math.abs(noise);

      if (isSeam) {
        r *= 0.65;
        g *= 0.65;
        b *= 0.65;
        height = 0.25;
        rough = 0.72;
      } else if (isRivet) {
        r = r * 0.8 + 42;
        g = g * 0.8 + 42;
        b = b * 0.8 + 42;
        height = 0.82;
        rough = 0.3;
      }

      const shade = 1 + noise - soot;
      const offset = idx * 4;
      data[offset] = clampByte(r * shade);
      data[offset + 1] = clampByte(g * shade);
      data[offset + 2] = clampByte(b * shade);
      data[offset + 3] = 255;

      heightMap[idx] = Math.max(0, Math.min(1, height));
      roughMap[idx] = Math.max(0.2, Math.min(0.95, rough));
    }
  }

  surface.ctx.putImageData(img, 0, 0);

  const roughnessCanvas = buildGrayscaleCanvas(roughMap, size);
  const normalCanvas = withNormal ? buildNormalCanvasFromHeight(heightMap, size, 1.8) : null;
  return finalizeBundle(surface.canvas, roughnessCanvas, normalCanvas);
}
