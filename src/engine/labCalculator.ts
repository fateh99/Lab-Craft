export interface CalcContextValue {
  label: string;
  value: string;
}

export interface CalcEvaluationResult {
  ok: boolean;
  value: number | null;
  formatted: string;
  error?: 'syntax' | 'domain' | 'divzero';
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'fn'; value: 'log' | 'ln' | 'sqrt' | 'exp' | 'pow10' };

const ALLOWED_FUNCTIONS = new Set(['log', 'ln', 'sqrt', 'exp', 'pow10']);

function normalizeExpression(raw: string, ansValue: number): string {
  const safeAns = Number.isFinite(ansValue) ? String(ansValue) : '0';
  return raw
    .replaceAll('×', '*')
    .replaceAll('÷', '/')
    .replaceAll('−', '-')
    .replaceAll('√', 'sqrt')
    .replaceAll('²', '^2')
    .replace(/\bANS\b/gi, `(${safeAns})`)
    .replace(/\s+/g, '');
}

function tokenize(expr: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    // Numbers including scientific notation (e.g., 1.8e-10, .5, 10)
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      const start = i;
      let hasDot = false;
      while (i < expr.length) {
        const c = expr[i];
        if (c >= '0' && c <= '9') {
          i++;
        } else if (c === '.' && !hasDot) {
          hasDot = true;
          i++;
        } else {
          break;
        }
      }
      // Optional exponent part (1.5e-4, 2E+3)
      if (i < expr.length && (expr[i] === 'e' || expr[i] === 'E')) {
        const expMarker = i;
        i++;
        if (i < expr.length && (expr[i] === '+' || expr[i] === '-')) {
          i++;
        }
        const digitsStart = i;
        while (i < expr.length && expr[i] >= '0' && expr[i] <= '9') {
          i++;
        }
        if (i === digitsStart) {
          // Not a valid exponent, rewind so 'e' isn't eaten silently
          i = expMarker;
        }
      }
      const numStr = expr.slice(start, i);
      if (numStr === '.') return null;
      const num = Number(numStr);
      if (!Number.isFinite(num)) return null;
      tokens.push({ type: 'number', value: num });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    // Identifiers (functions: log, ln, sqrt, exp, pow10)
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      const start = i;
      while (
        i < expr.length &&
        ((expr[i] >= 'a' && expr[i] <= 'z') ||
          (expr[i] >= 'A' && expr[i] <= 'Z') ||
          (expr[i] >= '0' && expr[i] <= '9'))
      ) {
        i++;
      }
      const name = expr.slice(start, i).toLowerCase();
      if (!ALLOWED_FUNCTIONS.has(name)) return null;
      tokens.push({
        type: 'fn',
        value: name as 'log' | 'ln' | 'sqrt' | 'exp' | 'pow10',
      });
      continue;
    }

    return null;
  }

  // Insert implicit multiplication: e.g. `2(3)`, `) (`, `2log(10)`, `)2`
  const expanded: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const cur = tokens[idx];
    const prev = expanded[expanded.length - 1];
    if (
      prev &&
      (prev.type === 'number' || prev.type === 'rparen') &&
      (cur.type === 'lparen' || cur.type === 'fn' || cur.type === 'number')
    ) {
      expanded.push({ type: 'op', value: '*' });
    }
    expanded.push(cur);
  }

  return expanded;
}

class ParserError extends Error {
  constructor(public kind: 'syntax' | 'domain' | 'divzero') {
    super(kind);
  }
}

/**
 * Formats a numeric value cleanly for a scientific lab calculator display.
 * Uses scientific notation for very small/large values (e.g. K_sp, rate constants).
 */
export function formatCalcResult(value: number): string {
  if (!Number.isFinite(value)) return 'Error';
  if (Math.abs(value) === 0) return '0';
  const abs = Math.abs(value);
  if (abs < 1e-4 || abs >= 1e9) {
    return value
      .toExponential(6)
      .replace(/\.?0+e/, 'e')
      .replace('e+', 'e');
  }
  return parseFloat(value.toPrecision(10)).toString();
}

/**
 * Safe recursive-descent scientific expression evaluator (no eval/Function).
 */
export function evaluateCalcExpression(
  rawExpression: string,
  ansValue = 0
): CalcEvaluationResult {
  const normalized = normalizeExpression(rawExpression, ansValue);
  if (!normalized) {
    return { ok: true, value: 0, formatted: '0' };
  }

  const tokens = tokenize(normalized);
  if (!tokens || tokens.length === 0) {
    return { ok: false, value: null, formatted: 'Syntax Error', error: 'syntax' };
  }

  // Auto-close unmatched trailing open parentheses for forgiving mobile input
  let openCount = 0;
  for (const t of tokens) {
    if (t.type === 'lparen') openCount++;
    else if (t.type === 'rparen') openCount--;
  }
  if (openCount > 0) {
    for (let k = 0; k < openCount; k++) tokens.push({ type: 'rparen' });
  }

  let pos = 0;
  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (pos < tokens.length) {
      const t = peek();
      if (t && t.type === 'op' && (t.value === '+' || t.value === '-')) {
        consume();
        const right = parseTerm();
        left = t.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (pos < tokens.length) {
      const t = peek();
      if (t && t.type === 'op' && (t.value === '*' || t.value === '/')) {
        consume();
        const right = parsePower();
        if (t.value === '/') {
          if (right === 0) throw new ParserError('divzero');
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }
    return left;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    const t = peek();
    if (t && t.type === 'op' && t.value === '^') {
      consume();
      const exponent = parsePower(); // right-associative
      const res = Math.pow(base, exponent);
      if (!Number.isFinite(res)) throw new ParserError('domain');
      return res;
    }
    return base;
  };

  const parseUnary = (): number => {
    const t = peek();
    if (t && t.type === 'op' && (t.value === '+' || t.value === '-')) {
      consume();
      const val = parseUnary();
      return t.value === '-' ? -val : val;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const t = peek();
    if (!t) throw new ParserError('syntax');

    if (t.type === 'number') {
      consume();
      return t.value;
    }

    if (t.type === 'lparen') {
      consume();
      const val = parseExpression();
      const closing = peek();
      if (!closing || closing.type !== 'rparen') {
        throw new ParserError('syntax');
      }
      consume();
      return val;
    }

    if (t.type === 'fn') {
      consume();
      let arg: number;
      if (peek()?.type === 'lparen') {
        consume();
        arg = parseExpression();
        const closing = peek();
        if (!closing || closing.type !== 'rparen') {
          throw new ParserError('syntax');
        }
        consume();
      } else {
        arg = parseUnary();
      }

      switch (t.value) {
        case 'log':
          if (arg <= 0) throw new ParserError('domain');
          return Math.log10(arg);
        case 'ln':
          if (arg <= 0) throw new ParserError('domain');
          return Math.log(arg);
        case 'sqrt':
          if (arg < 0) throw new ParserError('domain');
          return Math.sqrt(arg);
        case 'exp': {
          const out = Math.exp(arg);
          if (!Number.isFinite(out)) throw new ParserError('domain');
          return out;
        }
        case 'pow10': {
          const out = Math.pow(10, arg);
          if (!Number.isFinite(out)) throw new ParserError('domain');
          return out;
        }
      }
    }

    throw new ParserError('syntax');
  };

  try {
    const result = parseExpression();
    if (pos < tokens.length) {
      return { ok: false, value: null, formatted: 'Syntax Error', error: 'syntax' };
    }
    if (!Number.isFinite(result)) {
      return { ok: false, value: null, formatted: 'Math Error', error: 'domain' };
    }
    return {
      ok: true,
      value: result,
      formatted: formatCalcResult(result),
    };
  } catch (err) {
    if (err instanceof ParserError) {
      return {
        ok: false,
        value: null,
        formatted:
          err.kind === 'divzero'
            ? 'Div by 0'
            : err.kind === 'domain'
              ? 'Math Error'
              : 'Syntax Error',
        error: err.kind,
      };
    }
    return { ok: false, value: null, formatted: 'Syntax Error', error: 'syntax' };
  }
}

/**
 * Toggles the sign of the trailing number or wraps the entire expression in `-(...)`.
 */
export function toggleExpressionSign(expr: string): string {
  const trimmed = expr.trim();
  if (!trimmed) return '−';
  if (trimmed === '−' || trimmed === '-') return '';
  // If expression is a plain signed/unsigned number, toggle directly
  if (/^[−-]?\d*\.?\d+(?:e[+-]?\d+)?$/i.test(trimmed)) {
    return trimmed.startsWith('−') || trimmed.startsWith('-')
      ? trimmed.slice(1)
      : `−${trimmed}`;
  }
  // If wrapped in -( ... ), unwrap
  if (
    (trimmed.startsWith('−(') || trimmed.startsWith('-(')) &&
    trimmed.endsWith(')')
  ) {
    return trimmed.slice(2, -1);
  }
  return `−(${trimmed})`;
}
