// Valutatore di formule senza eval: la formula arriva dal modello, quindi accetta solo numeri, le variabili
// dell'input, gli operatori e poche funzioni. Qualunque altra cosa dà null, mai un'eccezione nel rendering.

export type Vars = Record<string, number>;

const FUNCTIONS: Record<string, { arity: [number, number]; apply: (args: number[]) => number }> = {
  min: { arity: [1, Infinity], apply: (args) => Math.min(...args) },
  max: { arity: [1, Infinity], apply: (args) => Math.max(...args) },
  round: { arity: [1, 1], apply: ([x]) => Math.round(x) },
  floor: { arity: [1, 1], apply: ([x]) => Math.floor(x) },
  ceil: { arity: [1, 1], apply: ([x]) => Math.ceil(x) },
  abs: { arity: [1, 1], apply: ([x]) => Math.abs(x) },
};

type Token = { num: number } | { name: string } | { op: string };

// Il punto è il separatore decimale della formula; la virgola non è ammessa e fa fallire la valutazione.
const TOKEN = /\s*(?:(\d+\.?\d*|\.\d+)|([A-Za-z_]\w*)|([-+*/%^(),]))/y;

function tokenize(source: string): Token[] {
  const text = source.trim();
  const tokens: Token[] = [];
  let pos = 0;
  while (pos < text.length) {
    TOKEN.lastIndex = pos;
    const match = TOKEN.exec(text);
    if (!match) throw new Error("carattere non ammesso");
    pos = TOKEN.lastIndex;
    if (match[1] !== undefined) tokens.push({ num: Number(match[1]) });
    else if (match[2] !== undefined) tokens.push({ name: match[2] });
    else tokens.push({ op: match[3] });
  }
  return tokens;
}

// Grammatica a discesa: + - < * / % < meno unario < potenza (destra) < primario. Così -2^2 vale -4, come in matematica.
export function evaluateFormula(formula: string, vars: Vars): number | null {
  try {
    const tokens = tokenize(formula);
    let i = 0;
    const fail = (): never => {
      throw new Error("formula non valida");
    };
    const opAt = (): string | undefined => {
      const token = tokens[i];
      return token && "op" in token ? token.op : undefined;
    };
    const expr = (): number => {
      let value = term();
      for (let op = opAt(); op === "+" || op === "-"; op = opAt()) {
        i++;
        const right = term();
        value = op === "+" ? value + right : value - right;
      }
      return value;
    };
    const term = (): number => {
      let value = unary();
      for (let op = opAt(); op === "*" || op === "/" || op === "%"; op = opAt()) {
        i++;
        const right = unary();
        if (op === "*") value *= right;
        else {
          if (right === 0) fail();
          value = op === "/" ? value / right : value % right;
        }
      }
      return value;
    };
    const unary = (): number => {
      if (opAt() === "-") {
        i++;
        return -unary();
      }
      return power();
    };
    const power = (): number => {
      const base = primary();
      if (opAt() !== "^") return base;
      i++;
      return Math.pow(base, unary());
    };
    const primary = (): number => {
      const token = tokens[i++];
      if (!token) return fail();
      if ("num" in token) return token.num;
      if ("op" in token) {
        if (token.op !== "(") return fail();
        const value = expr();
        if (opAt() !== ")") return fail();
        i++;
        return value;
      }
      const name = token.name;
      if (opAt() === "(") {
        // hasOwnProperty: «constructor» o «toString» ereditati da Object non sono funzioni del plugin.
        if (!Object.prototype.hasOwnProperty.call(FUNCTIONS, name)) return fail();
        const fn = FUNCTIONS[name];
        i++;
        const args = [expr()];
        while (opAt() === ",") {
          i++;
          args.push(expr());
        }
        if (opAt() !== ")") return fail();
        i++;
        if (args.length < fn.arity[0] || args.length > fn.arity[1]) return fail();
        return fn.apply(args);
      }
      if (!Object.prototype.hasOwnProperty.call(vars, name)) return fail();
      return vars[name];
    };
    const value = expr();
    if (i !== tokens.length) return fail();
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}
