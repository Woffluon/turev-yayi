import { expect, test } from './fixtures/app.fixture';

test.describe('Türev Yayı — 3 Tahmin & Denklem, Validation ve MathKeypad', () => {
  test('1. Boş ifade, ardışık operatör (+*) ve geçersiz f(0) metninde hata bannerı + Başlat kilidi', async ({
    app,
  }) => {
    await app.goto();
    await app.selectTab('3 Tahmin & Denklem');

    const startBtn = app.predictStartButton();
    const errorAlert = app.predictRegion.getByRole('alert');

    // Boş ifade
    await app.leftExprInput.fill('');
    await expect(errorAlert).toBeVisible();
    await expect(startBtn).toBeDisabled();

    // Ardışık operatörler (+*)
    await app.leftExprInput.fill('x+*2');
    await expect(errorAlert).toBeVisible();
    await expect(startBtn).toBeDisabled();

    // Geçerli sol ifade ancak geçersiz f(0) metni
    await app.leftExprInput.fill('x');
    await expect(errorAlert).toHaveCount(0);
    await app.pzValueInput.fill('abc');
    await expect(errorAlert).toContainText('f(0) için geçerli bir sayı girin');
    await expect(startBtn).toBeDisabled();

    // Geçerli f(0) ile hata temizlenir ve Başlat etkinleşir
    await app.pzValueInput.fill('0');
    await expect(errorAlert).toHaveCount(0);
    await expect(startBtn).toBeEnabled();
  });

  test('2. MathKeypad tuş takımı: x², sin, cos, sqrt, cbrt, e^x, ln, |x|, (), /, ^, π ve Sil', async ({
    app,
  }) => {
    await app.goto();
    await app.selectTab('3 Tahmin & Denklem');

    await app.keypadToggleButton.click();
    await expect(app.keypadGroup).toBeVisible();

    const pressKeypad = async (
      buttonName: string,
      input: typeof app.leftExprInput,
      expectedCursor: number
    ): Promise<void> => {
      await app.keypadGroup.getByRole('button', { name: buttonName, exact: true }).click();
      await expect
        .poll(() => input.evaluate((el) => (el as HTMLInputElement).selectionStart))
        .toBe(expectedCursor);
      // PredictPanel.tsx imleç yerleştirmesini rAF içinde yaptığı için mevcut karenin tamamlanmasını bekle
      await app.page.evaluate(
        () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      );
    };

    // Sol ifade: sin(x), x^2, e^x ve Sil
    await app.leftExprInput.click();
    await app.leftExprInput.fill('');
    await pressKeypad('Sinüs', app.leftExprInput, 4);
    await app.page.keyboard.type('x');
    await expect(app.leftExprInput).toHaveValue('sin(x)');

    await app.leftExprInput.fill('');
    await pressKeypad('x kare', app.leftExprInput, 3);
    await expect(app.leftExprInput).toHaveValue('x^2');

    await app.leftExprInput.fill('');
    await pressKeypad('e üzeri x', app.leftExprInput, 3);
    await expect(app.leftExprInput).toHaveValue('e^x');
    await pressKeypad('Sil', app.leftExprInput, 2);
    await expect(app.leftExprInput).toHaveValue('e^');
    await app.page.keyboard.type('x');
    await expect(app.leftExprInput).toHaveValue('e^x');

    // Sağ ifade: cos, sqrt, cbrt, ln, |x|, (), ^, /, π
    await app.rightExprInput.click();
    await app.rightExprInput.fill('');
    await pressKeypad('Kosinüs', app.rightExprInput, 4);
    await app.page.keyboard.type('x');
    await expect(app.rightExprInput).toHaveValue('cos(x)');

    await app.rightExprInput.fill('');
    await pressKeypad('Karekök', app.rightExprInput, 5);
    await app.page.keyboard.type('x');
    await expect(app.rightExprInput).toHaveValue('sqrt(x)');

    await app.rightExprInput.fill('');
    await pressKeypad('Küpkök', app.rightExprInput, 5);
    await app.page.keyboard.type('x');
    await expect(app.rightExprInput).toHaveValue('cbrt(x)');

    await app.rightExprInput.fill('');
    await pressKeypad('Doğal logaritma', app.rightExprInput, 3);
    await app.page.keyboard.type('x+1');
    await expect(app.rightExprInput).toHaveValue('ln(x+1)');

    await app.rightExprInput.fill('');
    await pressKeypad('Mutlak değer', app.rightExprInput, 4);
    await app.page.keyboard.type('x');
    await expect(app.rightExprInput).toHaveValue('abs(x)');

    await app.rightExprInput.fill('');
    await pressKeypad('Parantez', app.rightExprInput, 1);
    await app.page.keyboard.type('x');
    await app.page.keyboard.press('ArrowRight');
    await pressKeypad('Üs', app.rightExprInput, 4);
    await app.page.keyboard.type('2');
    await pressKeypad('Bölü', app.rightExprInput, 6);
    await pressKeypad('Pi sabiti', app.rightExprInput, 7);
    await expect(app.rightExprInput).toHaveValue('(x)^2/π', { timeout: 2_000 });
    await expect(app.predictRegion.getByRole('alert')).toHaveCount(0);
  });

  test('3. Regresyon [PredictPanel rAF imleç yarışı]: Tuş takımı sonrası hızlı yazmada imleç geriye sıçramamalı', async ({
    app,
  }) => {
    await app.goto();
    await app.selectTab('3 Tahmin & Denklem');
    await app.keypadToggleButton.click();

    await app.rightExprInput.click();
    await app.rightExprInput.fill('(x)');
    // Beklemeden doğrudan Üs (^) -> klavyeden '2' -> Bölü (/) -> Pi (π)
    // PredictPanel.tsx:119'daki requestAnimationFrame setSelectionRange(4,4) yarış durumu
    // nedeniyle '2' yazıldıktan sonra imleç 4'e geri sıçrar ve '(x)^/π2' üretir.
    await app.keypadGroup.getByRole('button', { name: 'Üs', exact: true }).click();
    await app.page.keyboard.type('2');
    await app.keypadGroup.getByRole('button', { name: 'Bölü', exact: true }).click();
    await app.keypadGroup.getByRole('button', { name: 'Pi sabiti', exact: true }).click();

    await expect(app.rightExprInput).toHaveValue('(x)^2/π', { timeout: 2_000 });
  });

  test('4. Sınıf Tahmini kilidi (Sürekli: Hayır -> Türevlenebilir kilidi) ve Başlat ve Kanıtla', async ({
    app,
  }) => {
    await app.goto();
    await app.selectTab('3 Tahmin & Denklem');

    await app.predictionSwitch.click();
    await expect(app.predictionSwitch).toHaveAttribute('aria-checked', 'true');

    const startBtn = app.predictStartButton();
    await expect(startBtn).toHaveText('Başlat ve Kanıtla');
    await expect(startBtn).toBeDisabled();

    // Gizlilik kilidi
    await app.assertFourStepsHidden();
    await expect(app.formulaMath).toContainText('Gizli');

    const continuousPair = app.predictionGroup('Süreklilik');
    const diffPair = app.predictionGroup('Türevlenebilir');

    // Sürekli: Hayır -> Türevlenebilir: Evet kilitlenir ve Hayır seçili olur
    await continuousPair.getByRole('button', { name: 'Hayır' }).click();
    await expect(app.predictRegion.getByText('Süreksiz → Türevlenemez')).toBeVisible();
    await expect(diffPair.getByRole('button', { name: 'Evet' })).toBeDisabled();
    await expect(diffPair.getByRole('button', { name: 'Hayır' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(startBtn).toBeEnabled();

    // f₁(x) = sin(x), f(0) = 0, f₂(x) = x için doğru tahmin
    await app.leftExprInput.fill('sin(x)');
    await app.predictRegion.getByRole('button', { name: 'Sayı', exact: true }).click();
    await app.pzValueInput.fill('0');
    await app.rightExprInput.fill('x');

    await continuousPair.getByRole('button', { name: 'Evet' }).click();
    await expect(diffPair.getByRole('button', { name: 'Evet' })).toBeEnabled();
    await diffPair.getByRole('button', { name: 'Evet' }).click();

    await startBtn.click();

    await app.assertFourSteps([true, true, true, true]);
    await expect(app.predictRegion.getByText('Tahmin Doğru')).toBeVisible();
    await app.waitForStageOutcome('Tamamlandı');
  });
});
