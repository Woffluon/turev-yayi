import { expect, type Locator, type Page } from '@playwright/test';

export type AppTabLabel = '1 Keşif' | '2 AYT Hesapla' | '3 Tahmin & Denklem';
export type StepStatus = 'Geçti' | 'Başarısız' | 'Gizli';

export class TurevAppPage {
  readonly page: Page;
  readonly header: Locator;
  readonly stageRegion: Locator;
  readonly microscopeRegion: Locator;
  readonly microscopeCanvas: Locator;
  readonly formulaMath: Locator;
  readonly cameraButton: Locator;
  readonly soundButton: Locator;

  readonly exploreRegion: Locator;
  readonly categorySelect: Locator;
  readonly presetSelect: Locator;
  readonly prevPresetButton: Locator;
  readonly nextPresetButton: Locator;
  readonly snapSwitch: Locator;

  readonly aytRegion: Locator;
  readonly aytTestButton: Locator;
  readonly aytHintButton: Locator;
  readonly aytResetButton: Locator;

  readonly predictRegion: Locator;
  readonly predictQuickPreset: Locator;
  readonly keypadToggleButton: Locator;
  readonly keypadGroup: Locator;
  readonly predictionSwitch: Locator;
  readonly leftExprInput: Locator;
  readonly rightExprInput: Locator;
  readonly pzValueInput: Locator;

  readonly settingsButton: Locator;
  readonly settingsDialog: Locator;

  constructor(page: Page) {
    this.page = page;
    this.header = page.getByRole('banner');
    this.stageRegion = page.getByRole('region', { name: '3B Aydınlık Stüdyo Sahnesi' });
    this.microscopeRegion = page.getByRole('region', {
      name: "2B Eklem Mikroskobu ve f, f' Grafik Paneli",
    });
    this.microscopeCanvas = page.getByLabel(
      "1000x x = 0 Eklem Mikroskobu ile f(x) ve f'(x) grafikleri"
    );
    this.formulaMath = page.getByRole('math', { name: 'Parçalı fonksiyon formülü' });
    this.cameraButton = page.getByRole('button', { name: /^Kamera:/ });
    this.soundButton = page.getByRole('button', { name: /^Ses / });

    this.exploreRegion = page.getByRole('region', { name: 'Keşif Kontrolleri' });
    this.categorySelect = this.exploreRegion.getByLabel('Fonksiyon kategorisi');
    this.presetSelect = this.exploreRegion.getByLabel('Hazır örnek seçimi');
    this.prevPresetButton = this.exploreRegion.getByRole('button', { name: 'Önceki örnek' });
    this.nextPresetButton = this.exploreRegion.getByRole('button', { name: 'Sonraki örnek' });
    this.snapSwitch = this.exploreRegion.getByRole('switch', { name: 'Yumuşak Yakalama' });

    this.aytRegion = page.getByRole('region', { name: 'AYT Hesaplama Görevi' });
    this.aytTestButton = this.aytRegion.getByRole('button', { name: 'Test Et', exact: true });
    this.aytHintButton = this.aytRegion.getByRole('button', { name: /İpucu/ });
    this.aytResetButton = this.aytRegion.getByRole('button', { name: 'Sıfırla', exact: true });

    this.predictRegion = page.getByRole('region', { name: 'Tahmin ve Denklem Girişi' });
    this.predictQuickPreset = this.predictRegion.getByLabel('Hazır örnek kısayolu');
    this.keypadToggleButton = this.predictRegion.getByRole('button', {
      name: 'Tuş Takımı',
      exact: true,
    });
    this.keypadGroup = page.getByRole('group', { name: 'Dokunmatik Matematik Tuş Takımı' });
    this.predictionSwitch = this.predictRegion.getByRole('switch', { name: 'Sınıf Tahmini' });
    this.leftExprInput = this.predictRegion.getByLabel(/f₁\(x\)/);
    this.rightExprInput = this.predictRegion.getByLabel(/f₂\(x\)/);
    this.pzValueInput = this.predictRegion.getByLabel('f(0) sayısal değeri');

    this.settingsButton = this.stageRegion.getByRole('button', { name: 'Sahne Ayarları' });
    this.settingsDialog = this.stageRegion.getByRole('dialog', { name: 'Sahne Ayarları' });
  }

  async goto(viewport?: { width: number; height: number }): Promise<void> {
    if (viewport) {
      await this.page.setViewportSize(viewport);
    }
    await this.page.goto('/');
    await expect(this.page.getByText('Türev Yayı')).toBeVisible();
  }

  async selectTab(label: AppTabLabel): Promise<void> {
    const tab = this.page.getByRole('tab', { name: label });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }

  stepItem(stepName: '1 Tanım' | '2 Limit' | '3 Süreklilik' | '4 Türev'): Locator {
    return this.microscopeRegion.getByRole('listitem', { name: new RegExp(`^${stepName}:`) });
  }

  async assertFourSteps(expected: readonly [boolean, boolean, boolean, boolean]): Promise<void> {
    const labels: readonly ('1 Tanım' | '2 Limit' | '3 Süreklilik' | '4 Türev')[] = [
      '1 Tanım',
      '2 Limit',
      '3 Süreklilik',
      '4 Türev',
    ];
    for (let i = 0; i < labels.length; i++) {
      const status: StepStatus = expected[i] ? 'Geçti' : 'Başarısız';
      await expect(this.stepItem(labels[i])).toHaveAttribute('aria-label', `${labels[i]}: ${status}`);
    }
  }

  async assertFourStepsHidden(): Promise<void> {
    for (const label of ['1 Tanım', '2 Limit', '3 Süreklilik', '4 Türev'] as const) {
      await expect(this.stepItem(label)).toHaveAttribute('aria-label', `${label}: Gizli`);
    }
  }

  async assertCanvasesRendered(): Promise<void> {
    const stageCanvas = this.stageRegion.locator('canvas').first();
    await expect(stageCanvas).toBeVisible();
    await expect(this.microscopeCanvas).toBeVisible();

    const stageBox = await stageCanvas.boundingBox();
    const scopeBox = await this.microscopeCanvas.boundingBox();
    expect(stageBox?.width ?? 0).toBeGreaterThan(0);
    expect(stageBox?.height ?? 0).toBeGreaterThan(0);
    expect(scopeBox?.width ?? 0).toBeGreaterThan(0);
    expect(scopeBox?.height ?? 0).toBeGreaterThan(0);
  }

  async assertZeroOverflow(label: string, checkVertical = true): Promise<void> {
    const metrics = await this.page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }));

    expect(
      metrics.scrollWidth,
      `${label}: yatay taşma (${metrics.scrollWidth} > ${metrics.innerWidth})`
    ).toBeLessThanOrEqual(metrics.innerWidth);

    if (checkVertical) {
      expect(
        metrics.scrollHeight,
        `${label}: dikey taşma (${metrics.scrollHeight} > ${metrics.innerHeight})`
      ).toBeLessThanOrEqual(metrics.innerHeight);
    }
  }

  async assertFourStepBarVisibleUnclipped(): Promise<void> {
    const bar = this.microscopeRegion.getByRole('list', { name: '4 Adımlı Doğrulama Şeridi' });
    await expect(bar).toBeVisible();
    const metrics = await bar.evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      rect: el.getBoundingClientRect(),
      innerWidth: window.innerWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
    expect(metrics.rect.right).toBeLessThanOrEqual(metrics.innerWidth + 1);
  }

  async assertNoSecondDerivativeText(): Promise<void> {
    const bodyText = await this.page.evaluate(() => document.body.innerText);
    expect(bodyText).not.toMatch(/f''|f′′|İkinci Türev/i);
  }

  exploreStartButton(): Locator {
    return this.exploreRegion.getByRole('button', { name: /^(Başlat|Tekrar)$/, exact: true });
  }

  exploreResetButton(): Locator {
    return this.exploreRegion.getByRole('button', { name: 'Sıfırla', exact: true });
  }

  predictStartButton(): Locator {
    return this.predictRegion.getByRole('button', {
      name: /^(Başlat ve Kanıtla|Başlat|Tekrar)$/,
      exact: true,
    });
  }

  predictResetButton(): Locator {
    return this.predictRegion.getByRole('button', { name: 'Sıfırla', exact: true });
  }

  predictionGroup(label: 'Süreklilik' | 'Türevlenebilir'): Locator {
    return this.predictRegion.locator('.prediction-group').filter({ hasText: label });
  }

  async waitForStageOutcome(outcome: 'Tamamlandı' | 'Kopma / Savrulma'): Promise<void> {
    await expect(this.stageRegion.getByText(outcome)).toBeVisible({ timeout: 90_000 });
  }
}
