import type { CompiledExpr, ParseResult } from '../types/contracts';
import { evaluateAstDual, evaluateAstValue } from './evaluator';

export type BinaryOp = '+' | '-' | '*' | '/' | '^';

export type FuncName =
  | 'sin'
  | 'cos'
  | 'tan'
  | 'abs'
  | 'sqrt'
  | 'cbrt'
  | 'ln'
  | 'log'
  | 'exp';

export type MathNode =
  | { kind: 'number'; value: number }
  | { kind: 'var' }
  | { kind: 'const'; name: 'e' | 'pi'; value: number }
  | { kind: 'unary'; op: '+' | '-'; operand: MathNode }
  | { kind: 'binary'; op: BinaryOp; left: MathNode; right: MathNode }
  | { kind: 'call'; name: FuncName; arg: MathNode };

type Token =
  | { type: 'number'; value: number; pos: number }
  | { type: 'ident'; name: string; pos: number }
  | { type: 'op'; value: BinaryOp; pos: number }
  | { type: 'lparen'; pos: number }
  | { type: 'rparen'; pos: number }
  | { type: 'bar'; pos: number }
  | { type: 'eof'; pos: number };

const MAX_EXPR_LENGTH = 512;
const MAX_PARSE_DEPTH = 64;

const FUNCTIONS = new Set<FuncName>([
  'sin',
  'cos',
  'tan',
  'abs',
  'sqrt',
  'cbrt',
  'ln',
  'log',
  'exp',
]);

class LexError extends Error {
  readonly position: number;

  constructor(message: string, position: number) {
    super(message);
    this.position = position;
  }
}

class ParseError extends Error {
  readonly position: number;

  constructor(message: string, position: number) {
    super(message);
    this.position = position;
  }
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isAlpha(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z');
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i++;
      continue;
    }

    if (ch === 'π') {
      tokens.push({ type: 'ident', name: 'pi', pos: i });
      i++;
      continue;
    }

    if (isDigit(ch) || ((ch === '.' || ch === ',') && i + 1 < input.length && isDigit(input[i + 1]))) {
      const start = i;
      let raw = '';
      let hasDecimal = false;

      while (i < input.length) {
        const c = input[i];
        if (isDigit(c)) {
          raw += c;
          i++;
        } else if (c === '.' || c === ',') {
          if (hasDecimal) {
            throw new LexError('Sayıda birden fazla ondalık ayırıcı olamaz.', i);
          }
          hasDecimal = true;
          raw += '.';
          i++;
        } else {
          break;
        }
      }

      const value = Number(raw);
      if (!Number.isFinite(value)) {
        throw new LexError('Geçersiz sayı biçimi.', start);
      }
      tokens.push({ type: 'number', value, pos: start });
      continue;
    }

    if (isAlpha(ch)) {
      const start = i;
      while (i < input.length && isAlpha(input[i])) {
        i++;
      }
      if (i < input.length && isDigit(input[i])) {
        throw new LexError(
          `Geçersiz tanımlayıcı: '${input.slice(start, i + 1)}'. Çarpma için '*' kullanın.`,
          start
        );
      }
      const name = input.slice(start, i).toLowerCase();
      tokens.push({ type: 'ident', name, pos: start });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch, pos: i });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', pos: i });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen', pos: i });
      i++;
      continue;
    }

    if (ch === '|') {
      tokens.push({ type: 'bar', pos: i });
      i++;
      continue;
    }

    throw new LexError(`Geçersiz karakter: '${ch}'.`, i);
  }

  tokens.push({ type: 'eof', pos: input.length });
  return tokens;
}

class Parser {
  private readonly tokens: Token[];
  private cursor = 0;
  private depth = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private enterDepth(pos: number): void {
    this.depth++;
    if (this.depth > MAX_PARSE_DEPTH) {
      throw new ParseError('İfade iç içe derinlik sınırını aşıyor.', pos);
    }
  }

  private exitDepth(): void {
    this.depth--;
  }

  private peek(): Token {
    return this.tokens[this.cursor];
  }

  private consume(): Token {
    const tok = this.tokens[this.cursor];
    if (tok.type !== 'eof') {
      this.cursor++;
    }
    return tok;
  }

  parseRoot(): MathNode {
    const expr = this.parseAddSub(false, false);
    const next = this.peek();
    if (next.type === 'rparen') {
      throw new ParseError("Fazladan kapanış parantezi ')'.", next.pos);
    }
    if (next.type === 'bar') {
      throw new ParseError("Fazladan mutlak değer çubuğu '|'.", next.pos);
    }
    if (next.type !== 'eof') {
      throw new ParseError('Beklenmeyen ifade sonu.', next.pos);
    }
    return expr;
  }

  private parseAddSub(inAbs: boolean, inParen: boolean): MathNode {
    let left = this.parseMulDiv(inAbs);

    while (true) {
      const tok = this.peek();
      if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        this.consume();
        const next = this.peek();
        if (next.type === 'op') {
          throw new ParseError(
            `Ardışık operatör kullanılamaz ('${tok.value}${next.value}').`,
            next.pos
          );
        }
        const right = this.parseMulDiv(inAbs);
        left = { kind: 'binary', op: tok.value, left, right };
      } else {
        break;
      }
    }

    if (!inAbs && !inParen && this.peek().type === 'rparen') {
      throw new ParseError("Fazladan kapanış parantezi ')'.", this.peek().pos);
    }

    return left;
  }

  private canStartImplicitFactor(tok: Token, inAbs: boolean): boolean {
    if (tok.type === 'number' || tok.type === 'ident' || tok.type === 'lparen') {
      return true;
    }
    if (tok.type === 'bar' && !inAbs) {
      return true;
    }
    return false;
  }

  private parseMulDiv(inAbs: boolean): MathNode {
    let left = this.parseUnary(false);

    while (true) {
      const tok = this.peek();
      if (tok.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        this.consume();
        const next = this.peek();
        if (next.type === 'op' && next.value !== '-') {
          throw new ParseError(
            `Ardışık operatör kullanılamaz ('${tok.value}${next.value}').`,
            next.pos
          );
        }
        const right = this.parseUnary(false);
        left = { kind: 'binary', op: tok.value, left, right };
      } else if (this.canStartImplicitFactor(tok, inAbs)) {
        const right = this.parseUnary(false);
        left = { kind: 'binary', op: '*', left, right };
      } else {
        break;
      }
    }

    return left;
  }

  private parseUnary(afterUnary: boolean): MathNode {
    const tok = this.peek();
    if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      if (afterUnary) {
        throw new ParseError(`Ardışık işaret kullanılamaz ('${tok.value}').`, tok.pos);
      }
      this.consume();
      const next = this.peek();
      if (next.type === 'op') {
        throw new ParseError(
          `Ardışık operatör kullanılamaz ('${tok.value}${next.value}').`,
          next.pos
        );
      }
      this.enterDepth(tok.pos);
      try {
        const operand = this.parsePower();
        return tok.value === '+' ? operand : { kind: 'unary', op: '-', operand };
      } finally {
        this.exitDepth();
      }
    }
    return this.parsePower();
  }

  private parsePower(): MathNode {
    const base = this.parsePrimary();
    const tok = this.peek();
    if (tok.type === 'op' && tok.value === '^') {
      this.consume();
      this.enterDepth(tok.pos);
      try {
        const exponent = this.parseUnary(false);
        return { kind: 'binary', op: '^', left: base, right: exponent };
      } finally {
        this.exitDepth();
      }
    }
    return base;
  }

  private parsePrimary(): MathNode {
    const tok = this.peek();

    if (tok.type === 'number') {
      this.consume();
      return { kind: 'number', value: tok.value };
    }

    if (tok.type === 'ident') {
      this.consume();
      if (tok.name === 'x') {
        return { kind: 'var' };
      }
      if (tok.name === 'e') {
        return { kind: 'const', name: 'e', value: Math.E };
      }
      if (tok.name === 'pi') {
        return { kind: 'const', name: 'pi', value: Math.PI };
      }

      if (this.peek().type === 'lparen') {
        if (!FUNCTIONS.has(tok.name as FuncName)) {
          throw new ParseError(`Desteklenmeyen fonksiyon: '${tok.name}'.`, tok.pos);
        }
        this.consume(); // '('
        if (this.peek().type === 'rparen') {
          throw new ParseError(`'${tok.name}()' içi boş olamaz.`, this.peek().pos);
        }
        this.enterDepth(tok.pos);
        let arg: MathNode;
        try {
          arg = this.parseAddSub(false, true);
        } finally {
          this.exitDepth();
        }
        const close = this.peek();
        if (close.type !== 'rparen') {
          throw new ParseError(`'${tok.name}(' için kapanış parantezi ')' bekleniyor.`, tok.pos);
        }
        this.consume();
        return { kind: 'call', name: tok.name as FuncName, arg };
      }

      if (FUNCTIONS.has(tok.name as FuncName)) {
        throw new ParseError(`'${tok.name}' fonksiyonu sonrası '(' bekleniyor.`, tok.pos);
      }
      throw new ParseError(`Tanımsız ifade veya değişken: '${tok.name}'.`, tok.pos);
    }

    if (tok.type === 'lparen') {
      this.consume();
      if (this.peek().type === 'rparen') {
        throw new ParseError('Parantez içi boş olamaz.', tok.pos);
      }
      this.enterDepth(tok.pos);
      let inner: MathNode;
      try {
        inner = this.parseAddSub(false, true);
      } finally {
        this.exitDepth();
      }
      const close = this.peek();
      if (close.type !== 'rparen') {
        throw new ParseError("Kapanmamış parantez '('.", tok.pos);
      }
      this.consume();
      return inner;
    }

    if (tok.type === 'bar') {
      this.consume();
      this.enterDepth(tok.pos);
      let inner: MathNode;
      try {
        inner = this.parseAddSub(true, false);
      } finally {
        this.exitDepth();
      }
      const close = this.peek();
      if (close.type !== 'bar') {
        throw new ParseError("Kapanmamış mutlak değer çubuğu '|'.", tok.pos);
      }
      this.consume();
      return { kind: 'call', name: 'abs', arg: inner };
    }

    if (tok.type === 'eof') {
      throw new ParseError('İfade eksik veya tamamlanmamış.', tok.pos);
    }

    if (tok.type === 'rparen') {
      throw new ParseError("Beklenmeyen kapanış parantezi ')'.", tok.pos);
    }

    throw new ParseError(`Beklenmeyen operatör: '${tok.value}'.`, tok.pos);
  }
}

export type AstParseResult =
  | { ok: true; ast: MathNode }
  | { ok: false; error: string; position?: number };

export function parseToAst(input: string): AstParseResult {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: 'İfade boş olamaz.', position: 0 };
  }
  if (trimmed.length > MAX_EXPR_LENGTH) {
    return {
      ok: false,
      error: `İfade en fazla ${MAX_EXPR_LENGTH} karakter olabilir.`,
      position: MAX_EXPR_LENGTH,
    };
  }

  try {
    const tokens = tokenize(input);
    const parser = new Parser(tokens);
    const ast = parser.parseRoot();
    return { ok: true, ast };
  } catch (err) {
    if (err instanceof LexError || err instanceof ParseError) {
      return { ok: false, error: err.message, position: err.position };
    }
    return { ok: false, error: 'İfade ayrıştırılamadı.' };
  }
}

export function parseMathExpression(input: string): ParseResult {
  const res = parseToAst(input);
  if (!res.ok) {
    return res;
  }

  const ast = res.ast;
  const compiled: CompiledExpr = {
    source: input,
    evaluateDual(x: number) {
      return evaluateAstDual(ast, x);
    },
    evaluateValue(x: number) {
      return evaluateAstValue(ast, x);
    },
  };

  return { ok: true, compiled };
}
