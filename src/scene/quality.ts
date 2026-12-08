import type { QualityProfile, QualityTier, TrainArchetype } from '../types/contracts';

export const QUALITY_PROFILES: Record<QualityTier, QualityProfile> = {
  faz1: {
    tier: 'faz1',
    label: 'FATİH Faz 1 (Temel / Akıcı)',
    shortLabel: 'Faz 1',
    maxDpr: 1.0,
    antialias: false,
    shadows: false,
    shadowMapSize: 512,
    contactShadows: false,
    useHdri: false,
    pbrTextureSize: 0,
    enableNormalMaps: false,
    enableHeadlightCone: false,
    enableWagons: false,
    sleeperStep: 0,
    sceneryDetail: 'minimal',
    maxParticles: 16,
    trackTubeSegmentsMax: 160,
    trackRadialSegments: 6,
    trainMeshSegments: 'low',
  },
  faz2: {
    tier: 'faz2',
    label: 'FATİH Faz 2 (Dengeli)',
    shortLabel: 'Faz 2',
    maxDpr: 1.0,
    antialias: true,
    shadows: true,
    shadowMapSize: 512,
    contactShadows: false,
    useHdri: false,
    pbrTextureSize: 128,
    enableNormalMaps: false,
    enableHeadlightCone: false,
    enableWagons: true,
    sleeperStep: 2,
    sceneryDetail: 'balanced',
    maxParticles: 36,
    trackTubeSegmentsMax: 260,
    trackRadialSegments: 8,
    trainMeshSegments: 'medium',
  },
  faz3_4: {
    tier: 'faz3_4',
    label: 'FATİH Faz 3-4 / PC (Tam PBR)',
    shortLabel: 'Faz 3-4',
    maxDpr: 1.5,
    antialias: true,
    shadows: true,
    shadowMapSize: 1024,
    contactShadows: true,
    useHdri: true,
    pbrTextureSize: 256,
    enableNormalMaps: true,
    enableHeadlightCone: true,
    enableWagons: true,
    sleeperStep: 1,
    sceneryDetail: 'rich',
    maxParticles: 96,
    trackTubeSegmentsMax: 420,
    trackRadialSegments: 12,
    trainMeshSegments: 'high',
  },
};

export const TRAIN_ARCHETYPE_META: Record<
  TrainArchetype,
  { id: TrainArchetype; label: string; shortLabel: string; description: string }
> = {
  steam_br86: {
    id: 'steam_br86',
    label: 'BR 86 Buharlı Lokomotif',
    shortLabel: 'Buharlı',
    description: 'Biyel kollu klasik buharlı lokomotif ve kömür vagonu.',
  },
  diesel_f4nv: {
    id: 'diesel_f4nv',
    label: 'F4NV Anahat Dizel',
    shortLabel: 'Dizel',
    description: 'Çift bojili ağır hizmet dizel-elektrik anahat lokomotifi.',
  },
  commuter_kiha40: {
    id: 'commuter_kiha40',
    label: 'KiHa 40 Banliyö Rayotobüsü',
    shortLabel: 'Banliyö',
    description: 'Hafif ve çevik tek gövdeli yolcu rayotobüsü.',
  },
};

export interface HardwareProbeInput {
  renderer?: string | null;
  vendor?: string | null;
  deviceMemory?: number | null;
  hardwareConcurrency?: number | null;
  maxTextureSize?: number | null;
  isSoftwareRenderer?: boolean;
}

const SOFTWARE_RENDERER_RE =
  /(swiftshader|llvmpipe|softpipe|software rasterizer|mesa offscreen|microsoft basic render)/i;

const FAZ1_GPU_RE =
  /(hd graphics 3000|\bhd 3000\b|hd graphics 2000|\bhd 2000\b|hd graphics 2500|sandybridge|sandy bridge|\bgma\b)/i;

const FAZ2_GPU_RE =
  /(hd graphics 4000|\bhd 4000\b|hd graphics 4200|hd graphics 4400|hd graphics 4600|\bhd 4600\b|hd graphics 5000|hd graphics 5500|ivybridge|ivy bridge|haswell|radeon hd 8|radeon hd 7|8650g|a10-5750m|radeon r5|radeon r7)/i;

const FAZ3_GPU_RE =
  /(uhd graphics 6|uhd 6\d\d|uhd graphics 7|uhd 7\d\d|iris|intel\(r\) arc|intel arc|geforce|\brtx\b|\bgtx\b|quadro|nvidia|radeon rx|radeon pro|vega|apple m\d|apple gpu|adreno 6|adreno 7|mali-g7)/i;

/**
 * WebGL/sistem sinyallerinden FATİH Faz 1 / Faz 2 / Faz 3-4 kalite kademesini belirler.
 */
export function detectHardwareTier(info: HardwareProbeInput): QualityTier {
  if (info.isSoftwareRenderer) return 'faz1';

  const combined = `${info.renderer ?? ''} ${info.vendor ?? ''}`.trim();

  if (combined && SOFTWARE_RENDERER_RE.test(combined)) {
    return 'faz1';
  }

  if (info.maxTextureSize != null && info.maxTextureSize > 0 && info.maxTextureSize <= 2048) {
    return 'faz1';
  }

  if (combined && FAZ1_GPU_RE.test(combined)) {
    return 'faz1';
  }

  const mem = info.deviceMemory;
  if (mem != null && Number.isFinite(mem) && mem > 0 && mem <= 4) {
    return 'faz1';
  }

  if (combined && FAZ2_GPU_RE.test(combined)) {
    return 'faz2';
  }

  if (combined && FAZ3_GPU_RE.test(combined)) {
    return 'faz3_4';
  }

  const cores = info.hardwareConcurrency;
  if (cores != null && Number.isFinite(cores) && cores > 0 && cores <= 2) {
    return 'faz1';
  }

  if (mem != null && Number.isFinite(mem) && mem > 4 && mem <= 8) {
    return 'faz2';
  }

  if (mem != null && Number.isFinite(mem) && mem >= 12) {
    return 'faz3_4';
  }

  if (cores != null && Number.isFinite(cores) && cores >= 8) {
    return 'faz3_4';
  }

  return 'faz2';
}

interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
}

/**
 * Mevcut veya yeni bir WebGL bağlamından güvenli şekilde donanım profilini okur.
 * Headless/Node ortamlarında hata fırlatmadan deterministik bir kademe döner.
 */
export function probeWebGLHardwareTier(
  gl?: WebGLRenderingContext | WebGL2RenderingContext | null
): QualityTier {
  const nav: NavigatorWithMemory | undefined =
    typeof navigator !== 'undefined' ? (navigator as NavigatorWithMemory) : undefined;
  const deviceMemory = typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : null;
  const hardwareConcurrency =
    typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null;

  let targetGl: WebGLRenderingContext | WebGL2RenderingContext | null = gl ?? null;
  let ownedCanvas = false;

  if (!targetGl && typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      targetGl =
        (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ??
        (canvas.getContext('webgl') as WebGLRenderingContext | null);
      ownedCanvas = targetGl !== null;
    } catch {
      targetGl = null;
    }
  }

  if (!targetGl) {
    return detectHardwareTier({
      deviceMemory,
      hardwareConcurrency,
    });
  }

  let renderer: string | null = null;
  let vendor: string | null = null;
  let maxTextureSize: number | null = null;

  try {
    const debugInfo = targetGl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const unmaskedRenderer = targetGl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      const unmaskedVendor = targetGl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
      renderer = typeof unmaskedRenderer === 'string' ? unmaskedRenderer : null;
      vendor = typeof unmaskedVendor === 'string' ? unmaskedVendor : null;
    }

    if (!renderer) {
      const rawRenderer = targetGl.getParameter(targetGl.RENDERER);
      renderer = typeof rawRenderer === 'string' ? rawRenderer : null;
    }
    if (!vendor) {
      const rawVendor = targetGl.getParameter(targetGl.VENDOR);
      vendor = typeof rawVendor === 'string' ? rawVendor : null;
    }

    const rawMaxTex = targetGl.getParameter(targetGl.MAX_TEXTURE_SIZE);
    maxTextureSize = typeof rawMaxTex === 'number' ? rawMaxTex : null;
  } catch {
    // WebGL parametre sorgusu kısıtlıysa sistem sinyallerine düş
  } finally {
    if (ownedCanvas) {
      try {
        targetGl.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // Bağlam temizliği opsiyonel
      }
    }
  }

  return detectHardwareTier({
    renderer,
    vendor,
    deviceMemory,
    hardwareConcurrency,
    maxTextureSize,
  });
}

/**
 * FPS düşüşünde bir alt kalite kademesine iner (faz3_4 -> faz2 -> faz1).
 */
export function stepDownTier(tier: QualityTier): QualityTier {
  if (tier === 'faz3_4') return 'faz2';
  return 'faz1';
}

export function resolveQualityProfile(tier: QualityTier): QualityProfile {
  return QUALITY_PROFILES[tier];
}
