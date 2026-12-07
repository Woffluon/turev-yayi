import { describe, expect, it } from 'vitest';
import { analyzePiecewise } from './index';

describe('analyzePiecewise', () => {
  it('varsayılan domain [-6, 6] üzerinde 240 örnek üretir ve |y| > 24 sınırında kırpar', () => {
    const res = analyzePiecewise({
      leftExpr: '0',
      pointZero: { kind: 'defined', value: 1 },
      rightExpr: 'e^x',
    });

    expect(res.valid).toBe(true);
    expect(res.leftSamples.length).toBe(120);
    expect(res.rightSamples.length).toBe(120);
    expect(res.leftSamples.every((s) => s.x >= -6 && s.x < 0)).toBe(true);
    expect(res.rightSamples.every((s) => s.x > 0 && s.x <= 6)).toBe(true);

    const lastRight = res.rightSamples[res.rightSamples.length - 1];
    expect(lastRight.x).toBe(6);
    expect(lastRight.y).toBe(24);
    expect(lastRight.clamped).toBe(true);

    // f'' kesinlikle döndürülmez
    expect('secondDeriv' in res).toBe(false);
    expect('fDoublePrime' in res).toBe(false);
  });

  it('7 sınıflandırma türünün tamamını ve 4 adımlı listeyi doğru hesaplar', () => {
    // 1. differentiable
    const diff = analyzePiecewise({
      leftExpr: 'x + 1',
      pointZero: { kind: 'defined', value: 1 },
      rightExpr: 'e^x',
    });
    expect(diff.classification).toBe('differentiable');
    expect(diff.checklist).toEqual({
      step1Defined: true,
      step2LimitEqual: true,
      step3Continuous: true,
      step4Differentiable: true,
    });
    expect(diff.kinkAngleDeg).toBeNull();

    // 2. continuous_kink (90°)
    const kink = analyzePiecewise({
      leftExpr: '|x|',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: '|x|',
    });
    expect(kink.classification).toBe('continuous_kink');
    expect(kink.checklist).toEqual({
      step1Defined: true,
      step2LimitEqual: true,
      step3Continuous: true,
      step4Differentiable: false,
    });
    expect(kink.kinkAngleDeg).toBeCloseTo(90, 2);

    // 3. continuous_vertical_tangent (cbrt)
    const vTan = analyzePiecewise({
      leftExpr: 'cbrt(x)',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'cbrt(x)',
    });
    expect(vTan.classification).toBe('continuous_vertical_tangent');
    expect(vTan.checklist).toEqual({
      step1Defined: true,
      step2LimitEqual: true,
      step3Continuous: true,
      step4Differentiable: false,
    });
    expect(vTan.derivLeft).toEqual({ kind: 'infinite', sign: 1 });
    expect(vTan.derivRight).toEqual({ kind: 'infinite', sign: 1 });
    expect(vTan.kinkAngleDeg).toBeCloseTo(0, 2);

    // 4. point_mismatch
    const mismatch = analyzePiecewise({
      leftExpr: 'x^2',
      pointZero: { kind: 'defined', value: 2 },
      rightExpr: 'x^2',
    });
    expect(mismatch.classification).toBe('point_mismatch');
    expect(mismatch.checklist).toEqual({
      step1Defined: true,
      step2LimitEqual: true,
      step3Continuous: false,
      step4Differentiable: false,
    });

    // 5. jump_discontinuity
    const jump = analyzePiecewise({
      leftExpr: '2^x - 1',
      pointZero: { kind: 'defined', value: 1 },
      rightExpr: '2^x + 1',
    });
    expect(jump.classification).toBe('jump_discontinuity');
    expect(jump.checklist).toEqual({
      step1Defined: true,
      step2LimitEqual: false,
      step3Continuous: false,
      step4Differentiable: false,
    });

    // 6. asymptote_discontinuity
    const asym = analyzePiecewise({
      leftExpr: '1/x',
      pointZero: { kind: 'undefined' },
      rightExpr: '1/x',
    });
    expect(asym.classification).toBe('asymptote_discontinuity');
    expect(asym.limitLeft).toEqual({ kind: 'infinite', sign: -1 });
    expect(asym.limitRight).toEqual({ kind: 'infinite', sign: 1 });
    expect(asym.checklist).toEqual({
      step1Defined: false,
      step2LimitEqual: false,
      step3Continuous: false,
      step4Differentiable: false,
    });

    // 7. undefined_at_zero (delik + f(0) tanımsız)
    const hole = analyzePiecewise({
      leftExpr: '(x^2 - x)/x',
      pointZero: { kind: 'undefined' },
      rightExpr: '(x^2 - x)/x',
    });
    expect(hole.classification).toBe('undefined_at_zero');
    expect(hole.checklist).toEqual({
      step1Defined: false,
      step2LimitEqual: true,
      step3Continuous: false,
      step4Differentiable: false,
    });
  });

  it('tek taraflı tanım eksikliği (sqrt), logaritmik asimptot (ln) ve salınımı (sin(1/x)) yakalar', () => {
    const sqrtRes = analyzePiecewise({
      leftExpr: 'sqrt(x)',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'sqrt(x)',
    });
    expect(sqrtRes.limitLeft).toEqual({ kind: 'undefined' });
    expect(sqrtRes.limitRight.kind).toBe('finite');
    expect(sqrtRes.checklist.step1Defined).toBe(true);
    expect(sqrtRes.checklist.step2LimitEqual).toBe(false);
    expect(sqrtRes.classification).toBe('undefined_at_zero');

    const lnRes = analyzePiecewise({
      leftExpr: '0',
      pointZero: { kind: 'undefined' },
      rightExpr: 'ln(x)',
    });
    expect(lnRes.limitRight).toEqual({ kind: 'infinite', sign: -1 });
    expect(lnRes.classification).toBe('asymptote_discontinuity');

    const oscRes = analyzePiecewise({
      leftExpr: 'sin(1/x)',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'sin(1/x)',
    });
    expect(oscRes.limitLeft).toEqual({ kind: 'undefined' });
    expect(oscRes.limitRight).toEqual({ kind: 'undefined' });
    expect(oscRes.classification).toBe('undefined_at_zero');
  });

  it('hatalı ifadede valid: false ve Türkçe hata mesajı döndürür', () => {
    const badLeft = analyzePiecewise({
      leftExpr: 'alert(1)',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'x',
    });
    expect(badLeft.valid).toBe(false);
    expect(badLeft.errorMessage).toContain('Sol parça');
    expect(badLeft.leftSamples).toEqual([]);

    const badRight = analyzePiecewise({
      leftExpr: 'x',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: '2++x',
    });
    expect(badRight.valid).toBe(false);
    expect(badRight.errorMessage).toContain('Sağ parça');
  });
});
