import type { Dual } from '../types/contracts';
import type { MathNode } from './parser';

const NAN_DUAL: Dual = { val: NaN, deriv: NaN };

function evalPowerDual(a: Dual, b: Dual): Dual {
  if (!Number.isFinite(a.val) || !Number.isFinite(b.val)) {
    return NAN_DUAL;
  }

  // Sabit üs: negatif taban ve tam sayı üsler (ör. (-2)^3) desteklenir
  if (b.deriv === 0) {
    const exp = b.val;
    if (exp === 0) {
      if (a.val === 0) {
        return NAN_DUAL;
      }
      return { val: 1, deriv: 0 };
    }
    const val = Math.pow(a.val, exp);
    if (!Number.isFinite(val)) {
      return NAN_DUAL;
    }
    if (a.val === 0) {
      if (exp > 1) return { val: 0, deriv: 0 };
      if (exp === 1) return { val: 0, deriv: a.deriv };
      return { val: 0, deriv: a.deriv === 0 ? 0 : NaN };
    }
    const derivBase = exp * Math.pow(a.val, exp - 1);
    const deriv = Number.isFinite(derivBase) ? derivBase * a.deriv : NaN;
    return { val, deriv };
  }

  // Sabit tabanlı üstel: a^g(x), ör. 2^x veya e^x
  if (a.deriv === 0) {
    if (a.val > 0) {
      const val = Math.pow(a.val, b.val);
      if (!Number.isFinite(val)) return NAN_DUAL;
      return { val, deriv: val * Math.log(a.val) * b.deriv };
    }
    if (a.val === 0 && b.val > 0) {
      return { val: 0, deriv: 0 };
    }
    return NAN_DUAL;
  }

  // Genel u(x)^v(x)
  if (a.val <= 0) {
    return NAN_DUAL;
  }
  const val = Math.pow(a.val, b.val);
  if (!Number.isFinite(val)) {
    return NAN_DUAL;
  }
  const deriv = val * (b.deriv * Math.log(a.val) + (b.val * a.deriv) / a.val);
  return { val, deriv };
}

export function evaluateAstDual(node: MathNode, x: number): Dual {
  switch (node.kind) {
    case 'number':
      return { val: node.value, deriv: 0 };
    case 'var':
      return { val: x, deriv: 1 };
    case 'const':
      return { val: node.value, deriv: 0 };
    case 'unary': {
      const u = evaluateAstDual(node.operand, x);
      return node.op === '-' ? { val: -u.val, deriv: -u.deriv } : u;
    }
    case 'binary': {
      const a = evaluateAstDual(node.left, x);
      const b = evaluateAstDual(node.right, x);
      switch (node.op) {
        case '+':
          return { val: a.val + b.val, deriv: a.deriv + b.deriv };
        case '-':
          return { val: a.val - b.val, deriv: a.deriv - b.deriv };
        case '*':
          return {
            val: a.val * b.val,
            deriv: a.deriv * b.val + a.val * b.deriv,
          };
        case '/': {
          if (b.val === 0 || !Number.isFinite(a.val) || !Number.isFinite(b.val)) {
            return NAN_DUAL;
          }
          return {
            val: a.val / b.val,
            deriv: (a.deriv * b.val - a.val * b.deriv) / (b.val * b.val),
          };
        }
        case '^':
          return evalPowerDual(a, b);
      }
    }
    case 'call': {
      const u = evaluateAstDual(node.arg, x);
      if (!Number.isFinite(u.val)) {
        return NAN_DUAL;
      }
      switch (node.name) {
        case 'sin':
          return { val: Math.sin(u.val), deriv: Math.cos(u.val) * u.deriv };
        case 'cos':
          return { val: Math.cos(u.val), deriv: -Math.sin(u.val) * u.deriv };
        case 'tan': {
          const c = Math.cos(u.val);
          if (Math.abs(c) < 1e-12) {
            return NAN_DUAL;
          }
          return { val: Math.tan(u.val), deriv: u.deriv / (c * c) };
        }
        case 'abs':
          return {
            val: Math.abs(u.val),
            deriv: u.val > 0 ? u.deriv : u.val < 0 ? -u.deriv : u.deriv === 0 ? 0 : NaN,
          };
        case 'sqrt': {
          if (u.val < 0) return NAN_DUAL;
          if (u.val === 0) {
            return { val: 0, deriv: u.deriv === 0 ? 0 : NaN };
          }
          const s = Math.sqrt(u.val);
          return { val: s, deriv: u.deriv / (2 * s) };
        }
        case 'cbrt': {
          const c = Math.cbrt(u.val);
          if (u.val === 0) {
            return { val: 0, deriv: u.deriv === 0 ? 0 : NaN };
          }
          return { val: c, deriv: u.deriv / (3 * c * c) };
        }
        case 'ln':
          if (u.val <= 0) return NAN_DUAL;
          return { val: Math.log(u.val), deriv: u.deriv / u.val };
        case 'log':
          if (u.val <= 0) return NAN_DUAL;
          return { val: Math.log10(u.val), deriv: u.deriv / (u.val * Math.LN10) };
        case 'exp': {
          const ex = Math.exp(u.val);
          if (!Number.isFinite(ex)) return NAN_DUAL;
          return { val: ex, deriv: ex * u.deriv };
        }
      }
    }
  }
}

export function evaluateAstValue(node: MathNode, x: number): number {
  return evaluateAstDual(node, x).val;
}
