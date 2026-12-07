import type { MouseEvent } from 'react';

export type KeypadActionId =
  | 'x2'
  | 'sqrt'
  | 'cbrt'
  | 'abs'
  | 'exp'
  | 'ln'
  | 'sin'
  | 'cos'
  | 'div'
  | 'pi'
  | 'pow'
  | 'parens'
  | 'backspace';

interface KeypadKeyDef {
  id: Exclude<KeypadActionId, 'backspace'>;
  label: string;
  insert: string;
  cursorOffset?: number;
  wrapSelection?: { prefix: string; suffix: string };
  ariaLabel: string;
}

const KEYPAD_KEYS: readonly KeypadKeyDef[] = [
  { id: 'x2', label: 'x²', insert: 'x^2', ariaLabel: 'x kare' },
  {
    id: 'sqrt',
    label: '√',
    insert: 'sqrt()',
    cursorOffset: -1,
    wrapSelection: { prefix: 'sqrt(', suffix: ')' },
    ariaLabel: 'Karekök',
  },
  {
    id: 'cbrt',
    label: '∛',
    insert: 'cbrt()',
    cursorOffset: -1,
    wrapSelection: { prefix: 'cbrt(', suffix: ')' },
    ariaLabel: 'Küpkök',
  },
  {
    id: 'abs',
    label: '|x|',
    insert: 'abs()',
    cursorOffset: -1,
    wrapSelection: { prefix: 'abs(', suffix: ')' },
    ariaLabel: 'Mutlak değer',
  },
  { id: 'exp', label: 'eˣ', insert: 'e^x', ariaLabel: 'e üzeri x' },
  {
    id: 'ln',
    label: 'ln',
    insert: 'ln()',
    cursorOffset: -1,
    wrapSelection: { prefix: 'ln(', suffix: ')' },
    ariaLabel: 'Doğal logaritma',
  },
  {
    id: 'sin',
    label: 'sin',
    insert: 'sin()',
    cursorOffset: -1,
    wrapSelection: { prefix: 'sin(', suffix: ')' },
    ariaLabel: 'Sinüs',
  },
  {
    id: 'cos',
    label: 'cos',
    insert: 'cos()',
    cursorOffset: -1,
    wrapSelection: { prefix: 'cos(', suffix: ')' },
    ariaLabel: 'Kosinüs',
  },
  { id: 'div', label: '/', insert: '/', ariaLabel: 'Bölü' },
  { id: 'pi', label: 'π', insert: 'π', ariaLabel: 'Pi sabiti' },
  { id: 'pow', label: '^', insert: '^', ariaLabel: 'Üs' },
  {
    id: 'parens',
    label: '( )',
    insert: '()',
    cursorOffset: -1,
    wrapSelection: { prefix: '(', suffix: ')' },
    ariaLabel: 'Parantez',
  },
];

export function applyKeypadAction(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  action: KeypadActionId
): { nextValue: string; nextCursor: number } {
  const start = Math.max(0, Math.min(value.length, selectionStart));
  const end = Math.max(start, Math.min(value.length, selectionEnd));

  if (action === 'backspace') {
    if (start !== end) {
      return {
        nextValue: value.slice(0, start) + value.slice(end),
        nextCursor: start,
      };
    }
    if (start > 0) {
      return {
        nextValue: value.slice(0, start - 1) + value.slice(start),
        nextCursor: start - 1,
      };
    }
    return { nextValue: value, nextCursor: start };
  }

  const keyDef = KEYPAD_KEYS.find((k) => k.id === action);
  if (!keyDef) {
    return { nextValue: value, nextCursor: end };
  }

  const selected = value.slice(start, end);
  if (selected.length > 0 && keyDef.wrapSelection) {
    const wrapped = `${keyDef.wrapSelection.prefix}${selected}${keyDef.wrapSelection.suffix}`;
    return {
      nextValue: value.slice(0, start) + wrapped + value.slice(end),
      nextCursor: start + wrapped.length,
    };
  }

  return {
    nextValue: value.slice(0, start) + keyDef.insert + value.slice(end),
    nextCursor: start + keyDef.insert.length + (keyDef.cursorOffset ?? 0),
  };
}

export interface MathKeypadProps {
  onAction: (action: KeypadActionId) => void;
}

export function MathKeypad({ onAction }: MathKeypadProps) {
  const preserveFocus = (event: MouseEvent<HTMLButtonElement>): void => {
    event.preventDefault();
  };

  return (
    <div className="math-keypad" role="group" aria-label="Dokunmatik Matematik Tuş Takımı">
      {KEYPAD_KEYS.map((keyItem) => (
        <button
          key={keyItem.id}
          type="button"
          className="touch-key math-keypad-key"
          aria-label={keyItem.ariaLabel}
          onMouseDown={preserveFocus}
          onClick={() => onAction(keyItem.id)}
        >
          {keyItem.label}
        </button>
      ))}
      <button
        type="button"
        className="touch-key math-keypad-key math-keypad-backspace"
        aria-label="Sil"
        onMouseDown={preserveFocus}
        onClick={() => onAction('backspace')}
      >
        ⌫
      </button>
    </div>
  );
}
