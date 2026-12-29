import { num, orNull, shape, str, type Read } from './check.ts';
import { LIMITS } from './limits.ts';

/** What the site's admin tells everyone: one line at the top, for a while. */
export interface SiteMessage {
  he: string;
  /** Without it, everyone reads the Hebrew one. */
  en?: string;
  until: number;
}
/** How long one can stay, in days: it says something about now. */
export const MESSAGE_DAYS = [1, 3, 7, 30] as const;

const line = str({ max: LIMITS.message });
export const readMessage: Read<SiteMessage | null> = orNull(
  shape<SiteMessage>({ he: line, until: num({ min: 0, max: 1e14, int: true }) }, { en: line }),
);
/** The answer of `GET /site`. A later server may tell more. */
export const readNews = shape<{ message: SiteMessage | null }>(
  { message: readMessage },
  {},
  { open: true },
);
