import katex from 'katex';
import { createElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleHotkeyKeyDown, isEditableTarget, type HotkeyActions } from '../hooks/useHotkeys';
import { PRESETS, formatTurkishFormula, parseMathExpression } from '../math';
import { ExplorePanel } from './ExplorePanel';
import { FormulaDisplay } from './FormulaDisplay';
import { applyKeypadAction } from './MathKeypad';
import { PredictPanel } from './PredictPanel';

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

  it('neutralizes untrusted HTML/URL payloads in FormulaDisplay', () => {
    const html = renderToStaticMarkup(
      createElement(FormulaDisplay, {
        leftExpr: '\\href{javascript:alert(1)}{click}<img src=x onerror=alert(1)>',
        pointZero: { kind: 'defined', value: 0 },
        rightExpr: 'x',
      })
    );
    expect(html).not.toContain('href=');
    expect(html).not.toMatch(/<a[\s>]/i);
    expect(html).not.toMatch(/<img[\s>]/i);
    expect(html).not.toMatch(/<[^>]+onerror=/i);
    expect(html).not.toMatch(/<script[\s>]/i);
  });
});

describe('UI accessibility contracts', () => {
  it('exposes aria-pressed on f(0) mode toggle buttons in ExplorePanel and PredictPanel', () => {
    const exploreHtml = renderToStaticMarkup(createElement(ExplorePanel));
    const predictHtml = renderToStaticMarkup(createElement(PredictPanel));

    expect(exploreHtml).toMatch(/<button[^>]*aria-pressed="(true|false)"[^>]*>Sayı/);
    expect(exploreHtml).toMatch(/<button[^>]*aria-pressed="(true|false)"[^>]*>Tanımsız/);
    expect(predictHtml).toMatch(/<button[^>]*aria-pressed="(true|false)"[^>]*>Sayı/);
    expect(predictHtml).toMatch(/<button[^>]*aria-pressed="(true|false)"[^>]*>Tanımsız/);
  });
});

interface SimulatedInput {
  value: string;
  selectionStart: number;
  selectionEnd: number;
  focused: boolean;
  focus: () => void;
  setSelectionRange: (start: number, end: number) => void;
}

function createSimulatedInput(initialValue = ''): SimulatedInput {
  const input: SimulatedInput = {
    value: initialValue,
    selectionStart: initialValue.length,
    selectionEnd: initialValue.length,
    focused: false,
    focus: () => {
      input.focused = true;
    },
    setSelectionRange: (start: number, end: number) => {
      input.selectionStart = start;
      input.selectionEnd = end;
    },
  };
  return input;
}

interface ElementProps {
  children?: ReactNode;
  placeholder?: string;
  value?: string;
  ref?: { current: unknown };
  onClick?: () => void;
  onFocus?: () => void;
  onChange?: (e: { target: { value: string } }) => void;
  'aria-label'?: string;
}

function collectElements(node: ReactNode, out: Array<ReactElement<ElementProps>> = []): Array<ReactElement<ElementProps>> {
  if (node == null || typeof node === 'boolean' || typeof node === 'string' || typeof node === 'number') {
    return out;
  }
  if (Array.isArray(node)) {
    for (const child of node) {
      collectElements(child, out);
    }
    return out;
  }
  if (typeof node === 'object' && 'type' in node && 'props' in node) {
    const el = node as ReactElement<ElementProps>;
    out.push(el);
    collectElements(el.props.children, out);
  }
  return out;
}

function findInputByPlaceholder(
  elements: ReadonlyArray<ReactElement<ElementProps>>,
  placeholder: string
): ReactElement<ElementProps> {
  const match = elements.find((el) => el.type === 'input' && el.props.placeholder === placeholder);
  if (!match) {
    throw new Error(`Input with placeholder "${placeholder}" not found`);
  }
  return match;
}

function findButtonByText(
  elements: ReadonlyArray<ReactElement<ElementProps>>,
  label: string
): ReactElement<ElementProps> {
  const match = elements.find(
    (el) => el.type === 'button' && el.props.children === label
  );
  if (!match) {
    throw new Error(`Button with text "${label}" not found`);
  }
  return match;
}

function findKeypadButtonByAriaLabel(
  elements: ReadonlyArray<ReactElement<ElementProps>>,
  keypadComponent: unknown,
  ariaLabel: string
): ReactElement<ElementProps> {
  const keypadEl = elements.find((el) => el.type === keypadComponent);
  if (!keypadEl) {
    throw new Error('MathKeypad element not found');
  }
  const renderFn = keypadEl.type as (props: ElementProps) => ReactNode;
  const keypadTree = collectElements(renderFn(keypadEl.props));
  const btn = keypadTree.find(
    (el) => el.type === 'button' && el.props['aria-label'] === ariaLabel
  );
  if (!btn) {
    throw new Error(`Keypad button "${ariaLabel}" not found`);
  }
  return btn;
}

async function mountPredictPanelHarness() {
  vi.resetModules();

  const rafQueue: Array<FrameRequestCallback> = [];
  vi.stubGlobal('window', {
    requestAnimationFrame: (cb: FrameRequestCallback) => {
      rafQueue.push(cb);
      return rafQueue.length;
    },
  });

  const states: unknown[] = [];
  const refs: Array<{ current: unknown }> = [];
  const memos: Array<{ deps?: ReadonlyArray<unknown>; value: unknown }> = [];
  const effectSlots: Array<{ deps?: ReadonlyArray<unknown> }> = [];
  const layoutEffectSlots: Array<{ deps?: ReadonlyArray<unknown> }> = [];

  let hookIndex = 0;
  let effectIndex = 0;
  let layoutIndex = 0;
  let pendingEffects: Array<() => void> = [];
  let pendingLayoutEffects: Array<() => void> = [];

  const depsEqual = (
    prev: ReadonlyArray<unknown> | undefined,
    next: ReadonlyArray<unknown> | undefined
  ): boolean => {
    if (!prev || !next || prev.length !== next.length) return false;
    return prev.every((item, i) => Object.is(item, next[i]));
  };

  vi.doMock('../store/useAppStore', async () => {
    const actual = await vi.importActual<typeof import('../store/useAppStore')>(
      '../store/useAppStore'
    );
    const store = actual.useAppStore;
    const mockedUseAppStore = <T>(
      selector: (state: ReturnType<typeof store.getState>) => T
    ): T => selector(store.getState());
    Object.assign(mockedUseAppStore, store);
    return {
      ...actual,
      useAppStore: mockedUseAppStore,
    };
  });

  vi.doMock('react', async () => {
    const actual = await vi.importActual<typeof import('react')>('react');
    const mocked = {
      ...actual,
      useState: <T>(initial: T | (() => T)): [T, (next: T | ((prev: T) => T)) => void] => {
        const idx = hookIndex++;
        if (!(idx in states)) {
          states[idx] = typeof initial === 'function' ? (initial as () => T)() : initial;
        }
        const setState = (next: T | ((prev: T) => T)) => {
          const prev = states[idx] as T;
          states[idx] = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        };
        return [states[idx] as T, setState];
      },
      useRef: <T>(initial: T): { current: T } => {
        const idx = hookIndex++;
        if (!(idx in refs)) {
          refs[idx] = { current: initial };
        }
        return refs[idx] as { current: T };
      },
      useMemo: <T>(factory: () => T, deps?: ReadonlyArray<unknown>): T => {
        const idx = hookIndex++;
        const prev = memos[idx];
        if (!prev || !depsEqual(prev.deps, deps)) {
          memos[idx] = { deps, value: factory() };
        }
        return memos[idx].value as T;
      },
      useCallback: <T extends (...args: never[]) => unknown>(fn: T): T => fn,
      useDebugValue: (): void => {},
      useEffect: (fn: () => void, deps?: ReadonlyArray<unknown>): void => {
        const idx = effectIndex++;
        const prev = effectSlots[idx];
        if (!prev || !depsEqual(prev.deps, deps)) {
          effectSlots[idx] = { deps };
          pendingEffects.push(fn);
        }
      },
      useLayoutEffect: (fn: () => void, deps?: ReadonlyArray<unknown>): void => {
        const idx = layoutIndex++;
        const prev = layoutEffectSlots[idx];
        if (!prev || !depsEqual(prev.deps, deps)) {
          layoutEffectSlots[idx] = { deps };
          pendingLayoutEffects.push(fn);
        }
      },
      useSyncExternalStore: <T>(
        _subscribe: (onStoreChange: () => void) => () => void,
        getSnapshot: () => T
      ): T => getSnapshot(),
    };
    return {
      ...mocked,
      default: mocked,
    };
  });

  const { PredictPanel: IsolatedPredictPanel } = await import('./PredictPanel');
  const { MathKeypad: IsolatedMathKeypad } = await import('./MathKeypad');
  const { useAppStore } = await import('../store/useAppStore');
  useAppStore.getState().resetSimulation();

  const leftDom = createSimulatedInput();
  const rightDom = createSimulatedInput();

  const commitRender = (): Array<ReactElement<ElementProps>> => {
    hookIndex = 0;
    effectIndex = 0;
    layoutIndex = 0;
    pendingEffects = [];
    pendingLayoutEffects = [];

    const tree = IsolatedPredictPanel();
    const elements = collectElements(tree);

    const leftEl = findInputByPlaceholder(elements, '-x');
    const rightEl = findInputByPlaceholder(elements, 'x');
    leftDom.value = leftEl.props.value ?? '';
    rightDom.value = rightEl.props.value ?? '';
    if (leftEl.props.ref) leftEl.props.ref.current = leftDom;
    if (rightEl.props.ref) rightEl.props.ref.current = rightDom;

    for (const fn of pendingLayoutEffects) {
      fn();
    }
    for (const fn of pendingEffects) {
      fn();
    }
    return elements;
  };

  return {
    rafQueue,
    leftDom,
    rightDom,
    MathKeypadComponent: IsolatedMathKeypad,
    commitRender,
  };
}

describe('PredictPanel keypad cursor synchronization', () => {
  afterEach(() => {
    vi.doUnmock('react');
    vi.doUnmock('../store/useAppStore');
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it('commits keypad selection synchronously via useLayoutEffect without rAF cursor jump race', async () => {
    const { rafQueue, rightDom, MathKeypadComponent, commitRender } =
      await mountPredictPanelHarness();

    // 1. Initial mount + open MathKeypad + focus right equation field
    let elements = commitRender();
    findButtonByText(elements, 'Tuş Takımı').props.onClick?.();
    elements = commitRender();

    findInputByPlaceholder(elements, 'x').props.onFocus?.();
    elements = commitRender();

    // 2. Type "(x)" directly into f2(x)
    findInputByPlaceholder(elements, 'x').props.onChange?.({ target: { value: '(x)' } });
    rightDom.setSelectionRange(3, 3);
    elements = commitRender();

    // 3. Click "Üs" (^) on MathKeypad -> commits "(x)^" with cursor at 4
    findKeypadButtonByAriaLabel(elements, MathKeypadComponent, 'Üs').props.onClick?.();
    elements = commitRender();
    expect(rightDom.value).toBe('(x)^');
    expect(rightDom.selectionStart).toBe(4);
    expect(rightDom.focused).toBe(true);
    expect(rafQueue).toHaveLength(0);

    // 4. Immediately type "2" before any rAF tick -> cursor moves to 5
    findInputByPlaceholder(elements, 'x').props.onChange?.({ target: { value: '(x)^2' } });
    rightDom.setSelectionRange(5, 5);
    elements = commitRender();

    // Flush any pending rAF callbacks (regression check: none should move cursor back to 4)
    while (rafQueue.length > 0) {
      rafQueue.shift()?.(0);
    }
    expect(rightDom.selectionStart).toBe(5);

    // 5. Click "Bölü" (/) then "Pi sabiti" (π) at current cursor
    findKeypadButtonByAriaLabel(elements, MathKeypadComponent, 'Bölü').props.onClick?.();
    elements = commitRender();
    expect(rightDom.value).toBe('(x)^2/');
    expect(rightDom.selectionStart).toBe(6);

    findKeypadButtonByAriaLabel(elements, MathKeypadComponent, 'Pi sabiti').props.onClick?.();
    elements = commitRender();
    expect(rightDom.value).toBe('(x)^2/π');
    expect(rightDom.selectionStart).toBe(7);
  });

  it('cancels pending keypad selection when direct typing intervenes and updates left field synchronously', async () => {
    const { rafQueue, leftDom, rightDom, MathKeypadComponent, commitRender } =
      await mountPredictPanelHarness();

    let elements = commitRender();
    findButtonByText(elements, 'Tuş Takımı').props.onClick?.();
    elements = commitRender();

    // Left field (f1(x)) keypad insertion places cursor inside sqrt()
    findInputByPlaceholder(elements, '-x').props.onChange?.({ target: { value: '' } });
    leftDom.setSelectionRange(0, 0);
    elements = commitRender();

    findKeypadButtonByAriaLabel(elements, MathKeypadComponent, 'Karekök').props.onClick?.();
    elements = commitRender();
    expect(leftDom.value).toBe('sqrt()');
    expect(leftDom.selectionStart).toBe(5);
    expect(rafQueue).toHaveLength(0);

    // Switch to right field; simulate keypad click followed immediately by direct typing before commit
    findInputByPlaceholder(elements, 'x').props.onFocus?.();
    elements = commitRender();

    findInputByPlaceholder(elements, 'x').props.onChange?.({ target: { value: '(x)' } });
    rightDom.setSelectionRange(3, 3);
    elements = commitRender();

    findKeypadButtonByAriaLabel(elements, MathKeypadComponent, 'Üs').props.onClick?.();
    findInputByPlaceholder(elements, 'x').props.onChange?.({ target: { value: '(x)^2' } });
    rightDom.setSelectionRange(5, 5);
    elements = commitRender();

    expect(rightDom.value).toBe('(x)^2');
    expect(rightDom.selectionStart).toBe(5);
    expect(rafQueue).toHaveLength(0);
  });
});
