import type {
  AytParamName,
  AytTask,
  PiecewiseSpec,
  PointValueSpec,
  PresetExample,
} from '../types/contracts';
import { parseMathExpression } from './parser';

export const PRESETS: readonly PresetExample[] = [
  {
    id: 'P01',
    name: 'Sabit Sıfır Hattı',
    family: 'sabit',
    spec: {
      leftExpr: '0',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: '0',
    },
    expectedClassification: 'differentiable',
  },
  {
    id: 'P02',
    name: 'Sıfırda Noktasal Kopma',
    family: 'sabit',
    spec: {
      leftExpr: '0',
      pointZero: { kind: 'defined', value: 2 },
      rightExpr: '0',
    },
    expectedClassification: 'point_mismatch',
  },
  {
    id: 'P03',
    name: 'Parabol–Doğru Düz Geçiş',
    family: 'polinom',
    spec: {
      leftExpr: '0.25*x^2 + 1',
      pointZero: { kind: 'defined', value: 1 },
      rightExpr: '0.25*x^2 + 1',
    },
    expectedClassification: 'differentiable',
  },
  {
    id: 'P04',
    name: 'Mutlak Değer Sivri Köşesi',
    family: 'mutlak',
    spec: {
      leftExpr: 'abs(x)',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'abs(x)',
    },
    expectedClassification: 'continuous_kink',
    note: '90°',
  },
  {
    id: 'P05',
    name: 'Pürüzsüz Mutlak Çarpım',
    family: 'mutlak',
    spec: {
      leftExpr: 'x*abs(x)',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'x*abs(x)',
    },
    expectedClassification: 'differentiable',
    note: "f'(0)=0",
  },
  {
    id: 'P06',
    name: 'Kaldırılabilir Delik',
    family: 'rasyonel',
    spec: {
      leftExpr: '(x^2 - x)/x',
      pointZero: { kind: 'undefined' },
      rightExpr: '(x^2 - x)/x',
    },
    expectedClassification: 'undefined_at_zero',
  },
  {
    id: 'P07',
    name: 'Düşey Asimptot Duvarı',
    family: 'rasyonel',
    spec: {
      leftExpr: '1/x',
      pointZero: { kind: 'undefined' },
      rightExpr: '1/x',
    },
    expectedClassification: 'asymptote_discontinuity',
  },
  {
    id: 'P08',
    name: 'Küp Kök Dikey Teğet',
    family: 'koklu',
    spec: {
      leftExpr: 'cbrt(x)',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'cbrt(x)',
    },
    expectedClassification: 'continuous_vertical_tangent',
  },
  {
    id: 'P09',
    name: 'Tek Taraflı Karekök',
    family: 'koklu',
    spec: {
      leftExpr: 'sqrt(x)',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'sqrt(x)',
    },
    expectedClassification: 'undefined_at_zero',
    note: 'sol tanımsız',
  },
  {
    id: 'P10',
    name: 'Üstel–Doğru Teğet Birleşim',
    family: 'ustel',
    spec: {
      leftExpr: 'x + 1',
      pointZero: { kind: 'defined', value: 1 },
      rightExpr: 'e^x',
    },
    expectedClassification: 'differentiable',
    note: "f'(0)=1",
  },
  {
    id: 'P11',
    name: 'Üstel Sıçrama',
    family: 'ustel',
    spec: {
      leftExpr: '2^x - 1',
      pointZero: { kind: 'defined', value: 1 },
      rightExpr: '2^x + 1',
    },
    expectedClassification: 'jump_discontinuity',
  },
  {
    id: 'P12',
    name: 'Logaritma–Doğru Köşesi',
    family: 'logaritmik',
    spec: {
      leftExpr: '0.5*x',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'ln(x + 1)',
    },
    expectedClassification: 'continuous_kink',
    note: '0.5 vs 1',
  },
  {
    id: 'P13',
    name: 'Sinüs–Doğru Düz Geçiş',
    family: 'trigonometrik',
    spec: {
      leftExpr: 'sin(x)',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'x',
    },
    expectedClassification: 'differentiable',
    note: "f'(0)=1",
  },
  {
    id: 'P14',
    name: 'Mutlak Sinüs Kırılması',
    family: 'trigonometrik',
    spec: {
      leftExpr: 'abs(sin(x))',
      pointZero: { kind: 'defined', value: 0 },
      rightExpr: 'abs(sin(x))',
    },
    expectedClassification: 'continuous_kink',
    note: '-1 vs +1',
  },
] as const;

export const AYT_TASKS: readonly AytTask[] = [
  {
    id: 'A01',
    title: 'Polinom Süreklilik & Türev',
    prompt:
      "f₁(x) = x² + 2x + 1 (x ≤ 0) ve f₂(x) = mx + n (x > 0) fonksiyonunun x = 0'da türevlenebilir olması için m ve n değerlerini bulun.",
    targetGoal: 'differentiable',
    leftTemplate: 'x^2 + 2*x + 1',
    pointZeroTemplate: '1',
    rightTemplate: 'm*x + n',
    params: [
      {
        name: 'm',
        label: 'm (Eğim)',
        expectedValue: 2,
        initialValue: 0,
        min: -5,
        max: 5,
        step: 0.5,
      },
      {
        name: 'n',
        label: 'n (Kesişim)',
        expectedValue: 1,
        initialValue: 0,
        min: -5,
        max: 5,
        step: 0.5,
      },
    ],
    hint: "Süreklilik için lim(x→0⁺) (mx + n) = f(0) = 1 olmalı; türev eşitliği için f'₁(0) = 2x + 2 = 2 değerini m'ye eşitleyin.",
  },
  {
    id: 'A02',
    title: 'Kaldırılabilir Deliği Kapat',
    prompt:
      "f₁(x) = f₂(x) = (x² + 3x)/x (x ≠ 0) ve f(0) = k parçalı fonksiyonunun x = 0'da sürekli olması için k kaç olmalıdır?",
    targetGoal: 'continuous',
    leftTemplate: '(x^2 + 3*x)/x',
    pointZeroTemplate: 'k',
    rightTemplate: '(x^2 + 3*x)/x',
    params: [
      {
        name: 'k',
        label: 'k = f(0)',
        expectedValue: 3,
        initialValue: 0,
        min: -5,
        max: 6,
        step: 0.5,
      },
    ],
    hint: '(x² + 3x)/x ifadesini x ≠ 0 için sadeleştirin: x + 3. x → 0 limitini k değerine eşitleyin.',
  },
  {
    id: 'A03',
    title: 'Üstel Teğet Uyumu',
    prompt:
      "f₁(x) = mx + n (x < 0) ve f₂(x) = 2eˣ (x ≥ 0) fonksiyonunun x = 0'da türevlenebilir olması için m ve n değerlerini belirleyin.",
    targetGoal: 'differentiable',
    leftTemplate: 'm*x + n',
    pointZeroTemplate: '2',
    rightTemplate: '2*e^x',
    params: [
      {
        name: 'm',
        label: 'm (Eğim)',
        expectedValue: 2,
        initialValue: 0,
        min: -5,
        max: 5,
        step: 0.5,
      },
      {
        name: 'n',
        label: 'n (Kesişim)',
        expectedValue: 2,
        initialValue: 0,
        min: -5,
        max: 5,
        step: 0.5,
      },
    ],
    hint: "2e⁰ = 2 olduğundan süreklilik için n = 2, (2eˣ)' = 2eˣ ve x=0'da türev 2 olduğundan m = 2 olmalıdır.",
  },
  {
    id: 'A04',
    title: 'Trigonometrik Birleşim',
    prompt:
      "f₁(x) = 3sin(x) + 1 (x ≤ 0) ve f₂(x) = mx + n (x > 0) fonksiyonunun x = 0'da türevlenebilir olması için m ve n ne olmalıdır?",
    targetGoal: 'differentiable',
    leftTemplate: '3*sin(x) + 1',
    pointZeroTemplate: '1',
    rightTemplate: 'm*x + n',
    params: [
      {
        name: 'm',
        label: 'm (Eğim)',
        expectedValue: 3,
        initialValue: 0,
        min: -5,
        max: 5,
        step: 0.5,
      },
      {
        name: 'n',
        label: 'n (Kesişim)',
        expectedValue: 1,
        initialValue: 0,
        min: -5,
        max: 5,
        step: 0.5,
      },
    ],
    hint: "x=0'da 3sin(0)+1 = 1 olduğundan n = 1, (3sin(x)+1)' = 3cos(x) ve 3cos(0) = 3 olduğundan m = 3 olmalıdır.",
  },
  {
    id: 'A05',
    title: 'Logaritmik Köşeyi Yumuşat',
    prompt:
      "f₁(x) = mx + n (x < 0) ve f₂(x) = 2ln(x + 1) + 1 (x ≥ 0) fonksiyonunun x = 0'da türevlenebilir olması için m ve n değerlerini bulun.",
    targetGoal: 'differentiable',
    leftTemplate: 'm*x + n',
    pointZeroTemplate: '1',
    rightTemplate: '2*ln(x + 1) + 1',
    params: [
      {
        name: 'm',
        label: 'm (Eğim)',
        expectedValue: 2,
        initialValue: 0,
        min: -5,
        max: 5,
        step: 0.5,
      },
      {
        name: 'n',
        label: 'n (Kesişim)',
        expectedValue: 1,
        initialValue: 0,
        min: -5,
        max: 5,
        step: 0.5,
      },
    ],
    hint: "2ln(1)+1 = 1 olduğundan n = 1, [2ln(x+1)+1]' = 2/(x+1) ve x=0'da türev 2 olduğundan m = 2 olmalıdır.",
  },
] as const;

function substituteParams(
  template: string,
  resolved: Record<AytParamName, number>
): string {
  return template.replace(/\b([mnk])\b/g, (_match, name: AytParamName) => {
    const val = resolved[name];
    return val < 0 ? `(${val})` : String(val);
  });
}

export function buildAytSpec(
  task: AytTask,
  values: Partial<Record<AytParamName, number>>
): PiecewiseSpec {
  const resolved: Record<AytParamName, number> = {
    m: values.m ?? 0,
    n: values.n ?? 0,
    k: values.k ?? 0,
  };

  for (const param of task.params) {
    resolved[param.name] = values[param.name] ?? param.initialValue;
  }

  const leftExpr = substituteParams(task.leftTemplate, resolved);
  const rightExpr = substituteParams(task.rightTemplate, resolved);

  let pointZero: PointValueSpec = { kind: 'undefined' };
  if (task.pointZeroTemplate !== 'undefined') {
    const pzExpr = substituteParams(task.pointZeroTemplate, resolved);
    const parsed = parseMathExpression(pzExpr);
    if (parsed.ok) {
      const value = parsed.compiled.evaluateValue(0);
      if (Number.isFinite(value)) {
        pointZero = { kind: 'defined', value };
      }
    }
  }

  return {
    leftExpr,
    pointZero,
    rightExpr,
  };
}
