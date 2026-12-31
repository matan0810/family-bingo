// A small kit for reading outside data into typed values: each reader checks one value and
// returns it typed, or throws a `DataError` naming where it went wrong. Objects are strict:
// a key that is not expected is an error, so nothing unchecked is carried along.

export class DataError extends Error {
  readonly path: string;
  constructor(path: string, message: string) {
    super(`${path || '(root)'}: ${message}`);
    this.path = path;
  }
}

export type Read<T> = (value: unknown, path: string) => T;

const fail = (path: string, message: string): never => {
  throw new DataError(path, message);
};

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A string, at most `max` characters long, matching `pattern` when given. */
export const str =
  ({ max = 20_000, pattern }: { max?: number; pattern?: RegExp } = {}): Read<string> =>
  (value, path) => {
    if (typeof value !== 'string') return fail(path, 'not a string');
    if (value.length > max) return fail(path, `longer than ${max}`);
    if (pattern && !pattern.test(value)) return fail(path, `does not match ${pattern}`);
    return value;
  };

/** A finite number between `min` and `max`, a whole one when `int`. */
export const num =
  ({
    min = -1e9,
    max = 1e9,
    int = false,
  }: { min?: number; max?: number; int?: boolean } = {}): Read<number> =>
  (value, path) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return fail(path, 'not a number');
    if (int && !Number.isInteger(value)) return fail(path, 'not a whole number');
    if (value < min || value > max) return fail(path, `outside ${min}…${max}`);
    return value;
  };

/** A count, an id or a time. */
export const whole = num({ min: 0, max: Number.MAX_SAFE_INTEGER, int: true });

export const bool: Read<boolean> = (value, path) =>
  typeof value === 'boolean' ? value : fail(path, 'not true or false');

/** A list of at most `max` items, each read by `item`. */
export const list =
  <T>(item: Read<T>, { max = 10_000, min = 0 }: { max?: number; min?: number } = {}): Read<T[]> =>
  (value, path) => {
    if (!Array.isArray(value)) return fail(path, 'not a list');
    if (value.length > max) return fail(path, `more than ${max} items`);
    if (value.length < min) return fail(path, `fewer than ${min} items`);
    return value.map((v: unknown, i) => item(v, `${path}[${i}]`));
  };

type Readers<T> = { [K in keyof T]-?: Read<Exclude<T[K], undefined>> };
type OptionalKeys<T> = { [K in keyof T]-?: undefined extends T[K] ? K : never }[keyof T];
type RequiredKeys<T> = Exclude<keyof T, OptionalKeys<T>>;
/** Keys a value may have: a field typed `?: undefined` is one that must stay out. */
type AllowedKeys<T> = {
  [K in keyof T]-?: [Exclude<T[K], undefined>] extends [never] ? never : K;
}[keyof T];

/**
 * An object of exactly these fields: those in `required` must be there, those in `optional`
 * may be, and nothing else may. An optional field left out stays out (never `undefined`).
 * `open` drops a field it does not know instead: for answers of a server newer than the site.
 */
export const shape =
  <T extends object>(
    required: Readers<Pick<T, RequiredKeys<T>>>,
    optional: Readers<Pick<T, OptionalKeys<T> & AllowedKeys<T>>>,
    { open = false }: { open?: boolean } = {},
  ): Read<T> =>
  (value, path) => {
    if (!isRecord(value)) return fail(path, 'not an object');
    const readers: Record<string, Read<unknown>> = { ...required, ...optional };
    for (const k of Object.keys(value))
      if (!open && !(k in readers))
        fail(path, `unexpected field ${JSON.stringify(k).slice(0, 40)}`);
    const out: Record<string, unknown> = {};
    for (const [k, read] of Object.entries<Read<unknown>>(required))
      out[k] = read(value[k], `${path}.${k}`);
    for (const [k, read] of Object.entries<Read<unknown>>(optional))
      if (value[k] !== undefined) out[k] = read(value[k], `${path}.${k}`);
    // Every field was read by the reader its type names: the object is a T.
    return out as T;
  };

/** One of a closed list. */
export const oneOf =
  <T>(values: readonly T[]): Read<T> =>
  (value, path) => {
    const found = values.find((one) => one === value);
    if (found === undefined) throw new DataError(path, 'not one of the list');
    return found;
  };

/** What `read` reads, or null. */
export const orNull =
  <T>(read: Read<T>): Read<T | null> =>
  (value, path) =>
    value === null ? null : read(value, path);

/** What `read` makes of a value, or undefined when it is not that; `tell` hears why. */
export const safely =
  <T>(read: Read<T>, tell?: (error: unknown) => void) =>
  (value: unknown): T | undefined => {
    try {
      return read(value, '');
    } catch (error) {
      tell?.(error);
      return undefined;
    }
  };
