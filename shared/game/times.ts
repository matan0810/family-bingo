/** Times as the server tells them, in order. */
import type { MaybeStamp } from './types';

/** For sorting: a time still on its way comes last. */
export const secs = (t: MaybeStamp | undefined) => t?.seconds ?? Infinity;
/** The earlier first. Two times still on their way are equal, not NaN. */
export const earlier = (a: number, b: number) => (a === b ? 0 : a - b);
/** The earliest first. */
export const byTime = (a: { at: MaybeStamp }, b: { at: MaybeStamp }) =>
  earlier(secs(a.at), secs(b.at));
