import { describe, expect, it, vi } from 'vitest';
import {
  QUALITY_PROFILES,
  TRAIN_ARCHETYPE_META,
  detectHardwareTier,
  probeWebGLHardwareTier,
  resolveQualityProfile,
  stepDownTier,
} from './quality';
import {
  createBallastTextures,
  createBrushedMetalTextures,
  createPaintedSteelTextures,
  createWoodSleeperTextures,
} from './pbrTextures';
import { speedUnitsToKmh } from './contracts';

describe('FATİH Faz 1-4 kalite profilleri ve donanım algılayıcı', () => {
  it('QUALITY_PROFILES beklenen donanım bütçelerini içerir', () => {
    const f1 = QUALITY_PROFILES.faz1;
    expect(f1.maxDpr).toBe(1.0);
    expect(f1.shadows).toBe(false);
    expect(f1.pbrTextureSize).toBe(0);
    expect(f1.sleeperStep).toBe(0);
    expect(f1.enableWagons).toBe(false);
    expect(f1.maxParticles).toBe(16);
    expect(f1.sceneryDetail).toBe('minimal');

    const f2 = QUALITY_PROFILES.faz2;
    expect(f2.maxDpr).toBe(1.0);
    expect(f2.shadows).toBe(true);
    expect(f2.shadowMapSize).toBe(512);
    expect(f2.pbrTextureSize).toBe(128);
    expect(f2.sleeperStep).toBe(2);
    expect(f2.maxParticles).toBe(36);
    expect(f2.sceneryDetail).toBe('balanced');

    const f3 = QUALITY_PROFILES.faz3_4;
    expect(f3.maxDpr).toBe(1.5);
    expect(f3.shadows).toBe(true);
    expect(f3.shadowMapSize).toBe(1024);
    expect(f3.contactShadows).toBe(true);
    expect(f3.useHdri).toBe(true);
    expect(f3.pbrTextureSize).toBe(256);
    expect(f3.enableNormalMaps).toBe(true);
    expect(f3.enableHeadlightCone).toBe(true);
    expect(f3.enableWagons).toBe(true);
    expect(f3.sleeperStep).toBe(1);
    expect(f3.sceneryDetail).toBe('rich');
    expect(f3.maxParticles).toBe(96);

    expect(resolveQualityProfile('faz2')).toBe(f2);
  });

  it('TRAIN_ARCHETYPE_META üç lokomotif arketipini de tanımlar', () => {
    expect(Object.keys(TRAIN_ARCHETYPE_META)).toEqual([
      'steam_br86',
      'diesel_f4nv',
      'commuter_kiha40',
    ]);
    expect(TRAIN_ARCHETYPE_META.steam_br86.shortLabel).toBeTruthy();
    expect(TRAIN_ARCHETYPE_META.diesel_f4nv.shortLabel).toBeTruthy();
    expect(TRAIN_ARCHETYPE_META.commuter_kiha40.shortLabel).toBeTruthy();
  });

  it('detectHardwareTier yazılım rasterizer ve FATİH Faz 1 donanımlarını faz1 olarak algılar', () => {
    expect(
      detectHardwareTier({
        renderer: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)))',
        deviceMemory: 16,
        hardwareConcurrency: 8,
      })
    ).toBe('faz1');

    expect(
      detectHardwareTier({
        renderer: 'llvmpipe (LLVM 15.0.6, 256 bits)',
        vendor: 'Mesa',
        deviceMemory: 8,
      })
    ).toBe('faz1');

    expect(
      detectHardwareTier({
        isSoftwareRenderer: true,
        renderer: 'NVIDIA GeForce RTX 4070',
      })
    ).toBe('faz1');

    expect(
      detectHardwareTier({
        renderer: 'Mesa DRI Intel(R) Sandybridge Mobile (HD Graphics 3000)',
        deviceMemory: 4,
        hardwareConcurrency: 4,
      })
    ).toBe('faz1');

    expect(
      detectHardwareTier({
        renderer: 'Unknown GPU',
        deviceMemory: 4,
        hardwareConcurrency: 4,
      })
    ).toBe('faz1');
  });

  it('detectHardwareTier FATİH Faz 2 donanımlarını faz2 olarak algılar', () => {
    expect(
      detectHardwareTier({
        renderer: 'Intel(R) HD Graphics 4000',
        deviceMemory: 8,
        hardwareConcurrency: 4,
      })
    ).toBe('faz2');

    expect(
      detectHardwareTier({
        renderer: 'Intel(R) HD Graphics 4600',
        deviceMemory: 8,
        hardwareConcurrency: 4,
      })
    ).toBe('faz2');

    expect(
      detectHardwareTier({
        renderer: 'AMD Radeon HD 8650G',
        deviceMemory: 8,
        hardwareConcurrency: 4,
      })
    ).toBe('faz2');
  });

  it('detectHardwareTier FATİH Faz 3-4 ve modern GPU donanımlarını faz3_4 olarak algılar', () => {
    expect(
      detectHardwareTier({
        renderer: 'Intel(R) UHD Graphics 630',
        deviceMemory: 16,
        hardwareConcurrency: 4,
      })
    ).toBe('faz3_4');

    expect(
      detectHardwareTier({
        renderer: 'Intel(R) Iris(R) Xe Graphics',
        deviceMemory: 16,
        hardwareConcurrency: 8,
      })
    ).toBe('faz3_4');

    expect(
      detectHardwareTier({
        renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
        deviceMemory: 8,
        hardwareConcurrency: 12,
      })
    ).toBe('faz3_4');
  });

  it('stepDownTier kademeli kalite düşürmeyi doğru uygular', () => {
    expect(stepDownTier('faz3_4')).toBe('faz2');
    expect(stepDownTier('faz2')).toBe('faz1');
    expect(stepDownTier('faz1')).toBe('faz1');
  });

  it('probeWebGLHardwareTier bağlam yokken veya mock WebGL ile güvenle çalışır', () => {
    expect(() => probeWebGLHardwareTier(null)).not.toThrow();

    const mockExt = {
      UNMASKED_RENDERER_WEBGL: 0x9246,
      UNMASKED_VENDOR_WEBGL: 0x9245,
    };
    const mockGl = {
      RENDERER: 0x1f01,
      VENDOR: 0x1f00,
      MAX_TEXTURE_SIZE: 0x0d33,
      getExtension: vi.fn((name: string) =>
        name === 'WEBGL_debug_renderer_info' ? mockExt : null
      ),
      getParameter: vi.fn((param: number) => {
        if (param === mockExt.UNMASKED_RENDERER_WEBGL) return 'Intel(R) UHD Graphics 630';
        if (param === mockExt.UNMASKED_VENDOR_WEBGL) return 'Intel';
        if (param === 0x0d33) return 16384;
        return null;
      }),
    } as unknown as WebGLRenderingContext;

    expect(probeWebGLHardwareTier(mockGl)).toBe('faz3_4');
  });

  it('document olmayan Node ortamında pbrTextures güvenle null döner ve speedUnitsToKmh sınırları korur', () => {
    expect(createWoodSleeperTextures(128, true)).toBeNull();
    expect(createBallastTextures(256, false)).toBeNull();
    expect(createBrushedMetalTextures('#64748b', 128, true, 0.25)).toBeNull();
    expect(createPaintedSteelTextures('#1e293b', '#b91c1c', 256, true, 0.2)).toBeNull();

    expect(speedUnitsToKmh(0)).toBe(0);
    expect(speedUnitsToKmh(-1)).toBe(0);
    expect(speedUnitsToKmh(4.2)).toBe(92);
    expect(speedUnitsToKmh(999)).toBe(92);
  });
});
