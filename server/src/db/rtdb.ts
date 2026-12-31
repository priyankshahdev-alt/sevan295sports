/**
 * Firebase Realtime Database adapter for the ACTICOS API.
 *
 * The routes use Drizzle's query builder (`db.select()`, `db.insert()`, ...)
 * against a Postgres schema. This module implements the exact same builder
 * surface, but executes against Firebase Realtime Database instead of
 * Postgres. Every route file keeps working unchanged.
 *
 * Storage layout in RTDB:
 *   /tables/<table>/<key> → row object (columns keyed by camelCase property)
 *
 * Composite primary keys (team_players, user_roles, tournament_teams) are stored
 * under a deterministic composite key `${a}__${b}`; the original columns are
 * also kept on the row so `eq()` filters keep working.
 */
import { getTableColumns, getTableName, type Column, type Table } from "drizzle-orm";

import { evaluateExpression, evaluatePredicate, renderExpression, type Expression } from "../lib/sql-eval.js";
import { resolveImageUrl } from "../lib/cloudinary.js";

import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import type * as schema from "./schema.js";

export type Row = Record<string, unknown>;
/** The adapter implements Drizzle's builder surface; typing stays Drizzle's. */
export type Db = NodePgDatabase<typeof schema>;

export type RtdbDatabase = {
  select: (fields?: unknown) => SelectBuilder;
  insert: (table: unknown) => InsertBuilder;
  update: (table: unknown) => UpdateBuilder;
  delete: (table: unknown) => DeleteBuilder;
  transaction: (fn: (tx: RtdbDatabase) => Promise<unknown>) => Promise<unknown>;
  $type: () => RtdbDatabase;
};

/** Reads an entire RTDB node once. firebase-admin is imported lazily. */
async function rtdbGet(path: string): Promise<unknown> {
  const { getRtdb } = await import("../lib/firebase.js");
  const db = getRtdb();
  if (!db) throw new Error("Firebase Realtime Database is not configured.");
  const snap = await db.ref(path).get();
  return snap.val();
}

/** Applies an atomic multi-path update rooted at the given path (or root). */
async function rtdbUpdate(root: string | undefined, values: Row): Promise<void> {
  const { getRtdb } = await import("../lib/firebase.js");
  const db = getRtdb();
  if (!db) throw new Error("Firebase Realtime Database is not configured.");
  await (root ? db.ref(root) : db.ref()).update(values);
}

function cloudinaryFolder(): string {
  return process.env.CLOUDINARY_FOLDER ?? "acticos-sports";
}

// ─────────────────────────────────────────────────────────────────────────────
// Table metadata helpers
// ─────────────────────────────────────────────────────────────────────────────

const OriginalName = Symbol.for("drizzle:OriginalName");
const IsAlias = Symbol.for("drizzle:IsAlias");

/** Real table name used as the RTDB storage key (aliases resolve to base). */
function storageName(table: Table): string {
  const candidate = table as unknown as Record<symbol, unknown>;
  if (candidate[IsAlias] === true && typeof candidate[OriginalName] === "string") {
    return candidate[OriginalName] as string;
  }
  return getTableName(table);
}

/** Alias name used in SQL/context (alias tables keep their alias). */
function aliasName(table: Table): string {
  return getTableName(table);
}

function primaryKeyProps(table: Table): string[] {
  return Object.entries(getTableColumns(table))
    .filter(([, col]) => col.primary)
    .map(([prop]) => prop);
}

// ─────────────────────────────────────────────────────────────────────────────
// Image resolution hook
// ─────────────────────────────────────────────────────────────────────────────

const IMAGE_FIELD_HINTS = ["photoUrl", "avatarUrl", "logoUrl", "imageUrl", "url", "image", "photo", "avatar", "logo"];

function looksLikeImageField(field: string): boolean {
  const normalized = field
    .split(/(?=[A-Z])/)
    .map((part) => part.toLowerCase())
    .join("");
  return IMAGE_FIELD_HINTS.some((hint) => normalized === hint || normalized.endsWith(hint));
}

/**
 * Uploads any `data:image/...` values to Cloudinary and replaces them with the
 * secure URL. All other values pass through untouched (resolveImageUrl passes
 * existing HTTPS/static paths through unchanged).
 */
async function resolveImageFields(values: Row): Promise<Row> {
  const entries = await Promise.all(
    Object.entries(values).map(async ([field, value]) => {
      if (typeof value === "string" && value.startsWith("data:image/") && looksLikeImageField(field)) {
        return [field, await resolveImageUrl(value, { folder: `${cloudinaryFolder()}/uploads` })];
      }
      return [field, value];
    }),
  );
  return Object.fromEntries(entries) as Row;
}

/** Composite key: percent-encoded so RTDB-forbidden chars are escaped. */
function compositeKey(values: string[]): string {
  return values.map((v) => encodeURIComponent(String(v))).join("__");
}

/** Re-adds columns that RTDB dropped because they were null/absent. */
function reconstructRow(table: Table, value: Row | null): Row {
  const columns = getTableColumns(table);
  if (!value) {
    return Object.fromEntries(Object.keys(columns).map((prop) => [prop, null]));
  }
  return Object.fromEntries(
    Object.entries(columns).map(([prop, col]) => {
      if (value[prop] !== undefined) return [prop, value[prop]];
      if (col.hasDefault && (typeof col.default === "boolean" || typeof col.default === "number")) {
        return [prop, col.default];
      }
      return [prop, null];
    }),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Row context: main row + joined rows, evaluated through sql-eval
// ─────────────────────────────────────────────────────────────────────────────

type Context = {
  tables: Record<string, Row | null>;
  aliases: string[];
};

// ─────────────────────────────────────────────────────────────────────────────
// SELECT
// ─────────────────────────────────────────────────────────────────────────────

type JoinSpec = {
  alias: string;
  table: Table;
  type: "inner" | "left";
  condition: Expression;
};

class SelectBuilder {
  private fields: unknown;
  private fromTable: Table | null = null;
  private joins: JoinSpec[] = [];
  private whereExpr: Expression | null = null;
  private orderExprs: { expr: Expression; dir: "asc" | "desc" }[] = [];
  private limitCount: number | null = null;
  private offsetCount: number | null = null;

  constructor(fields?: unknown) {
    this.fields = fields;
  }

  from(table: unknown): this {
    this.fromTable = table as Table;
    return this;
  }

  leftJoin(table: unknown, condition: unknown): this {
    this.joins.push({ alias: aliasName(table as Table), table: table as Table, type: "left", condition: condition as Expression });
    return this;
  }

  innerJoin(table: unknown, condition: unknown): this {
    this.joins.push({ alias: aliasName(table as Table), table: table as Table, type: "inner", condition: condition as Expression });
    return this;
  }

  where(expr: unknown): this {
    if (expr === undefined) return this;
    this.whereExpr = expr as Expression;
    return this;
  }

  orderBy(...exprs: unknown[]): this {
    for (const expr of exprs) {
      if (expr === undefined || expr === null) continue;
      const rendered = renderExpression(expr as Expression).sql.trim();
      const isDesc = /\bdesc\s*$/i.test(rendered);
      this.orderExprs.push({ expr: expr as Expression, dir: isDesc ? "desc" : "asc" });
    }
    return this;
  }

  limit(n: number): this {
    this.limitCount = n;
    return this;
  }

  offset(n: number): this {
    this.offsetCount = n;
    return this;
  }

  /** True for `select({ value: count() })`-style aggregate-only queries. */
  private isCountQuery(): boolean {
    const fields = this.fields;
    if (!fields || typeof fields !== "object" || isSql(fields)) return false;
    const entries = Object.values(fields as Row);
    return entries.length > 0 && entries.every((entry) => isCountExpression(entry));
  }

  private async loadTableRows(table: Table): Promise<Row[]> {
    const name = storageName(table);
    const data = (await rtdbGet(`tables/${name}`)) as Record<string, Row> | null;
    if (!data) return [];
    return Object.keys(data).map((key) => ({ ...reconstructRow(table, data[key]), __key: key }));
  }

  async execute(): Promise<Row[]> {
    if (!this.fromTable) throw new Error("RTDB select has no FROM table.");
    const main = this.fromTable;
    const mainAlias = aliasName(main);
    const mainRows = await this.loadTableRows(main);
    const loaded = await Promise.all(this.joins.map(async (join) => ({ join, rows: await this.loadTableRows(join.table) })));

    // count(*) fast path (no joins): admin-stats and chat rate limiting.
    if (this.isCountQuery() && this.joins.length === 0) {
      let count = mainRows.length;
      if (this.whereExpr) {
        count = mainRows.filter((row) =>
          evaluatePredicate(this.whereExpr as Expression, {
            tables: { [mainAlias]: row },
            aliases: [mainAlias],
            rowCount: mainRows.length,
          }),
        ).length;
      }
      return [Object.fromEntries(Object.entries(this.fields as Row).map(([key]) => [key, count]))];
    }

    // Build join contexts (nested-loop over in-memory rows).
    let contexts: Context[] = mainRows.map((row) => ({ tables: { [mainAlias]: row }, aliases: [mainAlias] }));

    for (const { join, rows } of loaded) {
      const next: Context[] = [];
      for (const context of contexts) {
        const matched = rows.filter((candidate) => {
          const tables = { ...context.tables, [join.alias]: candidate };
          return evaluatePredicate(join.condition, { tables, aliases: [...context.aliases, join.alias] });
        });
        if (matched.length === 0 && join.type === "left") {
          next.push({ tables: { ...context.tables, [join.alias]: null }, aliases: [...context.aliases, join.alias] });
        } else {
          for (const match of matched) {
            next.push({ tables: { ...context.tables, [join.alias]: match }, aliases: [...context.aliases, join.alias] });
          }
        }
      }
      contexts = next;
    }

    // WHERE
    if (this.whereExpr) {
      contexts = contexts.filter((context) =>
        evaluatePredicate(this.whereExpr as Expression, {
          tables: context.tables,
          aliases: context.aliases,
          rowCount: mainRows.length,
        }),
      );
    }

    // ORDER BY (nulls last, ISO timestamps compared as dates)
    if (this.orderExprs.length > 0) {
      const accessors = this.orderExprs.map(({ expr }) => (context: Context) =>
        evaluateExpression(expr, { tables: context.tables, aliases: context.aliases }),
      );
      contexts.sort((a, b) => {
        for (let i = 0; i < accessors.length; i++) {
          const av = accessors[i](a);
          const bv = accessors[i](b);
          if (av === null && bv === null) continue;
          if (av === null) return 1;
          if (bv === null) return -1;
          const cmp = compareValues(av, bv);
          if (cmp !== 0) return cmp * (this.orderExprs[i].dir === "desc" ? -1 : 1);
        }
        return 0;
      });
    }

    // OFFSET / LIMIT
    let selected = contexts;
    if (this.offsetCount) selected = selected.slice(this.offsetCount);
    if (this.limitCount !== null) selected = selected.slice(0, this.limitCount);

    return selected.map((context) => this.project(context) as Row);
  }

  private project(context: Context): unknown {
    const fields = this.fields;
    const mainAlias = this.fromTable ? aliasName(this.fromTable) : "";
    const mainRow = context.tables[mainAlias] ?? {};

    if (fields === undefined) {
      const { __key, ...rest } = mainRow as Row & { __key?: string };
      void __key;
      return rest;
    }

    const output: Row = {};
    for (const [key, value] of Object.entries(fields as Row)) {
      if (isSql(value)) {
        output[key] = evaluateExpression(value as Expression, context);
      } else if (isColumn(value)) {
        output[key] = columnValue(value, context);
      } else if (typeof value === "object" && value !== null) {
        output[key] = projectNested(value as Row, context);
      } else {
        output[key] = value;
      }
    }
    return output;
  }

  then(onFulfilled?: (rows: Row[]) => unknown, onRejected?: (reason: unknown) => unknown): Promise<unknown> {
    return this.execute().then(onFulfilled, onRejected);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// INSERT
// ─────────────────────────────────────────────────────────────────────────────

type ConflictConfig = { target: Column | Column[]; set: Row };

class InsertBuilder {
  private valuesList: Row[] = [];
  private conflict: { type: "nothing" | "update"; config?: ConflictConfig } | null = null;
  private table: Table;

  constructor(table: unknown) {
    this.table = table as Table;
  }

  values(values: unknown): this {
    this.valuesList = Array.isArray(values) ? (values as Row[]) : [values as Row];
    return this;
  }

  onConflictDoNothing(): this {
    this.conflict = { type: "nothing" };
    return this;
  }

  onConflictDoUpdate(config: unknown): this {
    this.conflict = { type: "update", config: config as ConflictConfig };
    return this;
  }

  returning(fields?: unknown): Executable {
    const run = async (): Promise<Row[]> => {
      const table = this.table;
      const name = storageName(table);
      const primary = primaryKeyProps(table);
      const resolvedList = await Promise.all(this.valuesList.map((values) => resolveImageFields(values)));
      const updates: Row = {};
      const returned: Row[] = [];

      for (const values of resolvedList) {
        let key: string;
        if (primary.length === 1) {
          const pkValue = values[primary[0]];
          if (pkValue === undefined || pkValue === null) {
            throw new Error(`RTDB insert into ${name} is missing primary key "${primary[0]}".`);
          }
          key = String(pkValue);
        } else {
          // Composite-PK tables (primaryKey() helper) always pass both parts.
          const pair = compositeKeyProps(table);
          key = compositeKey(pair.map((prop) => String(values[prop] ?? "")));
        }

        const existing = (await rtdbGet(`tables/${name}/${key}`)) as Row | null;
        if (existing && this.conflict?.type === "nothing") {
          returned.push(reconstructRow(table, existing));
          continue;
        }

        let row: Row;
        if (existing && this.conflict?.type === "update") {
          const setValues = await resolveImageFields(this.conflict.config?.set ?? {});
          row = { ...reconstructRow(table, existing), ...setValues };
        } else {
          row = { ...reconstructRow(table, null), ...values };
        }

        updates[key] = row;
        returned.push(row);
      }

      if (Object.keys(updates).length > 0) {
        await rtdbUpdate(`tables/${name}`, updates);
      }
      return projectReturning(returned, fields);
    };
    return makeExecutable(run);
  }

  execute(): Promise<Row[]> {
    return this.returning().execute();
  }

  then(onFulfilled?: (rows: Row[]) => unknown, onRejected?: (reason: unknown) => unknown): Promise<unknown> {
    return this.execute().then(onFulfilled, onRejected);
  }
}

/**
 * The composite-PK tables in this schema are two-column FK pairs where the
 * property names are known statically; derive the pair from the inserted row.
 */
function compositeKeyProps(table: Table): string[] {
  const columns = getTableColumns(table);
  const candidates = Object.keys(columns).filter((prop) => prop.endsWith("Id"));
  if (candidates.length === 2) return candidates.sort();
  throw new Error(`RTDB adapter: cannot derive composite key for table ${getTableName(table)}.`);
}

// ─────────────────────────────────────────────────────────────────────────────
// UPDATE
// ─────────────────────────────────────────────────────────────────────────────

class UpdateBuilder {
  private table: Table;
  private values: Row = {};
  whereExpr: Expression | null = null;

  constructor(table: unknown) {
    this.table = table as Table;
  }

  set(values: unknown): this {
    this.values = values as Row;
    return this;
  }

  where(expr: unknown): this {
    if (expr !== undefined) this.whereExpr = expr as Expression;
    return this;
  }

  returning(fields?: unknown): Executable {
    const run = async (): Promise<Row[]> => {
      const name = storageName(this.table);
      const data = (await rtdbGet(`tables/${name}`)) as Record<string, Row> | null;
      if (!data) return [];

      const resolved = await resolveImageFields(this.values);
      const updated: Row[] = [];
      const patches: Row = {};

      for (const [key, raw] of Object.entries(data)) {
        const row = reconstructRow(this.table, raw);
        const context: Context = { tables: { [name]: { ...row, __key: key } }, aliases: [name] };
        if (this.whereExpr && !evaluatePredicate(this.whereExpr, context)) continue;

        const next = { ...row, ...resolved };
        patches[key] = next;
        updated.push(next);
      }

      if (Object.keys(patches).length > 0) {
        await rtdbUpdate(`tables/${name}`, patches);
      }
      return projectReturning(updated, fields);
    };
    return makeExecutable(run);
  }

  execute(): Promise<Row[]> {
    return this.returning().execute();
  }

  then(onFulfilled?: (rows: Row[]) => unknown, onRejected?: (reason: unknown) => unknown): Promise<unknown> {
    return this.execute().then(onFulfilled, onRejected);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DELETE
// ─────────────────────────────────────────────────────────────────────────────

class DeleteBuilder {
  private table: Table;
  private whereExpr: Expression | null = null;

  constructor(table: unknown) {
    this.table = table as Table;
  }

  where(expr: unknown): this {
    if (expr !== undefined) this.whereExpr = expr as Expression;
    return this;
  }

  returning(fields?: unknown): Executable {
    const run = async (): Promise<Row[]> => {
      const name = storageName(this.table);
      const data = (await rtdbGet(`tables/${name}`)) as Record<string, Row> | null;
      if (!data) return [];

      const deleted: Row[] = [];
      const keysToRemove: string[] = [];

      for (const [key, raw] of Object.entries(data)) {
        const row = reconstructRow(this.table, raw);
        const context: Context = { tables: { [name]: { ...row, __key: key } }, aliases: [name] };
        if (this.whereExpr && !evaluatePredicate(this.whereExpr, context)) continue;
        keysToRemove.push(key);
        deleted.push(row);
      }

      if (keysToRemove.length > 0) {
        // Atomic multi-path null update deletes only matched keys, never a
        // whole table node (which could drop concurrently written rows).
        const removals: Row = {};
        for (const key of keysToRemove) removals[`tables/${name}/${key}`] = null;
        await rtdbUpdate(undefined, removals);
      }
      return projectReturning(deleted, fields);
    };
    return makeExecutable(run);
  }

  execute(): Promise<Row[]> {
    return this.returning().execute();
  }

  then(onFulfilled?: (rows: Row[]) => unknown, onRejected?: (reason: unknown) => unknown): Promise<unknown> {
    return this.execute().then(onFulfilled, onRejected);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared helpers
// ─────────────────────────────────────────────────────────────────────────────

type Executable = { execute: () => Promise<Row[]>; then: (a?: unknown, b?: unknown) => Promise<unknown> };

function makeExecutable(run: () => Promise<Row[]>): Executable {
  return {
    execute: run,
    then: (onFulfilled?: unknown, onRejected?: unknown) => run().then(onFulfilled as never, onRejected as never),
  };
}

function isSql(value: unknown): value is Expression {
  return typeof value === "object" && value !== null && "queryChunks" in value;
}

function isColumn(value: unknown): value is Column {
  return typeof value === "object" && value !== null && typeof (value as Column).name === "string" && "table" in value;
}

function isCountExpression(value: unknown): boolean {
  if (!isSql(value)) return false;
  try {
    return /^count\(\s*\*\s*\)$/i.test(renderExpression(value).sql.trim());
  } catch {
    return false;
  }
}

function columnPropName(column: Column): string {
  // Rows are stored/indexed by JS property name (e.g. homeTeamId), while
  // Drizzle column.name is the SQL name (e.g. home_team_id). Resolve the prop.
  const columns = getTableColumns(column.table as Table);
  for (const [prop, col] of Object.entries(columns)) {
    if (col === column || (col as { name?: string }).name === column.name) return prop;
  }
  // Fallback: snake_case -> camelCase
  return column.name.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

function columnValue(column: Column, context: Context): unknown {
  const alias = aliasName(column.table as Table);
  const row = context.tables[alias];
  if (!row) return null;
  const prop = columnPropName(column);
  const value = row[prop] ?? row[column.name];
  return value === undefined ? null : value;
}

function projectNested(nested: Row, context: Context): Row {
  const output: Row = {};
  for (const [key, value] of Object.entries(nested)) {
    if (isSql(value)) {
      output[key] = evaluateExpression(value as Expression, context);
    } else if (isColumn(value)) {
      output[key] = columnValue(value, context);
    } else if (typeof value === "object" && value !== null) {
      output[key] = projectNested(value as Row, context);
    } else {
      output[key] = value;
    }
  }
  return output;
}

function compareValues(a: unknown, b: unknown): number {
  const to = (v: unknown): number | string | null => {
    if (v === null || v === undefined) return null;
    if (typeof v === "number") return v;
    if (typeof v === "boolean") return v ? 1 : 0;
    if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(v)) {
      const t = Date.parse(v.replace(" ", "T"));
      if (!Number.isNaN(t)) return t;
    }
    return String(v);
  };
  const av = to(a);
  const bv = to(b);
  if (av === null || bv === null) {
    if (av === null && bv === null) return 0;
    return av === null ? 1 : -1;
  }
  if (typeof av === "number" && typeof bv === "number") return av - bv;
  const left = String(av);
  const right = String(bv);
  return left === right ? 0 : left < right ? -1 : 1;
}

function projectReturning(rows: Row[], fields: unknown): Row[] {
  if (fields === undefined) return rows;
  const output: Row[] = [];
  for (const row of rows) {
    const projected: Row = {};
    for (const [key, value] of Object.entries(fields as Row)) {
      if (isSql(value)) {
        projected[key] = evaluateExpression(value as Expression, { tables: { _: row }, aliases: ["_"] });
      } else if (isColumn(value)) {
        const column = value as { name: string };
        projected[key] = row[column.name] ?? null;
      } else if (typeof value === "object" && value !== null) {
        projected[key] = projectNested(value as Row, { tables: { _: row }, aliases: ["_"] });
      } else {
        projected[key] = value;
      }
    }
    output.push(projected);
  }
  return output;
}

// ─────────────────────────────────────────────────────────────────────────────
// The database object handed to routes via createDb(c.env.DB)
// ─────────────────────────────────────────────────────────────────────────────

class RtdbDatabaseImpl implements RtdbDatabase {
  select(fields?: unknown): SelectBuilder {
    return new SelectBuilder(fields);
  }

  insert(table: unknown): InsertBuilder {
    return new InsertBuilder(table);
  }

  update(table: unknown): UpdateBuilder {
    return new UpdateBuilder(table);
  }

  delete(table: unknown): DeleteBuilder {
    return new DeleteBuilder(table);
  }

  async transaction<T>(fn: (tx: RtdbDatabase) => Promise<T>): Promise<T> {
    // RTDB has no multi-statement ACID transactions. Every write in this app's
    // transaction blocks is a small multi-path update; the admin SDK's atomic
    // update gives each statement all-or-nothing semantics on its own.
    return fn(this);
  }

  $type(): RtdbDatabase {
    return this;
  }
}

export function createDb(_pool?: unknown): Db {
  // The adapter implements the builder API; Drizzle's types give every route
  // the same inference it had against Postgres.
  return new RtdbDatabaseImpl() as unknown as Db;
}
