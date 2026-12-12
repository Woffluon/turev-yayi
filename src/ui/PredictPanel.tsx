import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PRESETS } from '../math';
import { useAppStore } from '../store/useAppStore';
import type { PointValueSpec } from '../types/contracts';
import { FormulaDisplay } from './FormulaDisplay';
import { MathKeypad, applyKeypadAction, type KeypadActionId } from './MathKeypad';

type ActiveEquationField = 'left' | 'right';

interface PendingSelection {
  field: ActiveEquationField;
  value: string;
  cursor: number;
}

function parsePointZeroNumber(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (normalized.length === 0) return null;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

export function PredictPanel() {
  const spec = useAppStore((s) => s.spec);
  const errorMessage = useAppStore((s) => s.errorMessage);
  const activePresetId = useAppStore((s) => s.activePresetId);
  const prediction = useAppStore((s) => s.prediction);
  const simulationPhase = useAppStore((s) => s.simulationPhase);

  const selectPreset = useAppStore((s) => s.selectPreset);
  const setSpec = useAppStore((s) => s.setSpec);
  const setPredictionEnabled = useAppStore((s) => s.setPredictionEnabled);
  const setPredictionContinuous = useAppStore((s) => s.setPredictionContinuous);
  const setPredictionDifferentiable = useAppStore((s) => s.setPredictionDifferentiable);
  const startSimulation = useAppStore((s) => s.startSimulation);
  const resetSimulation = useAppStore((s) => s.resetSimulation);

  const [leftInput, setLeftInput] = useState(spec.leftExpr);
  const [rightInput, setRightInput] = useState(spec.rightExpr);
  const [pzMode, setPzMode] = useState<'defined' | 'undefined'>(spec.pointZero.kind);
  const [pzInput, setPzInput] = useState(
    spec.pointZero.kind === 'defined' ? String(spec.pointZero.value) : '0'
  );
  const [pzError, setPzError] = useState<string | null>(null);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [activeField, setActiveField] = useState<ActiveEquationField>('left');

  const leftRef = useRef<HTMLInputElement | null>(null);
  const rightRef = useRef<HTMLInputElement | null>(null);
  const pendingSelectionRef = useRef<PendingSelection | null>(null);

  useLayoutEffect(() => {
    const pending = pendingSelectionRef.current;
    if (!pending) return;

    const el = pending.field === 'left' ? leftRef.current : rightRef.current;
    pendingSelectionRef.current = null;

    if (!el || el.value !== pending.value) return;
    el.focus();
    el.setSelectionRange(pending.cursor, pending.cursor);
  }, [leftInput, rightInput]);

  useEffect(() => {
    setLeftInput(spec.leftExpr);
    setRightInput(spec.rightExpr);
    setPzMode(spec.pointZero.kind);
    if (spec.pointZero.kind === 'defined') {
      setPzInput(String(spec.pointZero.value));
    }
    setPzError(null);
  }, [activePresetId, spec.leftExpr, spec.rightExpr, spec.pointZero]);

  const commitSpec = (
    nextLeft: string,
    nextRight: string,
    nextPzMode: 'defined' | 'undefined',
    nextPzRaw: string
  ): void => {
    let pointZero: PointValueSpec = { kind: 'undefined' };
    if (nextPzMode === 'defined') {
      const parsed = parsePointZeroNumber(nextPzRaw);
      if (parsed === null) {
        setPzError('f(0) için geçerli bir sayı girin veya Tanımsız seçin.');
        return;
      }
      setPzError(null);
      pointZero = { kind: 'defined', value: parsed };
    } else {
      setPzError(null);
    }

    setSpec({
      leftExpr: nextLeft,
      pointZero,
      rightExpr: nextRight,
    });
  };

  const handleLeftChange = (value: string): void => {
    pendingSelectionRef.current = null;
    setLeftInput(value);
    commitSpec(value, rightInput, pzMode, pzInput);
  };

  const handleRightChange = (value: string): void => {
    pendingSelectionRef.current = null;
    setRightInput(value);
    commitSpec(leftInput, value, pzMode, pzInput);
  };

  const handlePzModeChange = (mode: 'defined' | 'undefined'): void => {
    setPzMode(mode);
    commitSpec(leftInput, rightInput, mode, pzInput);
  };

  const handlePzInputChange = (value: string): void => {
    setPzInput(value);
    if (pzMode !== 'defined') {
      setPzMode('defined');
    }
    commitSpec(leftInput, rightInput, 'defined', value);
  };

  const handleKeypadAction = (action: KeypadActionId): void => {
    const targetInput = activeField === 'left' ? leftRef.current : rightRef.current;
    const currentText = activeField === 'left' ? leftInput : rightInput;

    const start = targetInput?.selectionStart ?? currentText.length;
    const end = targetInput?.selectionEnd ?? currentText.length;

    const { nextValue, nextCursor } = applyKeypadAction(currentText, start, end, action);

    if (nextValue === currentText) {
      pendingSelectionRef.current = null;
      if (targetInput && targetInput.value === nextValue) {
        targetInput.focus();
        targetInput.setSelectionRange(nextCursor, nextCursor);
      }
      return;
    }

    if (activeField === 'left') {
      handleLeftChange(nextValue);
    } else {
      handleRightChange(nextValue);
    }

    pendingSelectionRef.current = {
      field: activeField,
      value: nextValue,
      cursor: nextCursor,
    };
  };

  const predictionIncomplete =
    prediction.enabled &&
    (prediction.predictedContinuous === null ||
      prediction.predictedDifferentiable === null);

  const combinedError = pzError ?? errorMessage;
  const canStart = !combinedError && !predictionIncomplete;

  const matchStatus = useMemo(() => {
    if (!prediction.enabled || !prediction.revealed) return null;
    if (prediction.resultMatch === 'correct') {
      return { cls: 'is-pass', text: 'Tahmin Doğru' };
    }
    if (prediction.resultMatch === 'partial') {
      return { cls: 'is-warn', text: 'Kısmen Doğru' };
    }
    if (prediction.resultMatch === 'wrong') {
      return { cls: 'is-fail', text: 'Tahmin Yanlış' };
    }
    return null;
  }, [prediction.enabled, prediction.revealed, prediction.resultMatch]);

  const handleReset = (): void => {
    resetSimulation();
    if (prediction.enabled && prediction.revealed) {
      setPredictionEnabled(true);
    }
  };

  return (
    <section className="media-frame control-card" aria-label="Tahmin ve Denklem Girişi">
      <div className="predict-toolbar">
        <select
          className="ui-select predict-preset-select"
          aria-label="Hazır örnek kısayolu"
          value={activePresetId ?? ''}
          onChange={(e) => {
            if (e.target.value) {
              selectPreset(e.target.value);
            }
          }}
        >
          <option value="">Hazır Örnek Seç…</option>
          {PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.id} · {preset.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          className={keypadOpen ? 'btn-chip is-active' : 'btn-chip'}
          aria-expanded={keypadOpen}
          onClick={() => setKeypadOpen((prev) => !prev)}
        >
          Tuş Takımı
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={prediction.enabled}
          className={
            prediction.enabled ? 'btn-chip snap-toggle is-active' : 'btn-chip snap-toggle'
          }
          onClick={() => setPredictionEnabled(!prediction.enabled)}
        >
          <span className="switch-dot" aria-hidden="true" />
          <span>Sınıf Tahmini</span>
        </button>
      </div>

      <div className="predict-eq-row">
        <label className="eq-input-group">
          <span className="eq-input-label">f₁(x) · x &lt; 0</span>
          <input
            ref={leftRef}
            type="text"
            className={
              activeField === 'left' ? 'ui-input eq-input is-focused-field' : 'ui-input eq-input'
            }
            value={leftInput}
            onFocus={() => setActiveField('left')}
            onChange={(e) => handleLeftChange(e.target.value)}
            placeholder="-x"
            spellCheck={false}
            autoComplete="off"
          />
        </label>

        <label className="eq-input-group">
          <span className="eq-input-label">f₂(x) · x &gt; 0</span>
          <input
            ref={rightRef}
            type="text"
            className={
              activeField === 'right' ? 'ui-input eq-input is-focused-field' : 'ui-input eq-input'
            }
            value={rightInput}
            onFocus={() => setActiveField('right')}
            onChange={(e) => handleRightChange(e.target.value)}
            placeholder="x"
            spellCheck={false}
            autoComplete="off"
          />
        </label>
      </div>

      <div className="predict-zero-row">
        <div className="pz-controls">
          <span className="eq-input-label">f(0) · x = 0</span>
          <div className="pz-mode-row">
            <button
              type="button"
              aria-pressed={pzMode === 'defined'}
              className={
                pzMode === 'defined' ? 'btn-chip pz-mode-btn is-active' : 'btn-chip pz-mode-btn'
              }
              onClick={() => handlePzModeChange('defined')}
            >
              Sayı
            </button>
            <button
              type="button"
              aria-pressed={pzMode === 'undefined'}
              className={
                pzMode === 'undefined' ? 'btn-chip pz-mode-btn is-active' : 'btn-chip pz-mode-btn'
              }
              onClick={() => handlePzModeChange('undefined')}
            >
              Tanımsız
            </button>
            <input
              type="text"
              inputMode="decimal"
              className="ui-input pz-value-input tabular-nums"
              aria-label="f(0) sayısal değeri"
              disabled={pzMode === 'undefined'}
              value={pzMode === 'undefined' ? '—' : pzInput}
              onChange={(e) => handlePzInputChange(e.target.value)}
            />
          </div>
        </div>

        <FormulaDisplay
          leftExpr={leftInput}
          pointZero={
            pzMode === 'undefined'
              ? { kind: 'undefined' }
              : { kind: 'defined', value: parsePointZeroNumber(pzInput) ?? 0 }
          }
          rightExpr={rightInput}
          hideJoint={prediction.enabled && !prediction.revealed}
          hiddenSide="none"
          compact
        />
      </div>

      {combinedError && (
        <div className="ui-error-line" role="alert">
          {combinedError}
        </div>
      )}

      {prediction.enabled && (
        <div className="prediction-box">
          <div className="prediction-row">
            <div className="prediction-group">
              <span className="prediction-label">Süreklilik</span>
              <div className="prediction-btn-pair">
                <button
                  type="button"
                  aria-pressed={prediction.predictedContinuous === true}
                  className={
                    prediction.predictedContinuous === true
                      ? 'btn-chip predict-choice is-active'
                      : 'btn-chip predict-choice'
                  }
                  onClick={() => setPredictionContinuous(true)}
                >
                  Evet
                </button>
                <button
                  type="button"
                  aria-pressed={prediction.predictedContinuous === false}
                  className={
                    prediction.predictedContinuous === false
                      ? 'btn-chip predict-choice is-active'
                      : 'btn-chip predict-choice'
                  }
                  onClick={() => setPredictionContinuous(false)}
                >
                  Hayır
                </button>
              </div>
            </div>

            <div className="prediction-group">
              <span className="prediction-label">Türevlenebilir</span>
              <div className="prediction-btn-pair">
                <button
                  type="button"
                  disabled={prediction.predictedContinuous === false}
                  aria-pressed={prediction.predictedDifferentiable === true}
                  className={
                    prediction.predictedDifferentiable === true
                      ? 'btn-chip predict-choice is-active'
                      : 'btn-chip predict-choice'
                  }
                  onClick={() => setPredictionDifferentiable(true)}
                >
                  Evet
                </button>
                <button
                  type="button"
                  aria-pressed={prediction.predictedDifferentiable === false}
                  className={
                    prediction.predictedDifferentiable === false
                      ? 'btn-chip predict-choice is-active'
                      : 'btn-chip predict-choice'
                  }
                  onClick={() => setPredictionDifferentiable(false)}
                >
                  Hayır
                </button>
              </div>
            </div>
          </div>

          {(prediction.predictedContinuous === false || matchStatus) && (
            <div className="prediction-meta-row">
              {prediction.predictedContinuous === false && (
                <span className="prediction-rule-note">Süreksiz → Türevlenemez</span>
              )}
              {matchStatus && (
                <span className={`prediction-match-badge ${matchStatus.cls}`}>
                  {matchStatus.text}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {keypadOpen && <MathKeypad onAction={handleKeypadAction} />}

      <div className="control-action-row">
        <div className="primary-actions predict-actions-full">
          <button
            type="button"
            className="btn-primary"
            disabled={!canStart}
            onClick={startSimulation}
          >
            {prediction.enabled
              ? 'Başlat ve Kanıtla'
              : simulationPhase === 'idle'
                ? 'Başlat'
                : 'Tekrar'}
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
