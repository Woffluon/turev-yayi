import { useMemo, useState } from 'react';
import { PRESETS } from '../math';
import { useAppStore } from '../store/useAppStore';
import type { FunctionFamily } from '../types/contracts';
import { FormulaDisplay } from './FormulaDisplay';

type FamilyFilter = 'all' | FunctionFamily;

const FAMILY_OPTIONS: readonly { value: FamilyFilter; label: string }[] = [
  { value: 'all', label: 'Tümü (14)' },
  { value: 'sabit', label: 'Sabit' },
  { value: 'polinom', label: 'Polinom' },
  { value: 'mutlak', label: 'Mutlak Değer' },
  { value: 'rasyonel', label: 'Rasyonel' },
  { value: 'koklu', label: 'Köklü' },
  { value: 'ustel', label: 'Üstel' },
  { value: 'logaritmik', label: 'Logaritmik' },
  { value: 'trigonometrik', label: 'Trigonometrik' },
];

function formatParamValue(val: number): string {
  const clean = Math.abs(val) < 1e-6 ? 0 : Math.round(val * 100) / 100;
  return clean.toFixed(2).replace(/\.?0+$/, '');
}

export function ExplorePanel() {
  const [familyFilter, setFamilyFilter] = useState<FamilyFilter>('all');

  const spec = useAppStore((s) => s.spec);
  const activePresetId = useAppStore((s) => s.activePresetId);
  const exploreBaseSpec = useAppStore((s) => s.exploreBaseSpec);
  const exploreParams = useAppStore((s) => s.exploreParams);
  const simulationPhase = useAppStore((s) => s.simulationPhase);

  const selectPreset = useAppStore((s) => s.selectPreset);
  const updateExploreParams = useAppStore((s) => s.updateExploreParams);
  const resetExploreParams = useAppStore((s) => s.resetExploreParams);
  const startSimulation = useAppStore((s) => s.startSimulation);
  const resetSimulation = useAppStore((s) => s.resetSimulation);

  const filteredPresets = useMemo(() => {
    if (familyFilter === 'all') return PRESETS;
    return PRESETS.filter((p) => p.family === familyFilter);
  }, [familyFilter]);

  const currentPresetId = useMemo(() => {
    if (activePresetId && filteredPresets.some((p) => p.id === activePresetId)) {
      return activePresetId;
    }
    return filteredPresets[0]?.id ?? '';
  }, [activePresetId, filteredPresets]);

  const currentIndex = filteredPresets.findIndex((p) => p.id === currentPresetId);

  const handleCategoryChange = (nextFamily: FamilyFilter): void => {
    setFamilyFilter(nextFamily);
    const nextList =
      nextFamily === 'all' ? PRESETS : PRESETS.filter((p) => p.family === nextFamily);
    if (nextList.length > 0 && !nextList.some((p) => p.id === activePresetId)) {
      selectPreset(nextList[0].id);
    }
  };

  const stepPreset = (delta: -1 | 1): void => {
    if (filteredPresets.length === 0) return;
    const baseIdx = currentIndex >= 0 ? currentIndex : 0;
    const nextIdx = (baseIdx + delta + filteredPresets.length) % filteredPresets.length;
    selectPreset(filteredPresets[nextIdx].id);
  };

  const isPointZeroUndefined =
    exploreParams.pointZeroMode === 'undefined' ||
    (exploreParams.pointZeroMode === 'auto' &&
      exploreBaseSpec.pointZero.kind === 'undefined');

  const effectivePointZeroVal =
    exploreParams.pointZeroMode === 'number'
      ? exploreParams.pointZeroValue
      : exploreBaseSpec.pointZero.kind === 'defined'
        ? exploreBaseSpec.pointZero.value * exploreParams.a
        : 0;

  const handleReset = (): void => {
    if (simulationPhase !== 'idle') {
      resetSimulation();
    } else {
      resetExploreParams();
    }
  };

  return (
    <section className="media-frame control-card" aria-label="Keşif Kontrolleri">
      <div className="preset-toolbar">
        <select
          className="ui-select preset-category-select"
          aria-label="Fonksiyon kategorisi"
          value={familyFilter}
          onChange={(e) => handleCategoryChange(e.target.value as FamilyFilter)}
        >
          {FAMILY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          className="ui-select preset-item-select"
          aria-label="Hazır örnek seçimi"
          value={currentPresetId}
          onChange={(e) => selectPreset(e.target.value)}
        >
          {filteredPresets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.id} · {preset.name}
              {preset.note ? ` (${preset.note})` : ''}
            </option>
          ))}
        </select>

        <div className="preset-nav-group">
          <button
            type="button"
            className="btn-chip preset-step-btn"
            onClick={() => stepPreset(-1)}
            aria-label="Önceki örnek"
            title="Önceki örnek"
          >
            ‹
          </button>
          <button
            type="button"
            className="btn-chip preset-step-btn"
            onClick={() => stepPreset(1)}
            aria-label="Sonraki örnek"
            title="Sonraki örnek"
          >
            ›
          </button>
        </div>
      </div>

      <FormulaDisplay
        leftExpr={spec.leftExpr}
        pointZero={spec.pointZero}
        rightExpr={spec.rightExpr}
      />

      <div className="slider-grid">
        <label className="slider-field">
          <span className="slider-header">
            <span>c (Yükseklik)</span>
            <strong className="tabular-nums">{formatParamValue(exploreParams.c)}</strong>
          </span>
          <input
            type="range"
            className="ui-range"
            min={-3}
            max={3}
            step={0.05}
            value={exploreParams.c}
            onChange={(e) => updateExploreParams({ c: Number(e.target.value) })}
          />
        </label>

        <label className="slider-field">
          <span className="slider-header">
            <span>b (Sağ Eğim)</span>
            <strong className="tabular-nums">{formatParamValue(exploreParams.b)}</strong>
          </span>
          <input
            type="range"
            className="ui-range"
            min={-3}
            max={3}
            step={0.05}
            value={exploreParams.b}
            onChange={(e) => updateExploreParams({ b: Number(e.target.value) })}
          />
        </label>

        <label className="slider-field">
          <span className="slider-header">
            <span>a (Ölçek)</span>
            <strong className="tabular-nums">{formatParamValue(exploreParams.a)}</strong>
          </span>
          <input
            type="range"
            className="ui-range"
            min={-2}
            max={2}
            step={0.05}
            value={exploreParams.a}
            onChange={(e) => updateExploreParams({ a: Number(e.target.value) })}
          />
        </label>

        <div className="slider-field">
          <div className="slider-header">
            <span>f(0) Nokta</span>
            <div className="point-zero-inline">
              <button
                type="button"
                aria-pressed={!isPointZeroUndefined}
                className={
                  !isPointZeroUndefined
                    ? 'mini-pill-btn is-active'
                    : 'mini-pill-btn'
                }
                onClick={() =>
                  updateExploreParams({
                    pointZeroMode: 'number',
                    pointZeroValue: effectivePointZeroVal,
                  })
                }
              >
                Sayı ({formatParamValue(effectivePointZeroVal)})
              </button>
              <button
                type="button"
                aria-pressed={isPointZeroUndefined}
                className={
                  isPointZeroUndefined
                    ? 'mini-pill-btn is-active'
                    : 'mini-pill-btn'
                }
                onClick={() => updateExploreParams({ pointZeroMode: 'undefined' })}
              >
                Tanımsız
              </button>
            </div>
          </div>
          <input
            type="range"
            className="ui-range"
            aria-label="f(0) değeri"
            min={-3}
            max={3}
            step={0.05}
            disabled={isPointZeroUndefined}
            value={effectivePointZeroVal}
            onChange={(e) =>
              updateExploreParams({
                pointZeroMode: 'number',
                pointZeroValue: Number(e.target.value),
              })
            }
          />
        </div>
      </div>

      <div className="control-action-row">
        <button
          type="button"
          role="switch"
          aria-checked={exploreParams.snapEnabled}
          className={
            exploreParams.snapEnabled ? 'btn-chip snap-toggle is-active' : 'btn-chip snap-toggle'
          }
          onClick={() =>
            updateExploreParams({ snapEnabled: !exploreParams.snapEnabled })
          }
        >
          <span className="switch-dot" aria-hidden="true" />
          <span>Yumuşak Yakalama</span>
        </button>

        <div className="primary-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={startSimulation}
          >
            {simulationPhase === 'idle' ? 'Başlat' : 'Tekrar'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleReset}
          >
            Sıfırla
          </button>
        </div>
      </div>
    </section>
  );
}
