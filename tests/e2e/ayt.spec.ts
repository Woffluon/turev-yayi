import { expect, test } from './fixtures/app.fixture';

interface AytSolutionCase {
  id: 'A01' | 'A02' | 'A03' | 'A04' | 'A05';
  params: ReadonlyArray<{ label: string; value: number }>;
  expectedSummary: string;
}

const AYT_SOLUTIONS: readonly AytSolutionCase[] = [
  {
    id: 'A01',
    params: [
      { label: 'm (Eğim)', value: 2 },
      { label: 'n (Kesişim)', value: 1 },
    ],
    expectedSummary: 'Doğru: Süreklilik ve türev eşitliği sağlandı.',
  },
  {
    id: 'A02',
    params: [{ label: 'k = f(0)', value: 3 }],
    expectedSummary: 'Doğru: f(0) değeri limitle birleşerek sürekliliği sağladı.',
  },
  {
    id: 'A03',
    params: [
      { label: 'm (Eğim)', value: 2 },
      { label: 'n (Kesişim)', value: 2 },
    ],
    expectedSummary: 'Doğru: Süreklilik ve türev eşitliği sağlandı.',
  },
  {
    id: 'A04',
    params: [
      { label: 'm (Eğim)', value: 3 },
      { label: 'n (Kesişim)', value: 1 },
    ],
    expectedSummary: 'Doğru: Süreklilik ve türev eşitliği sağlandı.',
  },
  {
    id: 'A05',
    params: [
      { label: 'm (Eğim)', value: 2 },
      { label: 'n (Kesişim)', value: 1 },
    ],
    expectedSummary: 'Doğru: Süreklilik ve türev eşitliği sağlandı.',
  },
];

test.describe('Türev Yayı — 2 AYT Hesapla (A01–A05)', () => {
  test('1. Test Et öncesi gizlilik kilidi, İpucu aç/kapa ve yanlış girdide kaza', async ({
    app,
  }) => {
    await app.goto();
    await app.selectTab('2 AYT Hesapla');

    for (const task of AYT_SOLUTIONS) {
      await app.aytRegion.getByRole('button', { name: task.id, exact: true }).click();
      await app.assertFourStepsHidden();
      await expect(app.formulaMath).toContainText('Gizli');
      await expect(app.aytRegion.locator('.ayt-feedback')).toHaveCount(0);

      // İpucu aç/kapat
      await expect(app.aytRegion.getByRole('note')).toHaveCount(0);
      await app.aytHintButton.click();
      await expect(app.aytRegion.getByRole('note')).toBeVisible();
      await expect(app.aytHintButton).toHaveText('İpucunu Gizle');
      await app.aytHintButton.click();
      await expect(app.aytRegion.getByRole('note')).toHaveCount(0);
    }

    // A01 yanlış değerlerle Test Et -> kaza ve fail geri bildirimi
    await app.aytRegion.getByRole('button', { name: 'A01', exact: true }).click();
    await app.aytRegion.getByLabel('m (Eğim)').fill('1');
    await app.aytRegion.getByLabel('n (Kesişim)').fill('0');
    await app.aytTestButton.click();

    const feedback = app.aytRegion.locator('.ayt-feedback');
    await expect(feedback).toBeVisible();
    await expect(feedback).toHaveClass(/is-fail/);
    await app.waitForStageOutcome('Kopma / Savrulma');
  });

  for (const task of AYT_SOLUTIONS) {
    test(`2. ${task.id} doğru çözümü ile geçiş ve varış`, async ({ app }) => {
      test.setTimeout(120_000);
      await app.goto();
      await app.selectTab('2 AYT Hesapla');

      await app.aytRegion.getByRole('button', { name: task.id, exact: true }).click();
      for (const param of task.params) {
        await app.aytRegion.getByLabel(param.label).fill(String(param.value));
      }
      await app.aytTestButton.click();

      const feedback = app.aytRegion.locator('.ayt-feedback');
      await expect(feedback).toHaveClass(/is-pass/);
      await expect(feedback.getByText(task.expectedSummary)).toBeVisible();
      await app.waitForStageOutcome('Tamamlandı');
    });
  }
});
