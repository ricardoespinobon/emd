/**
 * Safe, deterministic formula parser & evaluator (zero eval/Function).
 * Supports: numbers, identifiers, + - * / ( ) == != < <= > >=,
 * and functions SUM, AVG, MIN, MAX, COUNT, IF, ABS, ROUND.
 */

type TokenType = 'number' | 'ident' | 'op' | 'lparen' | 'rparen' | 'comma' | 'eof';

interface Token {
  type: TokenType;
  value: string;
  pos: number;
}

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      const start = i;
      let dots = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === '.') dots++;
        if (dots > 1) throw new Error(`Número inválido en posición ${start}`);
        i++;
      }
      tokens.push({ type: 'number', value: expr.slice(start, i), pos: start });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      const start = i;
      while (i < expr.length && /[a-zA-Z0-9_-]/.test(expr[i])) i++;
      tokens.push({ type: 'ident', value: expr.slice(start, i), pos: start });
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (['==', '!=', '<=', '>='].includes(two)) {
      tokens.push({ type: 'op', value: two, pos: i });
      i += 2;
      continue;
    }
    if (['+', '-', '*', '/', '<', '>'].includes(ch)) {
      tokens.push({ type: 'op', value: ch, pos: i });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(', pos: i++ });
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')', pos: i++ });
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',', pos: i++ });
      continue;
    }
    throw new Error(`Carácter no permitido '${ch}' en fórmula "${expr}" (pos ${i})`);
  }
  tokens.push({ type: 'eof', value: '', pos: i });
  return tokens;
}

export type AstNode =
  | { type: 'num'; value: number }
  | { type: 'ident'; name: string }
  | { type: 'unary'; op: '+' | '-'; arg: AstNode }
  | { type: 'binary'; op: string; left: AstNode; right: AstNode }
  | { type: 'call'; fn: string; args: AstNode[] };

export function parseFormula(expr: string): AstNode {
  const tokens = tokenize(expr);
  let idx = 0;
  const peek = () => tokens[idx];
  const consume = () => tokens[idx++];

  function parseComparison(): AstNode {
    let left = parseAdditive();
    while (peek().type === 'op' && ['==', '!=', '<', '<=', '>', '>='].includes(peek().value)) {
      const op = consume().value;
      const right = parseAdditive();
      left = { type: 'binary', op, left, right };
    }
    return left;
  }

  function parseAdditive(): AstNode {
    let left = parseMultiplicative();
    while (peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMultiplicative();
      left = { type: 'binary', op, left, right };
    }
    return left;
  }

  function parseMultiplicative(): AstNode {
    let left = parseUnary();
    while (peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parseUnary();
      left = { type: 'binary', op, left, right };
    }
    return left;
  }

  function parseUnary(): AstNode {
    if (peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value as '+' | '-';
      return { type: 'unary', op, arg: parseUnary() };
    }
    return parsePrimary();
  }

  function parsePrimary(): AstNode {
    const tok = peek();
    if (tok.type === 'number') {
      consume();
      return { type: 'num', value: Number(tok.value) };
    }
    if (tok.type === 'ident') {
      consume();
      if (peek().type === 'lparen') {
        consume();
        const args: AstNode[] = [];
        if (peek().type !== 'rparen') {
          args.push(parseComparison());
          while (peek().type === 'comma') {
            consume();
            args.push(parseComparison());
          }
        }
        if (peek().type !== 'rparen') {
          throw new Error(`Falta ')' en llamada a ${tok.value}(...)`);
        }
        consume();
        return { type: 'call', fn: tok.value.toUpperCase(), args };
      }
      return { type: 'ident', name: tok.value };
    }
    if (tok.type === 'lparen') {
      consume();
      const inner = parseComparison();
      if (peek().type !== 'rparen') throw new Error(`Falta ')' en "${expr}"`);
      consume();
      return inner;
    }
    throw new Error(`Token inesperado '${tok.value || 'EOF'}' en "${expr}"`);
  }

  const ast = parseComparison();
  if (peek().type !== 'eof') {
    throw new Error(`Token sobrante '${peek().value}' en "${expr}"`);
  }
  return ast;
}

export function extractDependencies(expr: string): string[] {
  const ast = parseFormula(expr);
  const deps = new Set<string>();
  function walk(node: AstNode) {
    if (node.type === 'ident') deps.add(node.name);
    else if (node.type === 'unary') walk(node.arg);
    else if (node.type === 'binary') {
      walk(node.left);
      walk(node.right);
    } else if (node.type === 'call') {
      node.args.forEach(walk);
    }
  }
  walk(ast);
  return [...deps];
}

export function evaluateFormula(
  expr: string,
  resolveIdent: (name: string) => number
): number {
  const ast = parseFormula(expr);

  function evalNode(node: AstNode): number {
    switch (node.type) {
      case 'num':
        return node.value;
      case 'ident':
        return resolveIdent(node.name);
      case 'unary': {
        const v = evalNode(node.arg);
        return node.op === '-' ? -v : v;
      }
      case 'binary': {
        const l = evalNode(node.left);
        const r = evalNode(node.right);
        switch (node.op) {
          case '+': return l + r;
          case '-': return l - r;
          case '*': return l * r;
          case '/': return r === 0 ? 0 : l / r;
          case '==': return Math.abs(l - r) < 1e-12 ? 1 : 0;
          case '!=': return Math.abs(l - r) >= 1e-12 ? 1 : 0;
          case '<': return l < r ? 1 : 0;
          case '<=': return l <= r ? 1 : 0;
          case '>': return l > r ? 1 : 0;
          case '>=': return l >= r ? 1 : 0;
          default: throw new Error(`Operador desconocido: ${node.op}`);
        }
      }
      case 'call': {
        const fn = node.fn;
        if (fn === 'IF') {
          if (node.args.length !== 3) throw new Error('IF requiere 3 argumentos');
          return evalNode(node.args[0]) !== 0 ? evalNode(node.args[1]) : evalNode(node.args[2]);
        }
        const vals = node.args.map(evalNode);
        switch (fn) {
          case 'SUM': return vals.reduce((a, b) => a + b, 0);
          case 'AVG': return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
          case 'MIN': return vals.length ? Math.min(...vals) : 0;
          case 'MAX': return vals.length ? Math.max(...vals) : 0;
          case 'COUNT': return vals.length;
          case 'ABS': return vals.length ? Math.abs(vals[0]) : 0;
          case 'ROUND': {
            const dec = vals.length > 1 ? vals[1] : 0;
            const factor = Math.pow(10, dec);
            return Math.round((vals[0] ?? 0) * factor) / factor;
          }
          default:
            throw new Error(`Función no permitida: ${fn}`);
        }
      }
    }
  }

  const out = evalNode(ast);
  if (!Number.isFinite(out)) return 0;
  return out;
}
