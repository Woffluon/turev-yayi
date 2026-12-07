import type {
  ClassificationKind,
  CompiledExpr,
  FourStepChecklist,
  LimitOutcome,
  PiecewiseSpec,
  TrackAnalysis,
  TrackSample,
} from '../types/contracts';
import { parseMathExpression } from './parser';

export interface AnalysisDomain {
  xMin: number;
  xMax: number;
  sampleCount: number;
}

const DEFAULT_DOMAIN: AnalysisDomain = {
  xMin: -6,
  xMax: 6,
  sampleCount: 240,
};

const SCALES = [1e-3, 1e-5, 1e-7] as const;
const LIMIT_TOL = 1e-3;
const DERIV_TOL = 1e-2;
const Y_CLAMP = 24;

function snapZero(v: number): number {
  return Math.abs(v) < 1e-12 ? 0 : v;
}

function classifyProbeSequence(samples: readonly [number, number, number]): LimitOutcome {
  const [s1, s2, s3] = samples;

  if (Number.isNaN(s3)) {
    return { kind: 'undefined' };
  }

  if (!Number.isFinite(s3)) {
    const sign: 1 | -1 = s3 > 0 ? 1 : -1;
    if (
      (Number.isNaN(s2) || Math.sign(s2) === sign || s2 === 0) &&
      (Number.isNaN(s1) || Math.sign(s1) === sign || s1 === 0)
    ) {
      return { kind: 'infinite', sign };
    }
    return { kind: 'undefined' };
  }

  // İlk ölçek tanım dışı olsa bile (ör. dar tanım aralığı), sonraki ikisi yakınsıyorsa kontrol et
  if (!Number.isFinite(s1)) {
    if (!Number.isFinite(s2)) {
      return { kind: 'undefined' };
    }
    if (Math.abs(s3 - s2) < 1e-3) {
      return { kind: 'finite', value: snapZero(s3) };
    }
    if (Math.abs(s3) > 100 && Math.abs(s3) > Math.abs(s2) * 2 && Math.sign(s3) === Math.sign(s2)) {
      return { kind: 'infinite', sign: s3 > 0 ? 1 : -1 };
    }
    return { kind: 'undefined' };
  }

  if (!Number.isFinite(s2)) {
    return { kind: 'undefined' };
  }

  const d1 = s2 - s1;
  const d2 = s3 - s2;

  // Doğrudan yakınsama (veya 1e-7'de hafif sayısal gürültü varsa s2'yi koru)
  if (Math.abs(d2) < 1e-5 && Math.abs(d1) < 1e-2) {
    const value =
      Math.abs(d1) < 1e-6 && Math.abs(d2) > Math.abs(d1) * 100 && Math.abs(d2) < 1e-3
        ? s2
        : s3;
    return { kind: 'finite', value: snapZero(value) };
  }

  // Tekdüze davranış: geometrik yakınsama (ör. cbrt(x), sqrt(x)) veya ıraksama (1/x, ln(x))
  if (d1 * d2 > 0) {
    const ratio = d2 / d1;

    if (ratio < 0.8 && Math.abs(d2) < 0.1) {
      const extrapolated = s3 + (d2 * ratio) / (1 - ratio);
      if (Number.isFinite(extrapolated)) {
        return { kind: 'finite', value: snapZero(extrapolated) };
      }
    }

    if (
      Math.abs(s3) > 100 &&
      Math.abs(s3) > Math.abs(s2) * 2 &&
      Math.abs(s2) > Math.abs(s1) * 2 &&
      Math.sign(s3) === Math.sign(s2) &&
      Math.sign(s2) === Math.sign(s1)
    ) {
      return { kind: 'infinite', sign: s3 > 0 ? 1 : -1 };
    }

    if (Math.abs(d1) > 1 && Math.abs(d2) > 1 && ratio >= 0.8) {
      return { kind: 'infinite', sign: d2 > 0 ? 1 : -1 };
    }

    if (Math.abs(d2) < 1e-3) {
      return { kind: 'finite', value: snapZero(s3) };
    }

    return { kind: 'undefined' };
  }

  // Küçük sayısal dalgalanma ile yakınsama
  if (Math.abs(d2) < 1e-3 && Math.abs(d1) < 1e-2) {
    const value = Math.abs(d1) < 1e-5 && Math.abs(d2) > Math.abs(d1) * 10 ? s2 : s3;
    return { kind: 'finite', value: snapZero(value) };
  }

  return { kind: 'undefined' };
}

function probeSide(
  compiled: CompiledExpr,
  side: -1 | 1
): { limit: LimitOutcome; deriv: LimitOutcome } {
  const evals = SCALES.map((h) => compiled.evaluateDual(side * h));
  const limit = classifyProbeSequence([evals[0].val, evals[1].val, evals[2].val]);
  const deriv = classifyProbeSequence([evals[0].deriv, evals[1].deriv, evals[2].deriv]);
  return { limit, deriv };
}

function tangentAngleRad(outcome: LimitOutcome): number | null {
  if (outcome.kind === 'finite') {
    return Math.atan2(outcome.value, 1);
  }
  if (outcome.kind === 'infinite') {
    return Math.atan2(outcome.sign, 0);
  }
  return null;
}

function computeKinkAngleDeg(
  classification: ClassificationKind,
  derivLeft: LimitOutcome,
  derivRight: LimitOutcome
): number | null {
  if (
    classification !== 'continuous_kink' &&
    classification !== 'continuous_vertical_tangent'
  ) {
    return null;
  }

  const aL = tangentAngleRad(derivLeft);
  const aR = tangentAngleRad(derivRight);
  if (aL === null || aR === null) {
    return null;
  }

  const deg = (Math.abs(aR - aL) * 180) / Math.PI;
  return Math.min(180, Math.max(0, snapZero(deg)));
}

function sampleExpression(compiled: CompiledExpr, x: number): TrackSample {
  const dual = compiled.evaluateDual(x);
  if (!Number.isFinite(dual.val)) {
    return { x, y: NaN, dy: NaN, clamped: false };
  }

  const dy = Number.isFinite(dual.deriv) ? dual.deriv : NaN;
  if (Math.abs(dual.val) > Y_CLAMP) {
    return {
      x,
      y: Math.sign(dual.val) * Y_CLAMP,
      dy,
      clamped: true,
    };
  }

  return { x, y: dual.val, dy, clamped: false };
}

function buildSamples(
  leftCompiled: CompiledExpr,
  rightCompiled: CompiledExpr,
  domain: AnalysisDomain
): { leftSamples: TrackSample[]; rightSamples: TrackSample[] } {
  const { xMin, xMax, sampleCount } = domain;
  const leftSamples: TrackSample[] = [];
  const rightSamples: TrackSample[] = [];

  if (sampleCount <= 0 || xMin >= xMax) {
    return { leftSamples, rightSamples };
  }

  const hasLeft = xMin < 0;
  const hasRight = xMax > 0;

  let leftCount = 0;
  let rightCount = 0;
  if (hasLeft && hasRight) {
    leftCount = Math.max(1, Math.round(sampleCount * (-xMin / (xMax - xMin))));
    rightCount = Math.max(1, sampleCount - leftCount);
  } else if (hasLeft) {
    leftCount = sampleCount;
  } else if (hasRight) {
    rightCount = sampleCount;
  }

  if (leftCount > 0) {
    const leftEnd = Math.min(0, xMax);
    for (let i = 0; i < leftCount; i++) {
      const x = xMin + (i / leftCount) * (leftEnd - xMin);
      leftSamples.push(sampleExpression(leftCompiled, x));
    }
  }

  if (rightCount > 0) {
    const rightStart = Math.max(0, xMin);
    for (let i = 0; i < rightCount; i++) {
      const x = rightStart + ((i + 1) / rightCount) * (xMax - rightStart);
      rightSamples.push(sampleExpression(rightCompiled, x));
    }
  }

  return { leftSamples, rightSamples };
}

function classifyTrack(
  checklist: FourStepChecklist,
  limitLeft: LimitOutcome,
  limitRight: LimitOutcome,
  derivLeft: LimitOutcome,
  derivRight: LimitOutcome
): ClassificationKind {
  if (limitLeft.kind === 'infinite' || limitRight.kind === 'infinite') {
    return 'asymptote_discontinuity';
  }
  if (!checklist.step1Defined || limitLeft.kind === 'undefined' || limitRight.kind === 'undefined') {
    return 'undefined_at_zero';
  }
  if (!checklist.step2LimitEqual) {
    return 'jump_discontinuity';
  }
  if (!checklist.step3Continuous) {
    return 'point_mismatch';
  }
  if (derivLeft.kind === 'infinite' || derivRight.kind === 'infinite') {
    return 'continuous_vertical_tangent';
  }
  if (checklist.step4Differentiable) {
    return 'differentiable';
  }
  return 'continuous_kink';
}

export function analyzePiecewise(
  spec: PiecewiseSpec,
  domain: AnalysisDomain = DEFAULT_DOMAIN
): TrackAnalysis {
  const pointZeroValue =
    spec.pointZero.kind === 'defined' && Number.isFinite(spec.pointZero.value)
      ? spec.pointZero.value
      : null;

  const leftParsed = parseMathExpression(spec.leftExpr);
  if (!leftParsed.ok) {
    return {
      valid: false,
      errorMessage: `Sol parça f₁(x) hatalı: ${leftParsed.error}`,
      classification: 'undefined_at_zero',
      checklist: {
        step1Defined: false,
        step2LimitEqual: false,
        step3Continuous: false,
        step4Differentiable: false,
      },
      limitLeft: { kind: 'undefined' },
      limitRight: { kind: 'undefined' },
      pointZeroValue,
      derivLeft: { kind: 'undefined' },
      derivRight: { kind: 'undefined' },
      kinkAngleDeg: null,
      leftSamples: [],
      rightSamples: [],
    };
  }

  const rightParsed = parseMathExpression(spec.rightExpr);
  if (!rightParsed.ok) {
    return {
      valid: false,
      errorMessage: `Sağ parça f₂(x) hatalı: ${rightParsed.error}`,
      classification: 'undefined_at_zero',
      checklist: {
        step1Defined: false,
        step2LimitEqual: false,
        step3Continuous: false,
        step4Differentiable: false,
      },
      limitLeft: { kind: 'undefined' },
      limitRight: { kind: 'undefined' },
      pointZeroValue,
      derivLeft: { kind: 'undefined' },
      derivRight: { kind: 'undefined' },
      kinkAngleDeg: null,
      leftSamples: [],
      rightSamples: [],
    };
  }

  const leftProbe = probeSide(leftParsed.compiled, -1);
  const rightProbe = probeSide(rightParsed.compiled, 1);

  const step1Defined = pointZeroValue !== null;
  const step2LimitEqual =
    leftProbe.limit.kind === 'finite' &&
    rightProbe.limit.kind === 'finite' &&
    Math.abs(leftProbe.limit.value - rightProbe.limit.value) < LIMIT_TOL;

  const step3Continuous =
    step1Defined &&
    step2LimitEqual &&
    leftProbe.limit.kind === 'finite' &&
    rightProbe.limit.kind === 'finite' &&
    Math.abs(pointZeroValue - (leftProbe.limit.value + rightProbe.limit.value) / 2) < LIMIT_TOL;

  const step4Differentiable =
    step3Continuous &&
    leftProbe.deriv.kind === 'finite' &&
    rightProbe.deriv.kind === 'finite' &&
    Math.abs(leftProbe.deriv.value - rightProbe.deriv.value) < DERIV_TOL;

  const checklist: FourStepChecklist = {
    step1Defined,
    step2LimitEqual,
    step3Continuous,
    step4Differentiable,
  };

  const classification = classifyTrack(
    checklist,
    leftProbe.limit,
    rightProbe.limit,
    leftProbe.deriv,
    rightProbe.deriv
  );

  const kinkAngleDeg = computeKinkAngleDeg(
    classification,
    leftProbe.deriv,
    rightProbe.deriv
  );

  const { leftSamples, rightSamples } = buildSamples(
    leftParsed.compiled,
    rightParsed.compiled,
    domain
  );

  return {
    valid: true,
    errorMessage: null,
    classification,
    checklist,
    limitLeft: leftProbe.limit,
    limitRight: rightProbe.limit,
    pointZeroValue,
    derivLeft: leftProbe.deriv,
    derivRight: rightProbe.deriv,
    kinkAngleDeg,
    leftSamples,
    rightSamples,
  };
}
