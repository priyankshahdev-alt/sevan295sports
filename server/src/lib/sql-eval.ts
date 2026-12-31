import { sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";

/**
 * A tiny evaluator for the SQL expressions Drizzle generates from predicates
 * and computed select fields. It supports the subset used by this API:
 * comparisons, `and`/`or`/`not`, `like`, `in`, `is [not] null`, `case when`,
 * `coalesce`, `length`, `lower`, `upper`, `trim`, and `count(*)`.
 *
 * Keeping this interpreter local means every existing route can keep using
 * Drizzle's query builders without a Postgres server.
 */
const dialect = new PgDialect();

export type Expression = unknown;

export type EvalContext = {
  /** Row data keyed by table alias (e.g. "teams", "home_teams"). */
  tables: Record<string, Record<string, unknown> | null>;
  /** Ordered alias list used to resolve unqualified column names. */
  aliases: string[];
  /** Total rows matching the query (for `count(*)`). */
  rowCount?: number;
  /** Synthetic transaction id for `pg_current_xact_id()`. */
  txid?: string;
};

type Token =
  | { kind: "str"; value: string }
  | { kind: "num"; value: number }
  | { kind: "param"; value: unknown }
  | { kind: "col"; table?: string; name: string }
  | { kind: "op"; value: string }
  | { kind: "word"; value: string };

const MULTI_CHAR_OPS = ["<>", "!=", "<=", ">=", "::"];

function tokenize(sql: string, params: unknown[]): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < sql.length) {
    const ch = sql[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Quoted identifier: "table"."column" or "column"
    if (ch === '"') {
      let name = "";
      i++;
      while (i < sql.length) {
        if (sql[i] === '"') {
          if (sql[i + 1] === '"') {
            name += '"';
            i += 2;
            continue;
          }
          i++;
          break;
        }
        name += sql[i++];
      }
      let table: string | undefined;
      if (sql[i] === "." && sql[i + 1] === '"') {
        table = name;
        name = "";
        i += 2;
        while (i < sql.length) {
          if (sql[i] === '"') {
            if (sql[i + 1] === '"') {
              name += '"';
              i += 2;
              continue;
            }
            i++;
            break;
          }
          name += sql[i++];
        }
      }
      tokens.push({ kind: "col", table, name });
      continue;
    }

    // Single-quoted SQL string literal
    if (ch === "'") {
      let value = "";
      i++;
      while (i < sql.length) {
        if (sql[i] === "'") {
          if (sql[i + 1] === "'") {
            value += "'";
            i += 2;
            continue;
          }
          i++;
          break;
        }
        value += sql[i++];
      }
      tokens.push({ kind: "str", value });
      continue;
    }

    // Bound parameter $1, $2, ...
    if (ch === "$" && /\d/.test(sql[i + 1] ?? "")) {
      let digits = "";
      i++;
      while (i < sql.length && /\d/.test(sql[i])) digits += sql[i++];
      const index = Number(digits) - 1;
      tokens.push({ kind: "param", value: params[index] });
      continue;
    }

    if (/[0-9]/.test(ch)) {
      let number = "";
      while (i < sql.length && /[0-9.]/.test(sql[i])) number += sql[i++];
      tokens.push({ kind: "num", value: Number(number) });
      continue;
    }

    const two = sql.slice(i, i + 2);
    if (MULTI_CHAR_OPS.includes(two)) {
      // Postgres casts (::text, ::int, ...) are no-ops for our JS evaluator.
      if (two !== "::") tokens.push({ kind: "op", value: two });
      i += 2;
      continue;
    }

    if ("()=<>,+-*/".includes(ch)) {
      tokens.push({ kind: "op", value: ch });
      i++;
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      let word = "";
      while (i < sql.length && /[A-Za-z0-9_]/.test(sql[i])) word += sql[i++];
      tokens.push({ kind: "word", value: word.toLowerCase() });
      continue;
    }

    // Ignore any unrecognised punctuation (e.g. cast suffixes).
    i++;
  }

  return tokens;
}

function snakeToCamel(value: string): string {
  return value.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

function resolveColumn(token: Extract<Token, { kind: "col" }>, context: EvalContext): unknown {
  const aliases = token.table ? [token.table] : context.aliases;
  const names = [token.name, snakeToCamel(token.name)];
  for (const alias of aliases) {
    const row = context.tables[alias];
    if (!row) continue;
    for (const name of names) {
      if (Object.prototype.hasOwnProperty.call(row, name)) return row[name];
    }
  }
  for (const alias of context.aliases) {
    const row = context.tables[alias];
    if (!row) continue;
    for (const name of names) {
      if (name in row) return row[name];
    }
  }
  return null;
}

function isDateLike(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(value);
}

function toComparable(value: unknown): number | string | boolean | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean" || typeof value === "number") return value;
  if (isDateLike(value)) {
    const parsed = Date.parse(value.replace(" ", "T"));
    if (!Number.isNaN(parsed)) return parsed;
  }
  return String(value);
}

function compare(a: unknown, b: unknown): number | null {
  const left = toComparable(a);
  const right = toComparable(b);
  if (left === null || right === null) return null;
  if (typeof left === "boolean" || typeof right === "boolean") {
    if (typeof left !== typeof right) return null;
    return left === right ? 0 : left ? 1 : -1;
  }
  if (typeof left === "number" && typeof right === "number") {
    return left === right ? 0 : left < right ? -1 : 1;
  }
  const l = String(left);
  const r = String(right);
  return l === r ? 0 : l < r ? -1 : 1;
}

function sqlLike(value: unknown, pattern: unknown): boolean {
  if (value === null || value === undefined || pattern === null || pattern === undefined) return false;
  const escaped = String(pattern).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".");
  return new RegExp(`^${escaped}$`, "s").test(String(value));
}

class Parser {
  private cursor = 0;

  constructor(
    private readonly tokens: Token[],
    private readonly context: EvalContext,
  ) {}

  private peek(): Token | undefined {
    return this.tokens[this.cursor];
  }

  private next(): Token | undefined {
    return this.tokens[this.cursor++];
  }

  private matchWord(word: string): boolean {
    const token = this.peek();
    if (token?.kind === "word" && token.value === word) {
      this.cursor++;
      return true;
    }
    return false;
  }

  private matchOp(op: string): boolean {
    const token = this.peek();
    if (token?.kind === "op" && token.value === op) {
      this.cursor++;
      return true;
    }
    return false;
  }

  private expectOp(op: string): void {
    if (!this.matchOp(op)) throw new Error(`Expected SQL operator '${op}' near token ${this.cursor}`);
  }

  parse(): unknown {
    const value = this.parseOr();
    return value;
  }

  private parseOr(): unknown {
    let left = this.parseAnd();
    while (this.matchWord("or")) {
      const right = this.parseAnd();
      left = Boolean(left) || Boolean(right);
    }
    return left;
  }

  private parseAnd(): unknown {
    let left = this.parseNot();
    while (this.matchWord("and")) {
      const right = this.parseNot();
      left = Boolean(left) && Boolean(right);
    }
    return left;
  }

  private parseNot(): unknown {
    if (this.matchWord("not")) return !Boolean(this.parseNot());
    return this.parseComparison();
  }

  private parseComparison(): unknown {
    let left = this.parseAdditive();
    while (true) {
      if (this.matchWord("is")) {
        const negated = this.matchWord("not");
        this.matchWord("null");
        left = negated ? left !== null && left !== undefined : left === null || left === undefined;
        continue;
      }
      if (this.matchWord("like") || this.matchWord("ilike")) {
        const insensitive = this.tokens[this.cursor - 1]?.kind === "word" &&
          (this.tokens[this.cursor - 1] as Extract<Token, { kind: "word" }>).value === "ilike";
        const pattern = this.parseAdditive();
        const normalized = insensitive
          ? typeof pattern === "string"
            ? pattern.toLowerCase()
            : pattern
          : pattern;
        const value = insensitive && typeof left === "string" ? left.toLowerCase() : left;
        left = sqlLike(value, normalized);
        continue;
      }
      if (this.matchWord("in")) {
        this.expectOp("(");
        const list: unknown[] = [];
        if (!this.matchOp(")")) {
          do {
            list.push(this.parseOr());
          } while (this.matchOp(","));
          this.expectOp(")");
        }
        left = list.some((item) => compare(left, item) === 0);
        continue;
      }
      const token = this.peek();
      if (token?.kind === "op" && ["=", "<>", "!=", "<", "<=", ">", ">="].includes(token.value)) {
        this.next();
        const right = this.parseAdditive();
        const cmp = compare(left, right);
        if (cmp === null) {
          left = false;
        } else {
          switch (token.value) {
            case "=":
              left = cmp === 0;
              break;
            case "<>":
            case "!=":
              left = cmp !== 0;
              break;
            case "<":
              left = cmp < 0;
              break;
            case "<=":
              left = cmp <= 0;
              break;
            case ">":
              left = cmp > 0;
              break;
            case ">=":
              left = cmp >= 0;
              break;
          }
        }
        continue;
      }
      break;
    }
    return left;
  }

  private parseAdditive(): unknown {
    let left = this.parseMultiplicative();
    while (this.peek()?.kind === "op" && (this.peek() as { value: string }).value === "+") {
      this.next();
      const right = this.parseMultiplicative();
      left = Number(left ?? 0) + Number(right ?? 0);
    }
    return left;
  }

  private parseMultiplicative(): unknown {
    let left = this.parsePrimary();
    while (this.peek()?.kind === "op" && (this.peek() as { value: string }).value === "*") {
      this.next();
      const right = this.parsePrimary();
      left = Number(left ?? 0) * Number(right ?? 0);
    }
    return left;
  }

  private parsePrimary(): unknown {
    const token = this.next();
    if (!token) return null;

    if (token.kind === "param" || token.kind === "str" || token.kind === "num") return token.value;
    if (token.kind === "col") return resolveColumn(token, this.context);

    if (token.kind === "op" && token.value === "(") {
      const value = this.parseOr();
      this.expectOp(")");
      return value;
    }

    if (token.kind === "word") {
      switch (token.value) {
        case "null":
          return null;
        case "true":
          return true;
        case "false":
          return false;
        case "current_timestamp":
          return new Date().toISOString();
        case "case": {
          let result: unknown = null;
          while (this.matchWord("when")) {
            const condition = this.parseOr();
            if (!this.matchWord("then")) throw new Error("Expected THEN in SQL CASE expression");
            const value = this.parseOr();
            if (Boolean(condition) && result === null) result = value;
          }
          if (this.matchWord("else")) {
            const fallback = this.parseOr();
            if (result === null) result = fallback;
          }
          this.matchWord("end");
          return result;
        }
        case "coalesce":
        case "length":
        case "lower":
        case "upper":
        case "trim": {
          this.expectOp("(");
          const args: unknown[] = [];
          if (!this.matchOp(")")) {
            do {
              args.push(this.parseOr());
            } while (this.matchOp(","));
            this.expectOp(")");
          }
          if (token.value === "coalesce") return args.find((arg) => arg !== null && arg !== undefined) ?? null;
          const first = args[0];
          if (first === null || first === undefined) return null;
          const text = String(first);
          if (token.value === "length") return text.length;
          if (token.value === "lower") return text.toLowerCase();
          if (token.value === "upper") return text.toUpperCase();
          return text.trim();
        }
        case "pg_current_xact_id":
          if (this.matchOp("(")) this.expectOp(")");
          return this.context.txid ?? `rtdb-${Date.now()}`;
        default: {
          // Unknown function or keyword: consume optional argument list and yield null.
          if (this.peek()?.kind === "op" && (this.peek() as { value: string }).value === "(") {
            this.next();
            let depth = 1;
            while (depth > 0 && this.peek()) {
              const next = this.next()!;
              if (next.kind === "op" && next.value === "(") depth++;
              else if (next.kind === "op" && next.value === ")") depth--;
            }
          }
          return null;
        }
      }
    }

    return null;
  }
}

export function renderExpression(expr: Expression): { sql: string; params: unknown[] } {
  // Drizzle columns (e.g. `orderBy(venues.name)`) are not SQL objects; wrap
  // them in a `sql` template so the dialect quotes them as "table"."column".
  const sqlExpr =
    expr && typeof expr === "object" && "queryChunks" in expr ? (expr as never) : sql`${expr}`;
  const rendered = dialect.sqlToQuery(sqlExpr as never);
  return { sql: rendered.sql, params: rendered.params as unknown[] };
}

/** Evaluates a Drizzle SQL expression against a row context. */
export function evaluateExpression(expr: Expression, context: EvalContext): unknown {
  const { sql, params } = renderExpression(expr);
  const tokens = tokenize(sql, params);
  if (tokens.length === 0) return null;
  return new Parser(tokens, context).parse();
}

/** Evaluates a Drizzle predicate and returns its boolean truth value. */
export function evaluatePredicate(expr: Expression, context: EvalContext): boolean {
  return Boolean(evaluateExpression(expr, context));
}

export function isCountAll(expr: Expression): boolean {
  try {
    return /^count\(\s*\*\s*\)$/i.test(renderExpression(expr).sql.trim());
  } catch {
    return false;
  }
}
