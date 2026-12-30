// What an error on a visitor's device tells the owner, and which errors are not the site's at
// all. Pure: reportError.ts sends it.
import { cleanMessage, parseErrorReport, type ErrorReport } from '../../shared/errorReport';
import { readRoute } from '../router/address';

export interface ErrorPlace {
  /** The page's address, with its hash. */
  href: string;
  /** Where the site's own scripts are served from. */
  scripts: string;
  version: string;
  userAgent: string;
  /** The browser translated the page, which moves the text React holds. */
  translated: boolean;
}

/** The screen an address opens, and nothing else of it: a code or a query stays out. */
export function errorScreen(hash: string): string {
  const [screen = ''] = readRoute(hash).parts;
  return /^[a-z][a-z-]{0,31}$/.test(screen) ? screen : 'home';
}

// In this order: most browsers also name the ones they come from.
const BROWSERS: readonly [name: string, version: RegExp, oldest: number][] = [
  ['Samsung', /SamsungBrowser\/(\d+)/, 22],
  ['Edge', /Edg(?:A|iOS)?\/(\d+)/, 111],
  ['Opera', /OPR\/(\d+)/, 97],
  ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/, 114],
  ['Chrome', /(?:Chrome|CriOS)\/(\d+)/, 111],
  ['Safari', /Version\/(\d+).*Safari/, 16],
];
const SYSTEMS: readonly [name: string, test: RegExp][] = [
  ['Android', /Android/],
  ['iOS', /iPhone|iPad|iPod/],
  ['Windows', /Windows/],
  ['Mac', /Macintosh/],
  ['Linux', /Linux|CrOS/],
];

/** The browser as the report names it, and whether the site is built for its version. */
export function readBrowser(userAgent: string): { name: string; supported: boolean } {
  const system = SYSTEMS.find(([, test]) => test.test(userAgent))?.[0] ?? 'Other';
  for (const [name, version, oldest] of BROWSERS) {
    const major = version.exec(userAgent)?.[1];
    if (major)
      return { name: `${name} ${Number(major)} · ${system}`, supported: Number(major) >= oldest };
  }
  return { name: `Other · ${system}`, supported: true };
}

// The network, the device or the browser, not the site: a request cut off, a file of an older
// release gone, a full or blocked storage, a browser's own notice. A syntax error at
// run time is an answer that is not ours: a network's own sign-in page in place of the server.
const NOT_OURS_NAME =
  /^(AbortError|SyntaxError|TimeoutError|NetworkError|QuotaExceededError|SecurityError|NotAllowedError)$/;
const NOT_OURS_MESSAGE =
  /failed to fetch|load failed|networkerror|network connection|import(ing|ed)? .*module|unable to preload|^script error|resizeobserver loop|^HTTP \d/i;
const TRANSLATED_MESSAGE =
  /removeChild|insertBefore|not a child of this node|object can not be found/i;
const EXTENSION = /(extension:\/\/|webkit-masked-url:)/;

/** The first place in the site's own files the error passed through. */
function ownPlace(stack: string, scripts: string): { file: string; at: string } | undefined {
  for (const [, address = '', line, column] of stack.matchAll(
    /(https?:\/\/[^\s()@]+):(\d+):(\d+)/g,
  ))
    if (address.startsWith(scripts))
      return { file: address.slice(scripts.length), at: `${line}:${column}` };
  return undefined;
}

/** The report of an error, or undefined for one that is not the site's to fix. */
export function errorReport(
  error: unknown,
  crash: boolean,
  { href, scripts, version, userAgent, translated }: ErrorPlace,
): ErrorReport | undefined {
  if (!(error instanceof Error)) return undefined;
  const { name, message, stack = '' } = error;
  const { name: browser, supported } = readBrowser(userAgent);
  if (!supported || NOT_OURS_NAME.test(name) || NOT_OURS_MESSAGE.test(message)) return undefined;
  if (translated && TRANSLATED_MESSAGE.test(message)) return undefined;
  if (EXTENSION.test(stack)) return undefined;
  const place = ownPlace(stack, scripts);
  if (!place) return undefined;
  const hash = href.includes('#') ? href.slice(href.indexOf('#')) : '';
  return parseErrorReport({
    message: cleanMessage(`${name}: ${message}`),
    ...place,
    screen: errorScreen(hash),
    version,
    browser,
    crash,
  });
}

/** The errors this device has already sent, of one version. */
export interface SentErrors {
  version: string;
  sent: string[];
}
/** A device sends this many different errors of a version, and no more. */
export const ERRORS_PER_DEVICE = 20;

/** What an error is known by: the Worker counts by the same three. */
export const errorKey = ({ message, file }: ErrorReport): string => `${file} ${message}`;

/** The saved list, read back; one of another version, or that does not read, is empty. */
export function readSent(raw: string | null, version: string): SentErrors {
  try {
    const saved: unknown = JSON.parse(raw ?? 'null');
    if (typeof saved === 'object' && saved !== null && Reflect.get(saved, 'version') === version) {
      const sent: unknown = Reflect.get(saved, 'sent');
      if (Array.isArray(sent))
        return {
          version,
          sent: sent.filter((k): k is string => typeof k === 'string').slice(0, ERRORS_PER_DEVICE),
        };
    }
  } catch {
    // Read as nothing sent.
  }
  return { version, sent: [] };
}
