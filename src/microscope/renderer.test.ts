import { describe, expect, it, vi } from 'vitest';
import { analyzePiecewise } from '../math/analyzer';
import type { SceneTelemetryRef } from '../types/contracts';
import {
  formatOutcomeText,
  formatPointZeroText,
  pixelToDomainX,
  renderMicroscopeCanvas,
} from './renderer';

interface MockCanvasCapture {
  ctx: CanvasRenderingContext2D;
  texts: string[];
  setTransformCalls: number[][];
}

function createMockContext(): MockCanvasCapture {
  const texts: string[] = [];
  const setTransformCalls: number[][] = [];

  const mock = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineJoin: 'round',
    lineCap: 'round',
    font: '12px Inter',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save: vi.fn(),
    restore: vi.fn(),
    setTransform: vi.fn((...args: number[]) => {
      setTransformCalls.push(args);
    }),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    setLineDash: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 7 })),
    fillText: vi.fn((text: string) => {
      texts.push(text);
    }),
  };

  return {
    ctx: mock as unknown as CanvasRenderingContext2D,
    texts,
    setTransformCalls,
  };
}

const baseTelemetry: SceneTelemetryRef = {
  phase: 'idle',
  x: -3,
  y: 3,
  dy: -1,
  speed: 0,
  slowMoProgress: 0,
};

describe('renderer', () => {
  it('formats finite, infinite, and undefined outcomes accurately', () => {
    expect(formatOutcomeText({ kind: 'finite', value: -1.5 })).toBe('-1.5');
    expect(formatOutcomeText({ kind: 'finite', value: 0 })).toBe('0');
    expect(formatOutcomeText({ kind: 'infinite', sign: 1 })).toBe('+∞');
    expect(formatOutcomeText({ kind: 'infinite', sign: -1 })).toBe('-∞');
    expect(formatOutcomeText({ kind: 'undefined' })).toBe('Tanımsız');
    expect(formatPointZeroText(null)).toBe('Tanımsız');
    expect(formatPointZeroText(2.25)).toBe('2.25');
  });

  it('maps pointer x inside plot area to [-6, 6] domain', () => {
    expect(pixelToDomainX(0, 500)).toBeNull();
    const leftVal = pixelToDomainX(50, 500);
    expect(leftVal).toBeCloseTo(-6, 5);
    const rightVal = pixelToDomainX(478, 500);
    expect(rightVal).toBeCloseTo(6, 5);
    expect(pixelToDomainX(495, 500)).toBeNull();
  });

  it('renders smooth differentiable function with dpr transform and zero second-derivative labels', () => {
    const analysis = analyzePiecewise({
      leftExpr: 'x^2',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'x^2',
    });
    const { ctx, texts, setTransformCalls } = createMockContext();

    renderMicroscopeCanvas(ctx, 560, 420, {
      analysis,
      telemetry: baseTelemetry,
      hideJoint: false,
      hoverX: null,
      dpr: 2,
    });

    expect(setTransformCalls[0]).toEqual([2, 0, 0, 2, 0, 0]);
    expect(texts).toContain('f(x)');
    expect(texts).toContain("f'(x)");
    expect(texts).toContain('1000×  x = 0 Eklem');
    expect(texts).toContain('lim⁻');
    expect(texts).toContain('f(0)');
    expect(texts).toContain('lim⁺');
    expect(texts).toContain("f'(0⁻)");
    expect(texts).toContain("f'(0⁺)");

    // Anayasa İlke I: İkinci türev ve konkavlık kesinlikle yer almaz
    for (const label of texts) {
      expect(label).not.toMatch(/f''|ikinci türev|konkav/i);
    }
  });

  it('renders kink angle and derivative jump indicator for abs(x)', () => {
    const analysis = analyzePiecewise({
      leftExpr: 'abs(x)',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'abs(x)',
    });
    const { ctx, texts } = createMockContext();

    renderMicroscopeCanvas(ctx, 560, 420, {
      analysis,
      telemetry: baseTelemetry,
      hideJoint: false,
      hoverX: 1.5,
      dpr: 1,
    });

    expect(texts).toContain('90.0°');
    expect(texts).toContain("f' sıçrama");
    expect(texts.some((t) => t.startsWith('x=1.50'))).toBe(true);
  });

  it('masks x = 0 joint and live numeric readouts when hideJoint is true', () => {
    const analysis = analyzePiecewise({
      leftExpr: 'abs(x)',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'abs(x)',
    });
    const { ctx, texts } = createMockContext();

    renderMicroscopeCanvas(ctx, 560, 420, {
      analysis,
      telemetry: baseTelemetry,
      hideJoint: true,
      hoverX: 0.25,
      dpr: 1,
    });

    expect(texts).toContain('x = 0 eklemi gizli');
    expect(texts.filter((t) => t === '?').length).toBeGreaterThanOrEqual(8);
    expect(texts).not.toContain('90.0°');
    expect(texts).not.toContain("f' sıçrama");
    expect(texts).toContain('x=0.25  f=?');
    expect(texts).toContain("x=0.25  f'=?");
  });

  it('indicates undefined f(0) clearly when pointZero is undefined', () => {
    const analysis = analyzePiecewise({
      leftExpr: 'x + 1',
      pointZero: { kind: 'undefined' },
      rightExpr: 'x + 1',
    });
    const { ctx, texts } = createMockContext();

    renderMicroscopeCanvas(ctx, 560, 420, {
      analysis,
      telemetry: baseTelemetry,
      hideJoint: false,
      hoverX: null,
      dpr: 1,
    });

    expect(texts).toContain('f(0) tanımsız');
    expect(texts).toContain('Tanımsız');
  });

  it("renders f' tanımsız (not f' sıçrama) for removable discontinuity P06 when one-sided derivatives are finite and equal", () => {
    const analysis = analyzePiecewise({
      leftExpr: '(x^2 - x)/x',
      pointZero: { kind: 'undefined' },
      rightExpr: '(x^2 - x)/x',
    });
    const { ctx, texts } = createMockContext();

    renderMicroscopeCanvas(ctx, 560, 420, {
      analysis,
      telemetry: baseTelemetry,
      hideJoint: false,
      hoverX: null,
      dpr: 1,
    });

    expect(texts).toContain("f' tanımsız");
    expect(texts).not.toContain("f' sıçrama");
  });

  it('does not allocate per-frame mapped sample arrays during renderMicroscopeCanvas', () => {
    const analysis = analyzePiecewise({
      leftExpr: 'x^2',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'x^2',
    });
    const { ctx } = createMockContext();
    const mapSpy = vi.spyOn(Array.prototype, 'map');
    let mapCallsDuringRender = 0;

    try {
      renderMicroscopeCanvas(ctx, 560, 420, {
        analysis,
        telemetry: baseTelemetry,
        hideJoint: false,
        hoverX: null,
        dpr: 1,
      });
      mapCallsDuringRender = mapSpy.mock.calls.length;
    } finally {
      mapSpy.mockRestore();
    }

    expect(mapCallsDuringRender).toBe(0);
  });
});
