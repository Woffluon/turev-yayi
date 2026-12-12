import { afterEach, describe, expect, it, vi } from 'vitest';
import { isWebGLAvailable } from './WebGLFallback';

describe('WebGLFallback', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('releases temporary WebGL probe context via WEBGL_lose_context so contexts do not leak', () => {
    const loseContext = vi.fn();
    const getExtension = vi.fn((name: string) =>
      name === 'WEBGL_lose_context' ? { loseContext } : null
    );
    const getContext = vi.fn((kind: string) =>
      kind === 'webgl2' ? { getExtension } : null
    );

    vi.stubGlobal('document', {
      createElement: vi.fn(() => ({ getContext })),
    });

    expect(isWebGLAvailable()).toBe(true);
    expect(getExtension).toHaveBeenCalledWith('WEBGL_lose_context');
    expect(loseContext).toHaveBeenCalledTimes(1);
  });
});
