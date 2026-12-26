export type MathEvalResult =
  | {
      ok: true;
      value: number;
      isExpression: boolean;
    }
  | {
      ok: false;
      error: 'empty' | 'incomplete' | 'div_zero' | 'invalid';
    };

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9'
};

/**
 * Normalizes Arabic/French/English numeric & operator characters into standard ASCII math tokens.
 */
export function normalizeMathInput(raw: string): string {
  if (!raw) return '';
  let out = '';
  for (const ch of raw) {
    if (ARABIC_INDIC_MAP[ch] !== undefined) {
      out += ARABIC_INDIC_MAP[ch];
    } else if (ch === '×' || ch === '✕' || ch === '✖' || ch === 'x' || ch === 'X') {
      out += '*';
    } else if (ch === '÷') {
      out += '/';
    } else if (ch === '−' || ch === '–' || ch === '—') {
      out += '-';
    } else if (ch === '٪') {
      out += '%';
    } else if (ch === '٫') {
      out += '.';
    } else if (ch === '（') {
      out += '(';
    } else if (ch === '）') {
      out += ')';
    } else {
      out += ch;
    }
  }

  // Strip surrounding whitespace and optional leading/trailing '='
  out = out.trim().replace(/^=+/, '').replace(/=+$/, '').trim();

  // Remove spaces
  out = out.replace(/\s+/g, '');

  // Handle commas: treat thousands separator (e.g. 1,900) as empty, decimal comma (e.g. 12,5) as '.'
  out = out.replace(/(\d),(\d{3})(?!\d)/g, '$1$2');
  out = out.replace(/,/g, '.');

  return out;
}

export function isPlainNumericText(raw: string): boolean {
  const norm = normalizeMathInput(raw);
  return /^\d+(?:\.\d+)?$/.test(norm);
}

type Token =
  | { type: 'num'; value: number }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '%' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenize(expr: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = '';
      let dotCount = 0;
      while (i < expr.length && ((expr[i] >= '0' && expr[i] <= '9') || expr[i] === '.')) {
        if (expr[i] === '.') dotCount++;
        if (dotCount > 1) return null;
        numStr += expr[i];
        i++;
      }
      if (numStr === '.') return null;
      const num = Number(numStr);
      if (!Number.isFinite(num)) return null;
      tokens.push({ type: 'num', value: num });
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%') {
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
    return null;
  }
  return tokens;
}

interface ParsedTerm {
  value: number;
  isRelativePercent: boolean;
}

/**
 * Safe, CSP-compliant recursive-descent arithmetic evaluator (no eval / no Function).
 *
 * Supports:
 * - +, -, *, / with standard operator precedence
 * - Parentheses ( ) including implicit multiplication like 2(1900)
 * - Smart percentages:
 *   - Relative in addition/subtraction: 3800 - 15% => 3230, 2000 + 20% => 2400
 *   - Direct ratio in multiplication/division/standalone: 2500 * 80% => 2000
 */
export function evaluateMathExpression(raw: string): MathEvalResult {
  const norm = normalizeMathInput(raw);
  if (!norm) return { ok: false, error: 'empty' };
  if (norm.length > 120) return { ok: false, error: 'invalid' };

  const isExpression = !/^\d+(?:\.\d+)?$/.test(norm);

  const rawTokens = tokenize(norm);
  if (!rawTokens || rawTokens.length === 0) {
    return { ok: false, error: 'invalid' };
  }
  const tokens: Token[] = rawTokens;

  // Detect common mid-typing incomplete expressions (e.g. "1900*", "(1900+", "3800-")
  const lastToken = tokens[tokens.length - 1];
  const openParens = tokens.filter(t => t.type === 'lparen').length;
  const closeParens = tokens.filter(t => t.type === 'rparen').length;
  const looksIncomplete =
    (lastToken.type === 'op' && lastToken.value !== '%') ||
    lastToken.type === 'lparen' ||
    openParens > closeParens;

  let pos = 0;
  let divByZero = false;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token => tokens[pos++];

  function parseExpression(): number | null {
    const first = parseTerm();
    if (first === null) return null;
    let acc = first.isRelativePercent ? first.value / 100 : first.value;

    while (pos < tokens.length) {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const rhs = parseTerm();
        if (rhs === null) return null;
        if (rhs.isRelativePercent) {
          // Relative pricing math: 3800 - 15% = 3800 * (1 - 0.15)
          acc = tok.value === '+' ? acc * (1 + rhs.value / 100) : acc * (1 - rhs.value / 100);
        } else {
          acc = tok.value === '+' ? acc + rhs.value : acc - rhs.value;
        }
      } else {
        break;
      }
    }
    return acc;
  }

  function parseTerm(): ParsedTerm | null {
    const first = parseFactor();
    if (first === null) return null;

    let acc = first.value;
    let isRelPct = first.isRelativePercent;

    while (pos < tokens.length) {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        // Once multiplied or divided, convert any leading percent to its ratio
        if (isRelPct) {
          acc = acc / 100;
          isRelPct = false;
        }
        consume();
        const rhs = parseFactor();
        if (rhs === null) return null;
        const rhsVal = rhs.isRelativePercent ? rhs.value / 100 : rhs.value;
        if (tok.value === '*') {
          acc = acc * rhsVal;
        } else {
          if (Math.abs(rhsVal) < 1e-12) {
            divByZero = true;
            return null;
          }
          acc = acc / rhsVal;
        }
      } else if (tok?.type === 'lparen') {
        // Implicit multiplication: e.g. 2(1900) or (1900)(2)
        if (isRelPct) {
          acc = acc / 100;
          isRelPct = false;
        }
        const rhs = parseFactor();
        if (rhs === null) return null;
        const rhsVal = rhs.isRelativePercent ? rhs.value / 100 : rhs.value;
        acc = acc * rhsVal;
      } else {
        break;
      }
    }

    return { value: acc, isRelativePercent: isRelPct };
  }

  function parseFactor(): ParsedTerm | null {
    const tok = peek();
    if (!tok) return null;

    if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const inner = parseFactor();
      if (inner === null) return null;
      return {
        value: tok.value === '-' ? -inner.value : inner.value,
        isRelativePercent: inner.isRelativePercent
      };
    }

    const base = parsePrimary();
    if (base === null) return null;

    let value = base;
    let pctCount = 0;
    while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value === '%') {
      consume();
      pctCount++;
    }

    if (pctCount === 1) {
      return { value, isRelativePercent: true };
    }
    if (pctCount > 1) {
      for (let k = 0; k < pctCount; k++) {
        value = value / 100;
      }
      return { value, isRelativePercent: false };
    }

    return { value, isRelativePercent: false };
  }

  function parsePrimary(): number | null {
    const tok = peek();
    if (!tok) return null;

    if (tok.type === 'num') {
      consume();
      return tok.value;
    }

    if (tok.type === 'lparen') {
      consume();
      const inner = parseExpression();
      if (inner === null) return null;
      if (peek()?.type !== 'rparen') return null;
      consume();
      return inner;
    }

    return null;
  }

  const result = parseExpression();

  if (divByZero) {
    return { ok: false, error: 'div_zero' };
  }
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
    return { ok: false, error: looksIncomplete ? 'incomplete' : 'invalid' };
  }

  return {
    ok: true,
    value: result,
    isExpression
  };
}
