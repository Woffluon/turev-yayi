import { describe, expect, it } from 'vitest';
import { AYT_TASKS, PRESETS, analyzePiecewise, buildAytSpec } from './index';
import type { AytParamName, FunctionFamily } from '../types/contracts';

describe('PRESETS (P01..P14)', () => {
  it('14 hazır örneğin tamamını ve tüm 8 fonksiyon ailesini içerir', () => {
    expect(PRESETS).toHaveLength(14);
    const ids = PRESETS.map((p) => p.id);
    expect(ids).toEqual([
      'P01',
      'P02',
      'P03',
      'P04',
      'P05',
      'P06',
      'P07',
      'P08',
      'P09',
      'P10',
      'P11',
      'P12',
      'P13',
      'P14',
    ]);

    const families = new Set<FunctionFamily>(PRESETS.map((p) => p.family));
    expect(families).toEqual(
      new Set<FunctionFamily>([
        'sabit',
        'polinom',
        'rasyonel',
        'koklu',
        'ustel',
        'logaritmik',
        'trigonometrik',
        'mutlak',
      ])
    );
  });

  it('P01..P14 örneklerinin her biri beklenen sınıflandırmayı üretir', () => {
    for (const preset of PRESETS) {
      const analysis = analyzePiecewise(preset.spec);
      expect(analysis.valid, `${preset.id} geçerli olmalı`).toBe(true);
      expect(analysis.classification, `${preset.id} (${preset.name})`).toBe(
        preset.expectedClassification
      );
    }

    const p04 = PRESETS.find((p) => p.id === 'P04')!;
    expect(analyzePiecewise(p04.spec).kinkAngleDeg).toBeCloseTo(90, 2);
  });

  it('P01..P14 örneklerinin 4 adımlı doğrulama listelerini MEB 12. sınıf kapsamına göre üretir', () => {
    const expectedChecklists: Record<string, [boolean, boolean, boolean, boolean]> = {
      P01: [true, true, true, true],
      P02: [true, true, false, false],
      P03: [true, true, true, true],
      P04: [true, true, true, false],
      P05: [true, true, true, true],
      P06: [false, true, false, false],
      P07: [false, false, false, false],
      P08: [true, true, true, false],
      P09: [true, false, false, false],
      P10: [true, true, true, true],
      P11: [true, false, false, false],
      P12: [true, true, true, false],
      P13: [true, true, true, true],
      P14: [true, true, true, false],
    };

    for (const preset of PRESETS) {
      const analysis = analyzePiecewise(preset.spec);
      const [s1, s2, s3, s4] = expectedChecklists[preset.id]!;
      expect(analysis.checklist, `${preset.id} 4 adımlı liste`).toEqual({
        step1Defined: s1,
        step2LimitEqual: s2,
        step3Continuous: s3,
        step4Differentiable: s4,
      });
    }
  });
});

describe('AYT_TASKS (A01..A05)', () => {
  it('5 AYT görevini içerir; doğru çözümler hedefe ulaşır, başlangıç/yanlış değerler ulaşmaz', () => {
    expect(AYT_TASKS).toHaveLength(5);
    expect(AYT_TASKS.map((t) => t.id)).toEqual(['A01', 'A02', 'A03', 'A04', 'A05']);

    for (const task of AYT_TASKS) {
      // Başlangıç (yanlış) parametre değerleri hedefe ulaşmamalı
      const initialSpec = buildAytSpec(task, {});
      const initialAnalysis = analyzePiecewise(initialSpec);
      expect(initialAnalysis.valid, `${task.id} başlangıç geçerli`).toBe(true);
      if (task.targetGoal === 'continuous') {
        expect(initialAnalysis.checklist.step3Continuous, `${task.id} başlangıç sürekli olmamalı`).toBe(
          false
        );
      } else {
        expect(
          initialAnalysis.checklist.step4Differentiable,
          `${task.id} başlangıç türevli olmamalı`
        ).toBe(false);
      }

      // Doğru parametre değerleri hedefe ulaşmalı
      const expectedValues: Partial<Record<AytParamName, number>> = {};
      for (const param of task.params) {
        expectedValues[param.name] = param.expectedValue;
      }
      const solvedSpec = buildAytSpec(task, expectedValues);
      const solvedAnalysis = analyzePiecewise(solvedSpec);
      expect(solvedAnalysis.valid, `${task.id} çözüm geçerli`).toBe(true);
      if (task.targetGoal === 'continuous') {
        expect(solvedAnalysis.checklist.step3Continuous, `${task.id} çözüm sürekli olmalı`).toBe(
          true
        );
      } else {
        expect(
          solvedAnalysis.checklist.step4Differentiable,
          `${task.id} çözüm türevli olmalı`
        ).toBe(true);
      }

      // Yanlış parametre (beklenen + 1) hedefe ulaşmamalı
      const wrongValues: Partial<Record<AytParamName, number>> = { ...expectedValues };
      const firstParam = task.params[0];
      wrongValues[firstParam.name] = firstParam.expectedValue + 1;
      const wrongSpec = buildAytSpec(task, wrongValues);
      const wrongAnalysis = analyzePiecewise(wrongSpec);
      if (task.targetGoal === 'continuous') {
        expect(wrongAnalysis.checklist.step3Continuous, `${task.id} yanlış değer sürekli olmamalı`).toBe(
          false
        );
      } else {
        expect(
          wrongAnalysis.checklist.step4Differentiable,
          `${task.id} yanlış değer türevli olmamalı`
        ).toBe(false);
      }

      // Negatif parametre ikamesi (örn. m=-2, n=-1, k=-3) geçerli ifade üretmeli
      const negValues: Partial<Record<AytParamName, number>> = {};
      for (const param of task.params) {
        negValues[param.name] = -2;
      }
      const negSpec = buildAytSpec(task, negValues);
      const negAnalysis = analyzePiecewise(negSpec);
      expect(negAnalysis.valid, `${task.id} negatif parametre ikamesi geçerli olmalı`).toBe(true);
    }
  });
});
