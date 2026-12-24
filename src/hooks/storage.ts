import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';

/**
 * The text saved under `key` (src/saved.ts), or null. A browser that refuses storage (cookies
 * blocked) throws on any touch of it: then nothing is saved, and the site still opens.
 */
export function readSaved(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Saves `text` under `key`, or removes the key when it is null. A full or blocked storage
 * loses the save, never the page: the value still lives for the visit.
 */
export function writeSaved(key: string, text: string | null): void {
  try {
    if (text === null) localStorage.removeItem(key);
    else localStorage.setItem(key, text);
  } catch {
    // The state in memory is the truth until the page closes.
  }
}

/**
 * Reads a value saved in `localStorage`. Anything stored there may have been written by an
 * older release, edited by hand or by another page on the same origin (every project of
 * this GitHub account shares matan0810.github.io), so it is parsed and checked, never cast.
 */
export function readStored<T>(
  raw: string | null,
  fallback: T,
  parse: (value: unknown) => T | undefined,
): T {
  if (raw === null) return fallback;
  try {
    return parse(JSON.parse(raw)) ?? fallback;
  } catch {
    return fallback;
  }
}

/** Saves a value as JSON, or removes the key when it is `undefined`. */
export function writeStored(key: string, value: unknown): void {
  writeSaved(key, value === undefined ? null : JSON.stringify(value));
}

/**
 * Runs `reread` when another tab of the site saves `key` (or clears everything), so each tab
 * shows, and saves on top of, what the others saved. `reread` keeps its identity.
 */
export function useOtherTabs(key: string, reread: () => void): void {
  useEffect(() => {
    // Fired only in the other tabs, and only when the saved text changed (null: all cleared).
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === key) reread();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key, reread]);
}

/**
 * State kept on the device under `key`: read once and checked with `parse`, saved after every
 * change as `toSaved` gives it (`undefined` removes the key, so a default leaves nothing).
 * `fallback`, `parse` and `toSaved` are module-level, so they never change between renders.
 */
export function useStored<T>(
  key: string,
  fallback: T,
  parse: (value: unknown) => T | undefined,
  toSaved: (value: T) => unknown,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState(() => readStored(readSaved(key), fallback, parse));
  useEffect(() => writeStored(key, toSaved(value)), [key, value, toSaved]);
  const reread = useCallback(
    () => setValue(readStored(readSaved(key), fallback, parse)),
    [key, fallback, parse],
  );
  useOtherTabs(key, reread);
  return [value, setValue];
}
