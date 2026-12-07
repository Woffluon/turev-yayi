import { useMemo, useState } from 'react';
import { AYT_TASKS } from '../math';
import { useAppStore } from '../store/useAppStore';
import type { AytParamName, AytTask, TrackAnalysis } from '../types/contracts';
import { FormulaDisplay } from './FormulaDisplay';

function buildStepFeedback(task: AytTask, analysis: TrackAnalysis): {
  passed: boolean;
  summary: string;
  steps: { label: string; ok: boolean }[];
} {
  const { checklist } = analysis;
  const steps = [
    { label: '1 Tanım', ok: checklist.step1Defined },
    { label: '2 Limit', ok: checklist.step2LimitEqual },
    { label: '3 Süreklilik', ok: checklist.step3Continuous },
    { label: '4 Türev', ok: checklist.step4Differentiable },
  ];

  const passed =
    task.targetGoal === 'differentiable'
      ? checklist.step4Differentiable
      : checklist.step3Continuous;

  if (passed) {
    return {
      passed: true,
      summary:
        task.targetGoal === 'differentiable'
          ? 'Doğru: Süreklilik ve türev eşitliği sağlandı.'
          : 'Doğru: f(0) değeri limitle birleşerek sürekliliği sağladı.',
      steps,
    };
  }

  if (!checklist.step1Defined) {
    return { passed: false, summary: '1. Adım başarısız: f(0) tanımlı değil.', steps };
  }
  if (!checklist.step2LimitEqual) {
    return {
      passed: false,
      summary: '2. Adım başarısız: Sağ ve sol limitler eşit değil.',
      steps,
    };
  }
  if (!checklist.step3Continuous) {
    return {
      passed: false,
      summary: '3. Adım başarısız: f(0) değeri limite eşit değil.',
      steps,
    };
  }
  return {
    passed: false,
    summary: '4. Adım başarısız: Sürekli ancak sağ ve sol türevler eşit değil.',
    steps,
  };
}

export function AytPanel() {
  const [showHint, setShowHint] = useState(false);

  const spec = useAppStore((s) => s.spec);
  const analysis = useAppStore((s) => s.analysis);
  const errorMessage = useAppStore((s) => s.errorMessage);
  const aytState = useAppStore((s) => s.aytState);
  const simulationPhase = useAppStore((s) => s.simulationPhase);

  const selectAytTask = useAppStore((s) => s.selectAytTask);
  const setAytParam = useAppStore((s) => s.setAytParam);
  const testAytSolution = useAppStore((s) => s.testAytSolution);
  const resetSimulation = useAppStore((s) => s.resetSimulation);

  const activeTask = useMemo(
    () => AYT_TASKS.find((t) => t.id === aytState.selectedTaskId) ?? AYT_TASKS[0],
    [aytState.selectedTaskId]
  );

  const feedback = useMemo(() => {
    if (!aytState.tested || !activeTask) return null;
    return buildStepFeedback(activeTask, analysis);
  }, [aytState.tested, activeTask, analysis]);

  if (!activeTask) return null;

  const handleSelectTask = (taskId: string): void => {
    setShowHint(false);
    selectAytTask(taskId);
  };

  const stepParam = (name: AytParamName, delta: number, min: number, max: number): void => {
    const current = aytState.paramValues[name] ?? 0;
    const next = Math.max(min, Math.min(max, Math.round((current + delta) * 100) / 100));
    setAytParam(name, next);
  };

  const handleReset = (): void => {
    if (simulationPhase !== 'idle') {
      resetSimulation();
    } else {
      setShowHint(false);
      selectAytTask(activeTask.id);
    }
  };

  return (
    <section className="media-frame control-card" aria-label="AYT Hesaplama Görevi">
      <div className="ayt-task-tabs" role="group" aria-label="AYT Görev Seçici">
        {AYT_TASKS.map((task) => {
          const isSelected = task.id === activeTask.id;
          return (
            <button
              key={task.id}
              type="button"
              aria-pressed={isSelected}
              className={isSelected ? 'btn-chip ayt-task-pill is-active' : 'btn-chip ayt-task-pill'}
              onClick={() => handleSelectTask(task.id)}
              title={task.title}
            >
              {task.id}
            </button>
          );
        })}
      </div>

      <div className="ayt-prompt-box">
        <div className="ayt-task-title">
          {activeTask.id} · {activeTask.title}
        </div>
        <p className="ayt-task-prompt">{activeTask.prompt}</p>
      </div>

      <FormulaDisplay
        leftExpr={spec.leftExpr}
        pointZero={spec.pointZero}
        rightExpr={spec.rightExpr}
        hideJoint={!aytState.tested}
        hiddenSide="right"
        compact
      />

      <div className="ayt-param-grid">
        {activeTask.params.map((param) => {
          const val = aytState.paramValues[param.name] ?? param.initialValue;
          return (
            <div key={param.name} className="ayt-param-card">
              <span className="ayt-param-label">{param.label}</span>
              <div className="ayt-stepper">
                <button
                  type="button"
                  className="touch-key ayt-stepper-btn"
                  aria-label={`${param.name} azalt`}
                  onClick={() => stepParam(param.name, -param.step, param.min, param.max)}
                >
                  −
                </button>
                <input
                  type="number"
                  className="ui-input ayt-param-input tabular-nums"
                  aria-label={param.label}
                  step={param.step}
                  min={param.min}
                  max={param.max}
                  value={val}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    if (Number.isFinite(parsed)) {
                      setAytParam(param.name, parsed);
                    }
                  }}
                />
                <button
                  type="button"
                  className="touch-key ayt-stepper-btn"
                  aria-label={`${param.name} artır`}
                  onClick={() => stepParam(param.name, param.step, param.min, param.max)}
                >
                  +
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {errorMessage && (
        <div className="ui-error-line" role="alert">
          {errorMessage}
        </div>
      )}

      {feedback && (
        <div
          className={feedback.passed ? 'ayt-feedback is-pass' : 'ayt-feedback is-fail'}
          role="status"
        >
          <span className="ayt-feedback-summary">{feedback.summary}</span>
          <div className="ayt-feedback-steps">
            {feedback.steps.map((s) => (
              <span
                key={s.label}
                className={s.ok ? 'ayt-step-badge is-pass' : 'ayt-step-badge is-fail'}
              >
                {s.ok ? '✓' : '✗'} {s.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {showHint && (
        <div className="ayt-hint-box" role="note">
          {activeTask.hint}
        </div>
      )}

      <div className="control-action-row">
        <button
          type="button"
          className="btn-chip"
          aria-expanded={showHint}
          onClick={() => setShowHint((prev) => !prev)}
        >
          {showHint ? 'İpucunu Gizle' : 'İpucu'}
        </button>

        <div className="primary-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={testAytSolution}
          >
            Test Et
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
