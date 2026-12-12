import { expect, test } from './fixtures/app.fixture';

const EXPECTED_PRESET_CHECKLISTS: ReadonlyArray<{
  id: string;
  steps: readonly [boolean, boolean, boolean, boolean];
}> = [
  { id: 'P01', steps: [true, true, true, true] },
  { id: 'P02', steps: [true, true, false, false] },
  { id: 'P03', steps: [true, true, true, true] },
  { id: 'P04', steps: [true, true, true, false] },
  { id: 'P05', steps: [true, true, true, true] },
  { id: 'P06', steps: [false, true, false, false] },
  { id: 'P07', steps: [false, false, false, false] },
  { id: 'P08', steps: [true, true, true, false] },
  { id: 'P09', steps: [true, false, false, false] },
  { id: 'P10', steps: [true, true, true, true] },
  { id: 'P11', steps: [true, false, false, false] },
  { id: 'P12', steps: [true, true, true, false] },
  { id: 'P13', steps: [true, true, true, true] },
  { id: 'P14', steps: [true, true, true, false] },
];

test.describe('Türev Yayı — 1 Keşif Akışı ve 14 Hazır Örnek', () => {
  test('1. P01–P14 tüm hazır örnekler 4 adımlı doğrulamayı doğru üretir', async ({ app }) => {
    await app.goto();
    await app.selectTab('1 Keşif');

    for (const preset of EXPECTED_PRESET_CHECKLISTS) {
      await app.presetSelect.selectOption(preset.id);
      await app.assertFourSteps(preset.steps);
    }
  });

  test('2. Kategori filtresi, ‹/› geçişi, a/b/c sürgüleri, f(0) Sayı/Tanımsız ve Yumuşak Yakalama', async ({
    app,
  }) => {
    await app.goto();
    await app.selectTab('1 Keşif');

    // Kategori filtresi: Mutlak Değer -> P04 ve P05
    await app.categorySelect.selectOption('mutlak');
    await expect(app.presetSelect).toHaveValue('P04');
    await app.nextPresetButton.click();
    await expect(app.presetSelect).toHaveValue('P05');
    await app.prevPresetButton.click();
    await expect(app.presetSelect).toHaveValue('P04');

    // Tümü kategorisine dön ve P01 seç
    await app.categorySelect.selectOption('all');
    await app.presetSelect.selectOption('P01');
    await app.assertFourSteps([true, true, true, true]);

    // Yumuşak Yakalama anahtarı açık/kapalı
    await expect(app.snapSwitch).toHaveAttribute('aria-checked', 'true');
    await app.snapSwitch.click();
    await expect(app.snapSwitch).toHaveAttribute('aria-checked', 'false');
    await app.snapSwitch.click();
    await expect(app.snapSwitch).toHaveAttribute('aria-checked', 'true');

    // c (Yükseklik) değişimi -> P01 sağ parçayı yukarı kaydırır -> limit ve süreklilik bozulur
    const cSlider = app.exploreRegion.getByLabel(/c \(Yükseklik\)/);
    await cSlider.fill('1');
    await app.assertFourSteps([true, false, false, false]);

    // c=0 iken b (Sağ Eğim) değişimi -> sürekli ama sivri köşe (4 Türev başarısız)
    await cSlider.fill('0');
    const bSlider = app.exploreRegion.getByLabel(/b \(Sağ Eğim\)/);
    await bSlider.fill('1.5');
    await app.assertFourSteps([true, true, true, false]);

    // f(0) Tanımsız -> 1 Tanım ve 3 Süreklilik başarısız, 2 Limit geçer
    await bSlider.fill('0');
    const undefinedBtn = app.exploreRegion.getByRole('button', { name: 'Tanımsız', exact: true });
    await undefinedBtn.click();
    await expect(undefinedBtn).toHaveAttribute('aria-pressed', 'true');
    await app.assertFourSteps([false, true, false, false]);

    // f(0) Sayı tekrar seçilip değer kaydırılınca noktasal kopma
    const numberBtn = app.exploreRegion.getByRole('button', { name: /^Sayı \(/ });
    await numberBtn.click();
    const pzSlider = app.exploreRegion.getByLabel('f(0) değeri');
    await pzSlider.fill('2');
    await app.assertFourSteps([true, true, false, false]);

    // a (Ölçek) değişimi (P04 üzerinde a = 0 -> düz hat -> türevlenebilir)
    await app.presetSelect.selectOption('P04');
    await app.assertFourSteps([true, true, true, false]);
    const aSlider = app.exploreRegion.getByLabel(/a \(Ölçek\)/);
    await aSlider.fill('0');
    await app.assertFourSteps([true, true, true, true]);

    // Sıfırla varsayılana döndürür
    await app.exploreResetButton().click();
    await app.assertFourSteps([true, true, true, false]);
  });

  test('3. 3B Sürüş: P01 varış ve hızlı çift tıklama dayanıklılığı', async ({ app }) => {
    test.setTimeout(150_000);
    await app.goto();
    await app.selectTab('1 Keşif');

    await app.presetSelect.selectOption('P01');
    await app.exploreStartButton().click();
    await app.waitForStageOutcome('Tamamlandı');

    // Ardışık hızlı çift tıklama dayanıklılığı
    await app.exploreResetButton().click();
    const startBtn = app.exploreStartButton();
    await startBtn.click();
    await startBtn.click();
    await app.waitForStageOutcome('Tamamlandı');
  });

  test('4. 3B Sürüş: P04 (abs(x)) 0.25× ağır çekim, 90° kırılma açısı ve savrulma', async ({
    app,
  }) => {
    await app.goto();
    await app.selectTab('1 Keşif');

    await app.presetSelect.selectOption('P04');
    await app.exploreStartButton().click();
    await expect(app.stageRegion.getByText('0.25× Ağır Çekim')).toBeVisible({ timeout: 55_000 });
    await expect(app.stageRegion.getByText(/90\.?0?°/)).toBeVisible();
    await app.waitForStageOutcome('Kopma / Savrulma');
  });

  test('5. 3B Sürüş: P06 kaldırılabilir delik ve P11 üstel sıçrama kopması', async ({ app }) => {
    test.setTimeout(150_000);
    await app.goto();
    await app.selectTab('1 Keşif');

    await app.presetSelect.selectOption('P06');
    await app.exploreStartButton().click();
    await app.waitForStageOutcome('Kopma / Savrulma');

    await app.exploreResetButton().click();
    await app.presetSelect.selectOption('P11');
    await app.exploreStartButton().click();
    await app.waitForStageOutcome('Kopma / Savrulma');
  });
});
