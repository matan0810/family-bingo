import { bool, num, shape, str, type Read } from './check.ts';

/**
 * An error the site met on a visitor's device: what the site sends and the Worker accepts
 *. Nothing about the visitor: no account, no
 * address, no words of theirs. The same checks run on both ends.
 */
export interface ErrorReport {
  /** The error's kind and message, cleaned (`cleanMessage`). */
  message: string;
  /** The site's own file it came from, and the line and column in it. */
  file: string;
  at: string;
  /** The screen it met, as `errorScreen` (src/server/errorReport.ts) names it. */
  screen: string;
  version: string;
  /** The browser, its major version and the system: "Chrome 140 · Android". */
  browser: string;
  /** The whole screen fell, and the visitor saw the error page. */
  crash: boolean;
}

/** One error on the admin screen: the same one from any device is counted, not repeated. */
export interface AdminError extends Omit<ErrorReport, 'browser'> {
  id: number;
  /** The browsers it was met in, parted by commas. */
  browsers: string;
  /** Each device sends an error once per version, so this counts devices. */
  devices: number;
  lastAt: number;
}

export const ERROR_BODY_MAX = 2048;
export const ERROR_MESSAGE_MAX = 200;
/** Errors from one internet address an hour, and from everyone a day (SECURITY.md). */
export const ERRORS_PER_HOUR = 20;
export const ERRORS_PER_DAY = 500;
/** An error's row is kept this long from the first time it was met. */
export const ERROR_KEEP_DAYS = 90;
/** The newest errors the admin screen lists. */
export const ADMIN_ERRORS_MAX = 200;
/** The text of an error's browsers grows no longer than this. */
export const ERROR_BROWSERS_MAX = 300;

/**
 * An error's message without anything that may be a person's: browsers quote the text they
 * failed on, so quoted text goes unless it is a plain name of the code's, and so do
 * addresses, long numbers and codes, and any Hebrew. What is left also groups better.
 */
export function cleanMessage(raw: string): string {
  return raw
    .slice(0, 2_000)
    .replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ')
    .replace(/"[^"]*"?|`[^`]*`?|“[^”]*”?/g, '…')
    .replace(/(?<![A-Za-z])'([^']*)'/g, (all, name: string) =>
      /^[A-Za-z_$][\w$.]{0,40}$/.test(name) ? all : '…',
    )
    .replace(/[a-z][a-z-]*:\/\/\S+/gi, '…')
    .replace(/\S+@\S+/g, '…')
    .replace(/[\w-]{32,}/g, '…')
    .replace(/\d{5,}/g, '#')
    .replace(/[^\x20-\x7E…]+/g, '…')
    .replace(/…(\s*…)+/g, '…')
    .trim()
    .slice(0, ERROR_MESSAGE_MAX);
}

const FILE = /^[\w.-]{1,80}\.js$/;
const AT = /^\d{1,7}:\d{1,7}$/;
/** A screen's name: the address's first part and nothing else of it (`errorScreen`). */
const SCREEN = /^[a-z][a-z-]{0,31}$/;
const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const BROWSER =
  /^(Chrome|Edge|Firefox|Opera|Safari|Samsung|Other)( \d{1,4})? · (Android|iOS|Windows|Mac|Linux|Other)$/;

const fields = {
  message: str({ max: ERROR_MESSAGE_MAX }),
  file: str({ pattern: FILE }),
  at: str({ pattern: AT }),
  screen: str({ pattern: SCREEN }),
  version: str({ pattern: VERSION }),
  crash: bool,
};
const read: Read<ErrorReport> = shape<ErrorReport>(
  { ...fields, browser: str({ pattern: BROWSER }) },
  {},
);

/** An error from a request body, cleaned again whatever the sender did, or undefined. */
export function parseErrorReport(value: unknown): ErrorReport | undefined {
  try {
    const report = read(value, '');
    const message = cleanMessage(report.message);
    return message ? { ...report, message } : undefined;
  } catch {
    return undefined;
  }
}

const whole = num({ min: 0, max: Number.MAX_SAFE_INTEGER, int: true });

/** An error in the Worker's answer to the admin. */
export const readAdminError: Read<AdminError> = shape<AdminError>(
  {
    ...fields,
    id: whole,
    browsers: str({ max: ERROR_BROWSERS_MAX + 60 }),
    devices: whole,
    lastAt: whole,
  },
  {},
);
