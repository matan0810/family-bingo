import { HttpError } from './http';

/**
 * The few calls of a SQL database the Worker makes: Cloudflare's D1 has exactly this shape,
 * and the tests hand in Node's SQLite behind the same one (`worker/test/sqlite.ts`). Storage
 * sits behind this thin interface of our own (the template's SERVER.md, part 1: lock-in).
 */
export type Value = string | number | null;

export interface Statement {
  bind(...values: Value[]): Statement;
  first(): Promise<unknown>;
  run(): Promise<unknown>;
  /** Every row: D1 hands them in `results`, and in `meta` what it cost and the size. */
  all(): Promise<{ results: unknown[]; meta?: unknown }>;
}

export interface Sql {
  prepare(query: string): Statement;
  /** Runs the statements in one transaction: all or none. */
  batch(statements: Statement[]): Promise<unknown>;
}

/** A row read back is checked like any outside data: a bad one is a server error. */
export type Row = Record<string, unknown>;

function asRow(value: unknown): Row | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : undefined;
}

export function int(row: Row, key: string): number {
  const value = row[key];
  if (typeof value !== 'number' || !Number.isInteger(value))
    throw new HttpError(500, 'Bad stored data');
  return value;
}

/** A column that may hold nothing. */
export const maybe = <T>(row: Row, key: string, read: (row: Row, key: string) => T): T | null =>
  row[key] === null ? null : read(row, key);

/** A column whose values are a closed list. */
export function known<T>(row: Row, key: string, values: readonly T[]): T {
  const found = values.find((value) => value === row[key]);
  if (found === undefined) throw new HttpError(500, 'Bad stored data');
  return found;
}

export function text(row: Row, key: string): string {
  const value = row[key];
  if (typeof value !== 'string') throw new HttpError(500, 'Bad stored data');
  return value;
}

/** A row's number from the last segment of an address; a 404 for anything else. */
export function rowId(id: string): number {
  if (!/^[1-9]\d{0,15}$/.test(id)) throw new HttpError(404, 'Not found');
  return Number(id);
}

export async function first(statement: Statement): Promise<Row | undefined> {
  return asRow(await statement.first());
}

/** Every row of a query, each checked to be a row. */
export async function rows(statement: Statement): Promise<Row[]> {
  const { results } = await statement.all();
  return results.map((value) => asRow(value) ?? fail());
}

const fail = (): never => {
  throw new HttpError(500, 'Bad stored data');
};

/** A trip's symbols, as they are stored: with a space between them. */
export const symbolsIn = (row: Row): string[] => text(row, 'symbols').split(' ').filter(Boolean);
