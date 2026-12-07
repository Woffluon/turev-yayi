import { Fragment } from 'react';
import type { FourStepChecklist } from '../types/contracts';
import './microscope.css';

export interface FourStepBarProps {
  checklist: FourStepChecklist;
  hideJoint: boolean;
}

interface StepItem {
  key: keyof FourStepChecklist;
  label: string;
}

const STEPS: readonly StepItem[] = [
  { key: 'step1Defined', label: '1 Tanım' },
  { key: 'step2LimitEqual', label: '2 Limit' },
  { key: 'step3Continuous', label: '3 Süreklilik' },
  { key: 'step4Differentiable', label: '4 Türev' },
];

export function FourStepBar({ checklist, hideJoint }: FourStepBarProps) {
  return (
    <div className="four-step-bar" role="list" aria-label="4 Adımlı Doğrulama Şeridi">
      {STEPS.map((step, index) => {
        const passed = checklist[step.key];
        const statusClass = hideJoint ? 'is-hidden' : passed ? 'is-pass' : 'is-fail';
        const icon = hideJoint ? '?' : passed ? '✓' : '✗';
        const statusText = hideJoint ? 'Gizli' : passed ? 'Geçti' : 'Başarısız';

        return (
          <Fragment key={step.key}>
            {index > 0 && (
              <span className="four-step-arrow" aria-hidden="true">
                →
              </span>
            )}
            <div
              className={`four-step-item ${statusClass}`}
              role="listitem"
              aria-label={`${step.label}: ${statusText}`}
              title={`${step.label}: ${statusText}`}
            >
              <span className="four-step-icon" aria-hidden="true">
                {icon}
              </span>
              <span className="four-step-label">{step.label}</span>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}
