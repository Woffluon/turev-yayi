import { parseToAst, type MathNode } from './parser';

const PREC_ADD = 1;
const PREC_MUL = 2;
const PREC_UNARY = 3;
const PREC_POW = 4;
const PREC_ATOM = 5;

function precedence(node: MathNode): number {
  switch (node.kind) {
    case 'number':
    case 'var':
    case 'const':
    case 'call':
      return PREC_ATOM;
    case 'unary':
      return PREC_UNARY;
    case 'binary':
      switch (node.op) {
        case '+':
        case '-':
          return PREC_ADD;
        case '*':
        case '/':
          return PREC_MUL;
        case '^':
          return PREC_POW;
      }
  }
}

function wrapIfNeeded(latex: string, child: MathNode, minPrec: number): string {
  if (precedence(child) < minPrec) {
    return `\\left(${latex}\\right)`;
  }
  return latex;
}

function isImplicitMulRight(node: MathNode): boolean {
  return (
    node.kind === 'var' ||
    node.kind === 'const' ||
    node.kind === 'call' ||
    (node.kind === 'binary' && node.op === '^' && node.left.kind !== 'number')
  );
}

function nodeToLatex(node: MathNode): string {
  switch (node.kind) {
    case 'number':
      return String(node.value);
    case 'var':
      return 'x';
    case 'const':
      return node.name === 'pi' ? '\\pi' : 'e';
    case 'unary': {
      const inner = wrapIfNeeded(nodeToLatex(node.operand), node.operand, PREC_UNARY);
      return node.op === '-' ? `-${inner}` : inner;
    }
    case 'binary': {
      switch (node.op) {
        case '+': {
          const left = nodeToLatex(node.left);
          const right = nodeToLatex(node.right);
          return `${left} + ${right}`;
        }
        case '-': {
          const left = nodeToLatex(node.left);
          const right = wrapIfNeeded(nodeToLatex(node.right), node.right, PREC_MUL);
          return `${left} - ${right}`;
        }
        case '*': {
          const left = wrapIfNeeded(nodeToLatex(node.left), node.left, PREC_MUL);
          const right = wrapIfNeeded(nodeToLatex(node.right), node.right, PREC_MUL);
          if (node.left.kind === 'number' && isImplicitMulRight(node.right)) {
            return `${left}${right}`;
          }
          return `${left} \\cdot ${right}`;
        }
        case '/': {
          const num = nodeToLatex(node.left);
          const den = nodeToLatex(node.right);
          return `\\frac{${num}}{${den}}`;
        }
        case '^': {
          const base = wrapIfNeeded(nodeToLatex(node.left), node.left, PREC_ATOM);
          const exp = nodeToLatex(node.right);
          return `${base}^{${exp}}`;
        }
      }
    }
    case 'call': {
      const arg = nodeToLatex(node.arg);
      switch (node.name) {
        case 'abs':
          return `\\left|${arg}\\right|`;
        case 'sqrt':
          return `\\sqrt{${arg}}`;
        case 'cbrt':
          return `\\sqrt[3]{${arg}}`;
        case 'exp':
          return `e^{${arg}}`;
        case 'sin':
        case 'cos':
        case 'tan':
        case 'ln':
        case 'log':
          return `\\${node.name}\\left(${arg}\\right)`;
      }
    }
  }
}

export function formatTurkishFormula(expr: string): string {
  const trimmed = expr.trim();
  if (trimmed.length === 0) {
    return '';
  }

  const parsed = parseToAst(trimmed);
  if (parsed.ok) {
    return nodeToLatex(parsed.ast);
  }

  // Yazım sırasında kısmi/eksik ifadeler için güvenli temel dönüşüm
  return trimmed
    .replace(/,/g, '.')
    .replace(/π/g, '\\pi')
    .replace(/\bpi\b/gi, '\\pi')
    .replace(/\*/g, ' \\cdot ');
}
