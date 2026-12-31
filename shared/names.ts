import { LIMITS } from './limits.ts';

/** A name as it is, or with the first number that nobody in `taken` has: "Dana 2". */
export function freeName(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map((one) => one.toLowerCase()));
  let next = name;
  for (let n = 2; used.has(next.toLowerCase()); n++) {
    const end = ` ${n}`;
    next = name.slice(0, LIMITS.name - end.length).trimEnd() + end;
  }
  return next;
}
