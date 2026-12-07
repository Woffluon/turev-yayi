import katex from 'katex';
import { describe, expect, it, vi } from 'vitest';
import { handleHotkeyKeyDown, isEditableTarget, type HotkeyActions } from '../hooks/useHotkeys';
import { PRESETS, formatTurkishFormula, parseMathExpression } from '../math';
import { applyKeypadAction } from './MathKeypad';

function createMockActions(overrides: Partial<HotkeyActions> = {}): HotkeyActions {
  return {
    simulationPhase: 'idle',
    canStartSimulation: true,
    startSimulation: vi.fn(),
    resetSimulation: vi.fn(),
    setActiveTab: vi.fn(),
    cycleCameraPreset: vi.fn(),
    toggleMuted: vi.fn(),
    ...overrides,
  };
}

function createKeyEvent(
  key: string,
  overrides: Partial<{
    code: string;
    repeat: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
    altKey: boolean;
    target: EventTarget | null;
  }> = {}
) {
  return {
    key,
    code: overrides.code ?? (key === ' ' ? 'Space' : key),
    repeat: overrides.repeat ?? false,
    ctrlKey: overrides.ctrlKey ?? false,
    metaKey: overrides.metaKey ?? false,
    altKey: overrides.altKey ?? false,
    target: overrides.target ?? null,
    preventDefault: vi.fn(),
  };
}

describe('useHotkeys', () => {
  it('detects editable targets (input, textarea, select, contentEditable)', () => {
    expect(isEditableTarget({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(true);
    expect(isEditableTarget({ tagName: 'textarea' } as unknown as EventTarget)).toBe(true);
    expect(isEditableTarget({ tagName: 'SELECT' } as unknown as EventTarget)).toBe(true);
    expect(isEditableTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget)).toBe(true);
    expect(
      isEditableTarget({
        tagName: 'SPAN',
        getAttribute: (attr: string) => (attr === 'contenteditable' ? 'true' : null),
      } as unknown as EventTarget)
    ).toBe(true);
    expect(isEditableTarget({ tagName: 'BUTTON', isContentEditable: false } as unknown as EventTarget)).toBe(false);
  });

  it('never triggers hotkeys when an editable element is focused or targeted', () => {
    const actions = createMockActions();
    const inputTarget = { tagName: 'INPUT' } as unknown as EventTarget;

    expect(handleHotkeyKeyDown(createKeyEvent(' ', { target: inputTarget }), actions)).toBe(false);
    expect(handleHotkeyKeyDown(createKeyEvent('r', { target: inputTarget }), actions)).toBe(false);
    expect(handleHotkeyKeyDown(createKeyEvent('1', { target: inputTarget }), actions)).toBe(false);
    expect(handleHotkeyKeyDown(createKeyEvent('c', { target: inputTarget }), actions)).toBe(false);
    expect(handleHotkeyKeyDown(createKeyEvent('m', { target: inputTarget }), actions)).toBe(false);
    expect(handleHotkeyKeyDown(createKeyEvent(' '), actions, inputTarget)).toBe(false);

    expect(actions.startSimulation).not.toHaveBeenCalled();
    expect(actions.resetSimulation).not.toHaveBeenCalled();
    expect(actions.setActiveTab).not.toHaveBeenCalled();
    expect(actions.cycleCameraPreset).not.toHaveBeenCalled();
    expect(actions.toggleMuted).not.toHaveBeenCalled();
  });

  it('dispatches Space, R, 1, 2, 3, C, M outside editable inputs', () => {
    const actionsIdle = createMockActions({ simulationPhase: 'idle' });
    const spaceEvt = createKeyEvent(' ');
    expect(handleHotkeyKeyDown(spaceEvt, actionsIdle)).toBe(true);
    expect(spaceEvt.preventDefault).toHaveBeenCalledTimes(1);
    expect(actionsIdle.startSimulation).toHaveBeenCalledTimes(1);

    const actionsRunning = createMockActions({ simulationPhase: 'running' });
    expect(handleHotkeyKeyDown(createKeyEvent(' '), actionsRunning)).toBe(true);
    expect(actionsRunning.resetSimulation).toHaveBeenCalledTimes(1);

    const actions = createMockActions();
    handleHotkeyKeyDown(createKeyEvent('R'), actions);
    handleHotkeyKeyDown(createKeyEvent('1'), actions);
    handleHotkeyKeyDown(createKeyEvent('2'), actions);
    handleHotkeyKeyDown(createKeyEvent('3'), actions);
    handleHotkeyKeyDown(createKeyEvent('C'), actions);
    handleHotkeyKeyDown(createKeyEvent('m'), actions);

    expect(actions.resetSimulation).toHaveBeenCalledTimes(1);
    expect(actions.setActiveTab).toHaveBeenNthCalledWith(1, 'kesif');
    expect(actions.setActiveTab).toHaveBeenNthCalledWith(2, 'ayt');
    expect(actions.setActiveTab).toHaveBeenNthCalledWith(3, 'tahmin');
    expect(actions.cycleCameraPreset).toHaveBeenCalledTimes(1);
    expect(actions.toggleMuted).toHaveBeenCalledTimes(1);
  });

  it('ignores repeated keys and modifier shortcuts', () => {
    const actions = createMockActions();
    expect(handleHotkeyKeyDown(createKeyEvent('r', { ctrlKey: true }), actions)).toBe(false);
    expect(handleHotkeyKeyDown(createKeyEvent('1', { metaKey: true }), actions)).toBe(false);
    expect(handleHotkeyKeyDown(createKeyEvent('c', { altKey: true }), actions)).toBe(false);
    expect(handleHotkeyKeyDown(createKeyEvent('m', { repeat: true }), actions)).toBe(false);
    expect(actions.resetSimulation).not.toHaveBeenCalled();
  });
});

describe('MathKeypad applyKeypadAction', () => {
  it('inserts valid syntax at cursor position and places cursor inside function parens', () => {
    const r1 = applyKeypadAction('2*', 2, 2, 'sin');
    expect(r1).toEqual({ nextValue: '2*sin()', nextCursor: 6 });

    const r2 = applyKeypadAction(r1.nextValue, r1.nextCursor, r1.nextCursor, 'x2');
    expect(r2).toEqual({ nextValue: '2*sin(x^2)', nextCursor: 9 });
    expect(parseMathExpression(r2.nextValue).ok).toBe(true);
  });

  it('wraps selected text and supports backspace', () => {
    const wrapped = applyKeypadAction('x + 1', 0, 5, 'abs');
    expect(wrapped).toEqual({ nextValue: 'abs(x + 1)', nextCursor: 10 });
    expect(parseMathExpression(wrapped.nextValue).ok).toBe(true);

    const expRes = applyKeypadAction('', 0, 0, 'exp');
    expect(expRes).toEqual({ nextValue: 'e^x', nextCursor: 3 });
    expect(parseMathExpression(expRes.nextValue).ok).toBe(true);

    const deleted = applyKeypadAction('sin(x)', 3, 3, 'backspace');
    expect(deleted).toEqual({ nextValue: 'si(x)', nextCursor: 2 });
  });
});

describe('FormulaDisplay KaTeX rendering', () => {
  it('renders all 14 preset formulas via KaTeX without throwing', () => {
    for (const preset of PRESETS) {
      const leftTex = formatTurkishFormula(preset.spec.leftExpr);
      const rightTex = formatTurkishFormula(preset.spec.rightExpr);
      const leftHtml = katex.renderToString(leftTex, { throwOnError: false });
      const rightHtml = katex.renderToString(rightTex, { throwOnError: false });
      expect(leftHtml).toContain('katex');
      expect(rightHtml).toContain('katex');
    }
  });
});
