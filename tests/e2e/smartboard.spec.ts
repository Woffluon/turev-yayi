import { expect, test } from './fixtures/app.fixture';

test.describe('Türev Yayı — Akıllı Tahta, HUD, Mikroskop ve Kısayollar', () => {
  test('1. Masaüstü akıllı tahta (1920×1080, 1366×768): sıfır kaydırma, 4 adımlı şerit, kanvaslar ve MEB kapsamı', async ({
    app,
  }) => {
    for (const viewport of [
      { width: 1920, height: 1080 },
      { width: 1366, height: 768 },
    ]) {
      await app.goto(viewport);
      await app.assertCanvasesRendered();

      await app.selectTab('1 Keşif');
      await app.assertFourStepBarVisibleUnclipped();
      await app.assertZeroOverflow(`${viewport.width}x${viewport.height} - 1 Keşif`);

      await app.selectTab('2 AYT Hesapla');
      await app.assertFourStepBarVisibleUnclipped();
      await app.assertZeroOverflow(`${viewport.width}x${viewport.height} - 2 AYT Hesapla`);

      await app.selectTab('3 Tahmin & Denklem');
      await app.assertZeroOverflow(`${viewport.width}x${viewport.height} - 3 Tahmin (Varsayılan)`);

      await app.keypadToggleButton.click();
      await expect(app.keypadGroup).toBeVisible();
      await app.assertZeroOverflow(`${viewport.width}x${viewport.height} - 3 Tahmin (Tuş Takımı)`);

      await app.predictionSwitch.click();
      await expect(app.predictionSwitch).toHaveAttribute('aria-checked', 'true');
      await app.assertZeroOverflow(
        `${viewport.width}x${viewport.height} - 3 Tahmin (Tuş Takımı + Sınıf Tahmini)`
      );
    }

    await app.assertNoSecondDerivativeText();
  });

  test('2. Responsive < 1280px (1024×768) ve Mobil (390×844): sıfır yatay taşma ve erişilebilir kontroller', async ({
    app,
  }) => {
    for (const viewport of [
      { width: 1024, height: 768 },
      { width: 390, height: 844 },
    ]) {
      await app.goto(viewport);
      await app.assertCanvasesRendered();

      for (const tabLabel of ['1 Keşif', '2 AYT Hesapla', '3 Tahmin & Denklem'] as const) {
        await app.selectTab(tabLabel);
        await app.assertFourStepBarVisibleUnclipped();
        await app.assertZeroOverflow(`${viewport.width}x${viewport.height} - ${tabLabel}`, false);
      }

      // Tuş Takımı mobilde de görünür ve taşmasız olmalı
      await app.keypadToggleButton.click();
      await expect(app.keypadGroup).toBeVisible();
      await app.assertZeroOverflow(`${viewport.width}x${viewport.height} - Tuş Takımı`, false);

      // Sahne Ayarları açılıp kapanabilmeli
      await app.settingsButton.click();
      await expect(app.settingsDialog).toBeVisible();
      await app.assertZeroOverflow(`${viewport.width}x${viewport.height} - Sahne Ayarları`, false);
      await app.page.keyboard.press('Escape');
      await expect(app.settingsDialog).toHaveCount(0);
    }
  });

  test('3. StageOverlayHud, TopBar (Kamera/Ses) ve 2B Mikroskop pointer taraması', async ({
    app,
  }) => {
    await app.goto({ width: 1920, height: 1080 });
    await app.assertCanvasesRendered();

    // Varsayılan minimal HUD durumu
    await expect(app.stageRegion.locator('.stage-hud-fps-chip')).toHaveCount(0);
    await expect(app.settingsDialog).toHaveCount(0);
    await expect(app.stageRegion.locator('.stage-hud-speed')).toContainText('km/s');

    // Sahne Ayarları: 3 lokomotif, 4 FATİH kalite kademesi, FPS anahtarı
    await app.settingsButton.click();
    await expect(app.settingsDialog).toBeVisible();

    const locoGroup = app.settingsDialog.getByRole('group', { name: 'Lokomotif Seçimi' });
    const qualityGroup = app.settingsDialog.getByRole('group', { name: 'Performans Kademesi' });
    const fpsSwitch = app.settingsDialog.getByRole('switch', { name: 'FPS Göstergesi' });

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

    await fpsSwitch.click();
    await expect(fpsSwitch).toHaveAttribute('aria-checked', 'true');
    await expect(app.stageRegion.locator('.stage-hud-fps-chip')).toBeVisible();

    await fpsSwitch.click();
    await expect(fpsSwitch).toHaveAttribute('aria-checked', 'false');
    await expect(app.stageRegion.locator('.stage-hud-fps-chip')).toHaveCount(0);

    // Esc ile kapatma
    await app.page.keyboard.press('Escape');
    await expect(app.settingsDialog).toHaveCount(0);

    // Tekrar açıp dışarı tıklayarak kapatma
    await app.settingsButton.click();
    await expect(app.settingsDialog).toBeVisible();
    await app.header.click();
    await expect(app.settingsDialog).toHaveCount(0);

    // TopBar Kamera döngüsü ve Ses aç/kapat
    await expect(app.cameraButton).toHaveAttribute('aria-label', 'Kamera: 3B');
    await app.cameraButton.click();
    await expect(app.cameraButton).toHaveAttribute('aria-label', 'Kamera: İç');
    await app.cameraButton.click();
    await expect(app.cameraButton).toHaveAttribute('aria-label', 'Kamera: Yan');
    await app.cameraButton.click();
    await expect(app.cameraButton).toHaveAttribute('aria-label', 'Kamera: 3B');

    await expect(app.soundButton).toHaveAttribute('aria-label', 'Ses Açık');
    await app.soundButton.click();
    await expect(app.soundButton).toHaveAttribute('aria-label', 'Ses Kapalı');
    await app.soundButton.click();
    await expect(app.soundButton).toHaveAttribute('aria-label', 'Ses Açık');

    // 2B Mikroskop tuvali üzerinde pointer tarama (sol, merkez x=0, sağ)
    const box = await app.microscopeCanvas.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await app.page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5);
      await app.page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
      await app.page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.5);
      await app.page.mouse.move(box.x - 10, box.y - 10);
    }
  });

  test('4. Klavye kısayolları (1/2/3/C/M/Space/R) ve input odak izolasyonu', async ({ app }) => {
    await app.goto({ width: 1366, height: 768 });
    await app.selectTab('3 Tahmin & Denklem');

    const initialCamLabel = await app.cameraButton.getAttribute('aria-label');
    const initialSoundLabel = await app.soundButton.getAttribute('aria-label');

    // Input odaklıyken 1/2/3/C/M/Space/R kısayolları tetiklenmemeli
    await app.leftExprInput.click();
    await app.leftExprInput.fill('');
    await app.leftExprInput.pressSequentially('123cm r ');
    await expect(app.leftExprInput).toHaveValue('123cm r ');
    await expect(app.page.getByRole('tab', { name: '3 Tahmin & Denklem' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await expect(app.cameraButton).toHaveAttribute('aria-label', initialCamLabel ?? '');
    await expect(app.soundButton).toHaveAttribute('aria-label', initialSoundLabel ?? '');
    await expect(app.stageRegion.getByText('Hazır')).toBeVisible();

    // Odağı input dışına çıkarıp kısayolları doğrula
    await app.header.click();

    await app.page.keyboard.press('1');
    await expect(app.page.getByRole('tab', { name: '1 Keşif' })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    await app.page.keyboard.press('2');
    await expect(app.page.getByRole('tab', { name: '2 AYT Hesapla' })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    await app.page.keyboard.press('3');
    await expect(app.page.getByRole('tab', { name: '3 Tahmin & Denklem' })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    await app.page.keyboard.press('c');
    await expect(app.cameraButton).not.toHaveAttribute('aria-label', initialCamLabel ?? '');

    await app.page.keyboard.press('m');
    await expect(app.soundButton).not.toHaveAttribute('aria-label', initialSoundLabel ?? '');

    // 1 Keşif P01'de Space ile başlat, R ile sıfırla
    await app.page.keyboard.press('1');
    await app.presetSelect.selectOption('P01');
    await app.page.keyboard.press('Space');
    await expect(app.stageRegion.getByText('Tamamlandı')).toBeVisible();

    await app.page.keyboard.press('r');
    await expect(app.stageRegion.getByText('Hazır')).toBeVisible();
  });
});
