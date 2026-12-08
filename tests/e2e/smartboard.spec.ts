import { expect, test, type Locator, type Page } from '@playwright/test';

async function assertZeroViewportOverflow(page: Page, label: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }));

  expect(
    metrics.scrollWidth,
    `${label}: yatay taşma (${metrics.scrollWidth} > ${metrics.innerWidth})`
  ).toBeLessThanOrEqual(metrics.innerWidth);
  expect(
    metrics.scrollHeight,
    `${label}: dikey taşma (${metrics.scrollHeight} > ${metrics.innerHeight})`
  ).toBeLessThanOrEqual(metrics.innerHeight);
}

async function selectTab(page: Page, label: string): Promise<void> {
  const tab = page.getByRole('tab', { name: label });
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
}

function stepItem(page: Page, stepName: string): Locator {
  return page.getByRole('listitem', { name: new RegExp(`^${stepName}:`) });
}

async function assertCanvasesRendered(page: Page): Promise<void> {
  const stageCanvas = page.locator('.stage-pane canvas').first();
  const microscopeCanvas = page.locator('canvas.microscope-canvas');

  await expect(stageCanvas).toBeVisible();
  await expect(microscopeCanvas).toBeVisible();

  const stageBox = await stageCanvas.boundingBox();
  const scopeBox = await microscopeCanvas.boundingBox();

  expect(stageBox?.width ?? 0).toBeGreaterThan(0);
  expect(stageBox?.height ?? 0).toBeGreaterThan(0);
  expect(scopeBox?.width ?? 0).toBeGreaterThan(0);
  expect(scopeBox?.height ?? 0).toBeGreaterThan(0);
}

test.describe('Türev Yayı — Akıllı Tahta E2E Doğrulaması', () => {
  test('1. Sıfır kaydırma, çevrimdışı bütünlük, sıfır konsol hatası ve kanvas boyutları (SC-01, SC-04)', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const externalRequests: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('request', (req) => {
      const url = new URL(req.url());
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
          externalRequests.push(req.url());
        }
      }
    });

    for (const viewport of [
      { width: 1920, height: 1080 },
      { width: 1366, height: 768 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await expect(page.getByText('Türev Yayı')).toBeVisible();
      await assertCanvasesRendered(page);

      // 1 Keşif
      await selectTab(page, '1 Keşif');
      await assertZeroViewportOverflow(page, `${viewport.width}x${viewport.height} - 1 Keşif`);

      // 2 AYT Hesapla
      await selectTab(page, '2 AYT Hesapla');
      await assertZeroViewportOverflow(
        page,
        `${viewport.width}x${viewport.height} - 2 AYT Hesapla`
      );

      // 3 Tahmin & Denklem (kapalı ve açık MathKeypad + Sınıf Tahmini)
      await selectTab(page, '3 Tahmin & Denklem');
      await assertZeroViewportOverflow(
        page,
        `${viewport.width}x${viewport.height} - 3 Tahmin (Varsayılan)`
      );

      const keypadBtn = page.getByRole('button', { name: 'Tuş Takımı' });
      await keypadBtn.click();
      await expect(
        page.getByRole('group', { name: 'Dokunmatik Matematik Tuş Takımı' })
      ).toBeVisible();
      await assertZeroViewportOverflow(
        page,
        `${viewport.width}x${viewport.height} - 3 Tahmin (MathKeypad Açık)`
      );

      const predictSwitch = page.getByRole('switch', { name: 'Sınıf Tahmini' });
      await predictSwitch.click();
      await expect(predictSwitch).toHaveAttribute('aria-checked', 'true');
      await assertZeroViewportOverflow(
        page,
        `${viewport.width}x${viewport.height} - 3 Tahmin (MathKeypad + Sınıf Tahmini Açık)`
      );
    }

    const bodyText = await page.evaluate(() => document.body.innerText);
    expect(bodyText).not.toMatch(/f''|f′′|İkinci Türev/i);

    expect(
      externalRequests,
      `Harici ağ isteği tespit edildi: ${externalRequests.join(', ')}`
    ).toEqual([]);
    expect(consoleErrors, `Konsol hataları: ${consoleErrors.join(' | ')}`).toEqual([]);
    expect(pageErrors, `Sayfa hataları: ${pageErrors.join(' | ')}`).toEqual([]);
  });

  test('2. P01, P06 ve P11 akışları ve 4 adımlı doğrulama şeridi (SC-02)', async ({ page }) => {
    await page.goto('/');
    await selectTab(page, '1 Keşif');

    const presetSelect = page.getByLabel('Hazır örnek seçimi');
    const stageHud = page.locator('.stage-pane');

    // P01: differentiable -> Tamamlandı
    await presetSelect.selectOption('P01');
    await expect(stepItem(page, '1 Tanım')).toHaveAttribute('aria-label', '1 Tanım: Geçti');
    await expect(stepItem(page, '4 Türev')).toHaveAttribute('aria-label', '4 Türev: Geçti');
    await page.getByRole('button', { name: 'Başlat', exact: true }).click();
    await expect(stageHud.getByText('Tamamlandı')).toBeVisible();

    // P06: undefined_at_zero -> Kopma / Savrulma
    await page.getByRole('button', { name: 'Sıfırla', exact: true }).click();
    await presetSelect.selectOption('P06');
    await expect(stepItem(page, '1 Tanım')).toHaveAttribute('aria-label', '1 Tanım: Başarısız');
    await expect(stepItem(page, '2 Limit')).toHaveAttribute('aria-label', '2 Limit: Geçti');
    await expect(stepItem(page, '3 Süreklilik')).toHaveAttribute(
      'aria-label',
      '3 Süreklilik: Başarısız'
    );
    await page.getByRole('button', { name: 'Başlat', exact: true }).click();
    await expect(stageHud.getByText('Kopma / Savrulma')).toBeVisible();

    // P11: jump_discontinuity -> Kopma / Savrulma
    await page.getByRole('button', { name: 'Sıfırla', exact: true }).click();
    await presetSelect.selectOption('P11');
    await expect(stepItem(page, '1 Tanım')).toHaveAttribute('aria-label', '1 Tanım: Geçti');
    await expect(stepItem(page, '2 Limit')).toHaveAttribute('aria-label', '2 Limit: Başarısız');
    await page.getByRole('button', { name: 'Başlat', exact: true }).click();
    await expect(stageHud.getByText('Kopma / Savrulma')).toBeVisible();
  });

  test('3. P04 (abs(x)) 0.25× ağır çekim, 90° kırılma açısı ve savrulma kanıtı (SC-03)', async ({
    page,
  }) => {
    await page.goto('/');
    await selectTab(page, '1 Keşif');

    const presetSelect = page.getByLabel('Hazır örnek seçimi');
    const stageHud = page.locator('.stage-pane');

    await presetSelect.selectOption('P04');
    await expect(stepItem(page, '3 Süreklilik')).toHaveAttribute(
      'aria-label',
      '3 Süreklilik: Geçti'
    );
    await expect(stepItem(page, '4 Türev')).toHaveAttribute('aria-label', '4 Türev: Başarısız');

    await page.getByRole('button', { name: 'Başlat', exact: true }).click();
    await expect(stageHud.getByText('0.25× Ağır Çekim')).toBeVisible();
    await expect(stageHud.getByText(/90\.?0?°/)).toBeVisible();

    await page.screenshot({ path: 'test-results/p04-slowmo-kink.png' });

    await expect(stageHud.getByText('Kopma / Savrulma')).toBeVisible();
  });

  test('4. 3 Tahmin & Denklem: Sınıf Tahmin Modu, Süreksiz kilidi ve MathKeypad akışı (US1)', async ({
    page,
  }) => {
    await page.goto('/');
    await selectTab(page, '3 Tahmin & Denklem');

    const predictSwitch = page.getByRole('switch', { name: 'Sınıf Tahmini' });
    await predictSwitch.click();
    await expect(predictSwitch).toHaveAttribute('aria-checked', 'true');

    // Gizlilik kilidi doğrulaması
    await expect(stepItem(page, '1 Tanım')).toHaveAttribute('aria-label', '1 Tanım: Gizli');
    await expect(stepItem(page, '4 Türev')).toHaveAttribute('aria-label', '4 Türev: Gizli');
    await expect(page.getByRole('math', { name: 'Parçalı fonksiyon formülü' })).toContainText(
      'Gizli'
    );

    // Süreksiz -> Türevlenemez otomatik kilidi
    const predictionBox = page.locator('.prediction-box');
    const continuousPair = predictionBox.locator('.prediction-group').nth(0);
    const diffPair = predictionBox.locator('.prediction-group').nth(1);

    await continuousPair.getByRole('button', { name: 'Hayır' }).click();
    await expect(predictionBox.getByText('Süreksiz → Türevlenemez')).toBeVisible();
    await expect(diffPair.getByRole('button', { name: 'Evet' })).toBeDisabled();
    await expect(diffPair.getByRole('button', { name: 'Hayır' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    // MathKeypad ile f₁(x) = sin(x) girişi
    await page.getByRole('button', { name: 'Tuş Takımı' }).click();
    const keypad = page.getByRole('group', { name: 'Dokunmatik Matematik Tuş Takımı' });
    await expect(keypad).toBeVisible();

    const leftInput = page.getByLabel(/f₁\(x\)/);
    const rightInput = page.getByLabel(/f₂\(x\)/);
    const pzNumberBtn = page.getByRole('button', { name: 'Sayı', exact: true });
    const pzInput = page.getByLabel('f(0) sayısal değeri');

    await leftInput.click();
    await leftInput.fill('');
    await keypad.getByRole('button', { name: 'Sinüs', exact: true }).click();
    await expect
      .poll(() => leftInput.evaluate((el) => (el as HTMLInputElement).selectionStart))
      .toBe(4);
    await page.keyboard.type('x');
    await expect(leftInput).toHaveValue('sin(x)');

    await pzNumberBtn.click();
    await pzInput.fill('0');

    await rightInput.click();
    await rightInput.fill('x');

    // Sürekli + Türevlenebilir tahmini ve Başlat ve Kanıtla
    await continuousPair.getByRole('button', { name: 'Evet' }).click();
    await diffPair.getByRole('button', { name: 'Evet' }).click();

    await page.getByRole('button', { name: 'Başlat ve Kanıtla' }).click();

    await expect(stepItem(page, '1 Tanım')).toHaveAttribute('aria-label', '1 Tanım: Geçti');
    await expect(stepItem(page, '4 Türev')).toHaveAttribute('aria-label', '4 Türev: Geçti');
    await expect(predictionBox.getByText('Tahmin Doğru')).toBeVisible();
    await expect(page.locator('.stage-pane').getByText('Tamamlandı')).toBeVisible();
  });

  test('5. 2 AYT Hesapla: Test Et öncesi gizlilik, yanlışta kaza, A01 m=2 n=1 ile varış (US4)', async ({
    page,
  }) => {
    await page.goto('/');
    await selectTab(page, '2 AYT Hesapla');

    await page.getByRole('button', { name: 'A01', exact: true }).click();

    // Test Et öncesi gizlilik
    await expect(stepItem(page, '1 Tanım')).toHaveAttribute('aria-label', '1 Tanım: Gizli');
    await expect(stepItem(page, '4 Türev')).toHaveAttribute('aria-label', '4 Türev: Gizli');
    await expect(page.getByRole('math', { name: 'Parçalı fonksiyon formülü' })).toContainText(
      'Gizli'
    );
    await expect(page.locator('.ayt-feedback')).toHaveCount(0);

    const mInput = page.getByLabel('m (Eğim)');
    const nInput = page.getByLabel('n (Kesişim)');
    const stageHud = page.locator('.stage-pane');

    // Yanlış giriş: m=1, n=0 -> kaza
    await mInput.fill('1');
    await nInput.fill('0');
    await page.getByRole('button', { name: 'Test Et' }).click();

    const feedback = page.locator('.ayt-feedback');
    await expect(feedback).toBeVisible();
    await expect(feedback).toHaveClass(/is-fail/);
    await expect(stageHud.getByText('Kopma / Savrulma')).toBeVisible();

    // Sıfırla + doğru giriş: A01 için m=2, n=1 -> başarıyla varış
    await page.getByRole('button', { name: 'Sıfırla', exact: true }).click();
    await mInput.fill('2');
    await nInput.fill('1');
    await page.getByRole('button', { name: 'Test Et' }).click();

    await expect(feedback).toHaveClass(/is-pass/);
    await expect(feedback.getByText('Doğru: Süreklilik ve türev eşitliği sağlandı.')).toBeVisible();
    await expect(stepItem(page, '4 Türev')).toHaveAttribute('aria-label', '4 Türev: Geçti');
    await expect(stageHud.getByText('Tamamlandı')).toBeVisible();
  });

  test('6. Responsive < 1280px (1024×768) ve klavye kısayolları izolasyonu (REQ-18)', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/');
    await expect(page.getByText('Türev Yayı')).toBeVisible();
    await assertCanvasesRendered(page);

    // Girdi odaklıyken 1/2/3/C/M engellenmemeli
    await selectTab(page, '3 Tahmin & Denklem');
    const cameraBtn = page.getByRole('button', { name: /^Kamera:/ });
    const soundBtn = page.getByRole('button', { name: /^Ses / });
    const initialCamLabel = await cameraBtn.getAttribute('aria-label');
    const initialSoundLabel = await soundBtn.getAttribute('aria-label');

    const leftInput = page.getByLabel(/f₁\(x\)/);
    await leftInput.click();
    await leftInput.fill('');
    await leftInput.pressSequentially('123cm');
    await expect(leftInput).toHaveValue('123cm');
    await expect(page.getByRole('tab', { name: '3 Tahmin & Denklem' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await expect(cameraBtn).toHaveAttribute('aria-label', initialCamLabel ?? '');
    await expect(soundBtn).toHaveAttribute('aria-label', initialSoundLabel ?? '');

    // Odağı input dışına çıkarıp kısayolları doğrula
    await page.locator('header.topbar').click();

    await page.keyboard.press('1');
    await expect(page.getByRole('tab', { name: '1 Keşif' })).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('2');
    await expect(page.getByRole('tab', { name: '2 AYT Hesapla' })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    await page.keyboard.press('3');
    await expect(page.getByRole('tab', { name: '3 Tahmin & Denklem' })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    await page.keyboard.press('c');
    await expect(cameraBtn).not.toHaveAttribute('aria-label', initialCamLabel ?? '');

    await page.keyboard.press('m');
    await expect(soundBtn).not.toHaveAttribute('aria-label', initialSoundLabel ?? '');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('7. StageOverlayHud: Lokomotif ve FATİH kalite kademesi seçimi, sıfır taşma ve çevrimdışı bütünlük', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const externalRequests: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('request', (req) => {
      const url = new URL(req.url());
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
          externalRequests.push(req.url());
        }
      }
    });

    for (const viewport of [
      { width: 1920, height: 1080 },
      { width: 1366, height: 768 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await assertCanvasesRendered(page);

      // Varsayılan olarak FPS ve ayarlar popover'ı gizli olmalı (minimal 3B ekran)
      await expect(page.locator('.stage-hud-fps-chip')).toHaveCount(0);
      await expect(page.getByRole('dialog', { name: 'Sahne Ayarları' })).toHaveCount(0);
      await expect(page.locator('.stage-hud-speed')).toContainText('km/s');

      // Sağ üstteki ayarlar (⚙) butonunu aç
      const settingsBtn = page.getByRole('button', { name: 'Sahne Ayarları' });
      await expect(settingsBtn).toBeVisible();
      await settingsBtn.click();

      const settingsDialog = page.getByRole('dialog', { name: 'Sahne Ayarları' });
      await expect(settingsDialog).toBeVisible();

      const locoGroup = settingsDialog.getByRole('group', { name: 'Lokomotif Seçimi' });
      const qualityGroup = settingsDialog.getByRole('group', { name: 'Performans Kademesi' });
      const fpsSwitch = settingsDialog.getByRole('switch', { name: 'FPS Göstergesi' });

      await expect(locoGroup).toBeVisible();
      await expect(qualityGroup).toBeVisible();
      await expect(fpsSwitch).toHaveAttribute('aria-checked', 'false');

      for (const locoLabel of ['Dizel', 'Banliyö', 'Buharlı'] as const) {
        const btn = locoGroup.getByRole('button', { name: locoLabel, exact: true });
        await btn.click();
        await expect(btn).toHaveAttribute('aria-pressed', 'true');
      }

      for (const tierLabel of ['Faz 1', 'Faz 2', 'Faz 3-4', 'Oto'] as const) {
        const btn = qualityGroup.getByRole('button', { name: tierLabel, exact: true });
        await btn.click();
        await expect(btn).toHaveAttribute('aria-pressed', 'true');
      }

      // FPS özel olarak açıldığında görünür, kapatıldığında tekrar gizlenir
      await fpsSwitch.click();
      await expect(fpsSwitch).toHaveAttribute('aria-checked', 'true');
      await expect(page.locator('.stage-hud-fps-chip')).toBeVisible();
      await fpsSwitch.click();
      await expect(fpsSwitch).toHaveAttribute('aria-checked', 'false');
      await expect(page.locator('.stage-hud-fps-chip')).toHaveCount(0);

      await settingsBtn.click();
      await expect(settingsDialog).toHaveCount(0);

      await assertZeroViewportOverflow(
        page,
        `${viewport.width}x${viewport.height} - StageOverlayHud`
      );
    }

    expect(externalRequests).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
