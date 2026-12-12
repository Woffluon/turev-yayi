import { describe, expect, it } from 'vitest';
import { formatTurkishFormula, parseMathExpression } from './index';

describe('parseMathExpression & Dual-Number Evaluator', () => {
  it('sabit 0 ve tüm 7 fonksiyon türünü ayrıştırır ve değerlendirir', () => {
    const cases: Array<{ expr: string; x: number; expectedVal: number; expectedDeriv: number }> = [
      { expr: '0', x: 3, expectedVal: 0, expectedDeriv: 0 }, // sabit 0
      { expr: 'x^3 - 2*x + 1', x: 2, expectedVal: 5, expectedDeriv: 10 }, // polinom
      { expr: '(x^2 - 1)/(x + 2)', x: 2, expectedVal: 0.75, expectedDeriv: 0.8125 }, // rasyonel
      { expr: 'sqrt(x + 5)', x: 4, expectedVal: 3, expectedDeriv: 1 / 6 }, // köklü
      { expr: 'e^x + 2^x', x: 0, expectedVal: 2, expectedDeriv: 1 + Math.LN2 }, // üstel
      { expr: 'ln(x + 1) + log(10*x + 10)', x: 0, expectedVal: 1, expectedDeriv: 1 + 1 / Math.LN10 }, // logaritmik
      { expr: 'sin(x) + cos(x) - tan(x)', x: 0, expectedVal: 1, expectedDeriv: 0 }, // trigonometrik
      { expr: '|x - 3|', x: 1, expectedVal: 2, expectedDeriv: -1 }, // mutlak
    ];

    for (const c of cases) {
      const parsed = parseMathExpression(c.expr);
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) continue;
      const dual = parsed.compiled.evaluateDual(c.x);
      expect(dual.val).toBeCloseTo(c.expectedVal, 9);
      expect(dual.deriv).toBeCloseTo(c.expectedDeriv, 9);
      expect(parsed.compiled.evaluateValue(c.x)).toBeCloseTo(c.expectedVal, 9);
    }
  });

  it('örtük çarpma, sağ birleşimli üs ve tekli işaretleri doğru işler', () => {
    const p1 = parseMathExpression('2x + 3(x+1)');
    expect(p1.ok).toBe(true);
    if (p1.ok) {
      expect(p1.compiled.evaluateDual(2)).toEqual({ val: 13, deriv: 5 });
    }

    const p2 = parseMathExpression('(x-1)(x+1)');
    expect(p2.ok).toBe(true);
    if (p2.ok) {
      expect(p2.compiled.evaluateDual(3)).toEqual({ val: 8, deriv: 6 });
    }

    const p3 = parseMathExpression('2sin(x)');
    expect(p3.ok).toBe(true);
    if (p3.ok) {
      expect(p3.compiled.evaluateDual(0)).toEqual({ val: 0, deriv: 2 });
    }

    const p4 = parseMathExpression('x|x|');
    expect(p4.ok).toBe(true);
    if (p4.ok) {
      expect(p4.compiled.evaluateDual(-3)).toEqual({ val: -9, deriv: 6 });
      expect(p4.compiled.evaluateDual(3)).toEqual({ val: 9, deriv: 6 });
    }

    const p5 = parseMathExpression('2^3^2');
    expect(p5.ok).toBe(true);
    if (p5.ok) {
      expect(p5.compiled.evaluateValue(0)).toBe(512);
    }

    const p6 = parseMathExpression('-x^2 + e^-x');
    expect(p6.ok).toBe(true);
    if (p6.ok) {
      const dual = p6.compiled.evaluateDual(2);
      expect(dual.val).toBeCloseTo(-4 + Math.exp(-2), 9);
      expect(dual.deriv).toBeCloseTo(-4 - Math.exp(-2), 9);
    }
  });

  it('iç içe ve bitişik mutlak değer çubuklarını doğru ayrıştırır', () => {
    const nested = parseMathExpression('||x| - 1|');
    expect(nested.ok).toBe(true);
    if (nested.ok) {
      expect(nested.compiled.evaluateValue(0)).toBe(1);
      expect(nested.compiled.evaluateValue(-2)).toBe(1);
      expect(nested.compiled.evaluateValue(0.5)).toBeCloseTo(0.5, 9);
    }

    const adjacent = parseMathExpression('|x||x-1|');
    expect(adjacent.ok).toBe(true);
    if (adjacent.ok) {
      expect(adjacent.compiled.evaluateValue(-2)).toBe(6);
      expect(adjacent.compiled.evaluateValue(3)).toBe(6);
    }

    const nestedEnd = parseMathExpression('|x - |x||');
    expect(nestedEnd.ok).toBe(true);
    if (nestedEnd.ok) {
      expect(nestedEnd.compiled.evaluateValue(3)).toBe(0);
      expect(nestedEnd.compiled.evaluateValue(-3)).toBe(6);
    }
  });

  it('virgül ondalık dönüşümünü ve pi/π ile e sabitlerini destekler', () => {
    const comma = parseMathExpression('1,5*x + 0,25');
    expect(comma.ok).toBe(true);
    if (comma.ok) {
      expect(comma.compiled.evaluateDual(2)).toEqual({ val: 3.25, deriv: 1.5 });
    }

    const consts = parseMathExpression('π*x + pi + e + exp(x)');
    expect(consts.ok).toBe(true);
    if (consts.ok) {
      const dual = consts.compiled.evaluateDual(0);
      expect(dual.val).toBeCloseTo(Math.PI + Math.E + 1, 9);
      expect(dual.deriv).toBeCloseTo(Math.PI + 1, 9);
    }
  });

  it('cbrt negatif girdilerde çalışır; abs(0), sqrt(-1) ve ln(0) uç durumlarını doğru üretir', () => {
    const cbrtRes = parseMathExpression('cbrt(x)');
    expect(cbrtRes.ok).toBe(true);
    if (cbrtRes.ok) {
      const neg = cbrtRes.compiled.evaluateDual(-8);
      expect(neg.val).toBeCloseTo(-2, 9);
      expect(neg.deriv).toBeCloseTo(1 / 12, 9);
      const zero = cbrtRes.compiled.evaluateDual(0);
      expect(zero.val).toBe(0);
      expect(Number.isNaN(zero.deriv)).toBe(true);
    }

    const absRes = parseMathExpression('abs(x)');
    expect(absRes.ok).toBe(true);
    if (absRes.ok) {
      const zero = absRes.compiled.evaluateDual(0);
      expect(zero.val).toBe(0);
      expect(Number.isNaN(zero.deriv)).toBe(true);
    }

    const sqrtRes = parseMathExpression('sqrt(x)');
    expect(sqrtRes.ok).toBe(true);
    if (sqrtRes.ok) {
      expect(Number.isNaN(sqrtRes.compiled.evaluateValue(-1))).toBe(true);
      expect(Number.isNaN(sqrtRes.compiled.evaluateDual(-0.1).deriv)).toBe(true);
    }

    const lnRes = parseMathExpression('ln(x) + log(x)');
    expect(lnRes.ok).toBe(true);
    if (lnRes.ok) {
      expect(Number.isNaN(lnRes.compiled.evaluateValue(0))).toBe(true);
      expect(Number.isNaN(lnRes.compiled.evaluateValue(-2))).toBe(true);
    }
  });

  it('tanımsız noktaları (ln(-1), 1/0, sqrt(-1), 0^0) NaN olarak döndürür ve abs(0) türevini korur', () => {
    const cases = ['ln(-1)', '1/0', 'sqrt(-1)', '0^0', '0^x', 'x^x'];
    for (const expr of cases) {
      const res = parseMathExpression(expr);
      expect(res.ok, `${expr} ayrıştırılabilmeli`).toBe(true);
      if (!res.ok) continue;
      const dual = res.compiled.evaluateDual(0);
      expect(Number.isNaN(dual.val), `${expr} val NaN olmalı`).toBe(true);
      expect(Number.isNaN(dual.deriv), `${expr} deriv NaN olmalı`).toBe(true);
    }

    // x != 0 için x^0 = 1 ve türevi 0 kalmalı
    const xPow0 = parseMathExpression('x^0');
    expect(xPow0.ok).toBe(true);
    if (xPow0.ok) {
      expect(xPow0.compiled.evaluateDual(2)).toEqual({ val: 1, deriv: 0 });
      expect(Number.isNaN(xPow0.compiled.evaluateValue(0))).toBe(true);
    }

    // Sabit abs(0) türevi 0 olmalı
    const absZero = parseMathExpression('abs(0)');
    expect(absZero.ok).toBe(true);
    if (absZero.ok) {
      expect(absZero.compiled.evaluateDual(0)).toEqual({ val: 0, deriv: 0 });
    }
  });

  it('derin iç içe parantez ve uzun zincir ifadelerde (DoS) stack overflow üretmeden güvenli hata verir', () => {
    const deepParensWithinLen = '('.repeat(80) + 'x' + ')'.repeat(80);
    const deepParens = '('.repeat(2000) + 'x' + ')'.repeat(2000);
    const longChain = 'x' + '+1'.repeat(10000);
    const deepBars = '|'.repeat(2000) + 'x' + '|'.repeat(2000);

    for (const bomb of [deepParensWithinLen, deepParens, longChain, deepBars]) {
      const res = parseMathExpression(bomb);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.length).toBeGreaterThan(0);
      }
      expect(() => formatTurkishFormula(bomb)).not.toThrow();
    }
  });

  it('güvenlik enjeksiyonlarını ve geçersiz sözdizimlerini Türkçe hata ile reddeder', () => {
    const invalidInputs = [
      'alert(1)',
      'window.location',
      "eval('1+1')",
      'process.exit()',
      '<script>alert(1)</script>',
      'javascript:alert(1)',
      '__proto__',
      'constructor',
      '2++x',
      '(x + 1',
      'x + 1)',
      '|x',
      'x|',
      '||',
      '()',
      '   ',
      '1,2,3',
      'sin',
    ];

    for (const bad of invalidInputs) {
      const res = parseMathExpression(bad);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.length).toBeGreaterThan(0);
      }
    }
  });

  it('formatTurkishFormula KaTeX LaTeX çıktısı üretir', () => {
    expect(formatTurkishFormula('(x^2 - x)/x')).toBe('\\frac{x^{2} - x}{x}');
    expect(formatTurkishFormula('cbrt(x)')).toBe('\\sqrt[3]{x}');
    expect(formatTurkishFormula('abs(sin(x))')).toBe('\\left|\\sin\\left(x\\right)\\right|');
    expect(formatTurkishFormula('2*x + 1,5')).toBe('2x + 1.5');
    expect(formatTurkishFormula('')).toBe('');
  });
});
