import { useMemo } from 'react';
import katex from 'katex';
import { formatTurkishFormula } from '../math';
import type { PointValueSpec } from '../types/contracts';

export interface FormulaDisplayProps {
  leftExpr: string;
  pointZero: PointValueSpec;
  rightExpr: string;
  hideJoint?: boolean;
  hiddenSide?: 'none' | 'left' | 'right' | 'both';
  compact?: boolean;
}

function formatPointZeroValue(value: number): string {
  const clean = Math.abs(value) < 1e-6 ? 0 : Math.round(value * 1000) / 1000;
  return Number.isInteger(clean) ? String(clean) : String(clean);
}

export function FormulaDisplay({
  leftExpr,
  pointZero,
  rightExpr,
  hideJoint = false,
  hiddenSide = 'none',
  compact = false,
}: FormulaDisplayProps) {
  const html = useMemo(() => {
    const leftLatex =
      hideJoint && (hiddenSide === 'left' || hiddenSide === 'both')
        ? '\\text{Gizli}'
        : formatTurkishFormula(leftExpr) || '\\text{?}';

    const zeroLatex = hideJoint
      ? '\\text{Gizli}'
      : pointZero.kind === 'defined'
        ? formatPointZeroValue(pointZero.value)
        : '\\text{Tanımsız}';

    const rightLatex =
      hideJoint && (hiddenSide === 'right' || hiddenSide === 'both')
        ? '\\text{Gizli}'
        : formatTurkishFormula(rightExpr) || '\\text{?}';

    const latex = `f(x)=\\begin{cases} ${leftLatex}, & x<0 \\\\ ${zeroLatex}, & x=0 \\\\ ${rightLatex}, & x>0 \\end{cases}`;

    return katex.renderToString(latex, {
      displayMode: false,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
    });
  }, [leftExpr, pointZero, rightExpr, hideJoint, hiddenSide]);

  return (
    <div
      className={compact ? 'formula-display is-compact' : 'formula-display'}
      role="math"
      aria-label="Parçalı fonksiyon formülü"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
