import type { MaybeStamp } from '../../shared/game/types';

const MEDALS = ['🥇', '🥈', '🥉'];
export const medal = (place: number) => MEDALS[place - 1] ?? `${place}.`;

const dateOf = (at: MaybeStamp) => at && new Date(at.seconds * 1000);
/** A day and an hour, or `now` for a time still on its way to the server. */
export const dayAndTime = (at: MaybeStamp, locale: string, now: string) =>
  dateOf(at)?.toLocaleString(locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' }) ??
  now;
export const day = (at: MaybeStamp, locale: string, now: string) =>
  dateOf(at)?.toLocaleDateString(locale) ?? now;
