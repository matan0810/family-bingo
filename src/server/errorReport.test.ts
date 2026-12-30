import { describe, expect, it } from 'vitest';
import {
  ERRORS_PER_DEVICE,
  errorReport,
  errorScreen,
  readBrowser,
  readSent,
  type ErrorPlace,
} from './errorReport';

const scripts = 'https://site.test/project/assets/';
const CHROME =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const place: ErrorPlace = {
  href: 'https://site.test/project/#/settings?at=x',
  scripts,
  version: '1.21.0',
  userAgent: CHROME,
  translated: false,
};
const error = (message: string, stack = `at f (${scripts}main-A1.js:3:44)`, name = 'TypeError') =>
  Object.assign(new Error(message), { name, stack });

describe('errorReport', () => {
  it('says what fell and where, from the first of the site’s own files', () => {
    const stack = `TypeError: x\n    at Array.map (<anonymous>)\n    at g (${scripts}Settings-B2.js:1:20)\n    at f (${scripts}main-A1.js:3:44)`;
    expect(errorReport(error('x is not a function', stack), true, place)).toEqual({
      message: 'TypeError: x is not a function',
      file: 'Settings-B2.js',
      at: '1:20',
      screen: 'settings',
      version: '1.21.0',
      browser: 'Chrome 140 · Android',
      crash: true,
    });
    const firefox = `g@${scripts}Settings-B2.js:1:20\nf@${scripts}main-A1.js:3:44`;
    expect(errorReport(error('x', firefox), false, place)?.file).toBe('Settings-B2.js');
  });

  it.each([
    ['no error at all', 'thrown text', {}],
    ['the network', error('Failed to fetch'), {}],
    ['the network, in Safari', error('Load failed'), {}],
    [
      'a file of an older release',
      error('Failed to fetch dynamically imported module: https://x.test/a.js'),
      {},
    ],
    ['the server', error('HTTP 503', undefined, 'Error'), {}],
    ['a request stopped', error('The user aborted a request.', undefined, 'AbortError'), {}],
    ['another page for an answer', error('Unexpected token <', undefined, 'SyntaxError'), {}],
    ['a full storage', error('full', undefined, 'QuotaExceededError'), {}],
    ['a notice of the browser', error('ResizeObserver loop completed'), {}],
    ['another script', error('x', 'at f (https://other.test/a.js:1:1)'), {}],
    ['no place', error('x', ''), {}],
    [
      'an extension',
      error('x', `at a (chrome-extension://abc/b.js:1:1)\n at f (${scripts}main-A1.js:3:4)`),
      {},
    ],
    ['a translated page', error("Failed to execute 'removeChild' on 'Node'"), { translated: true }],
    ['an old browser', error('x'), { userAgent: CHROME.replace('140', '90') }],
  ])('leaves out %s', (_what, thrown, more) => {
    expect(errorReport(thrown, false, { ...place, ...more })).toBeUndefined();
  });

  it('keeps the same error of the page when nothing translated it', () => {
    const thrown = error("Failed to execute 'removeChild' on 'Node'");
    expect(errorReport(thrown, false, place)).toBeDefined();
  });
});

describe('errorScreen', () => {
  it.each([
    ['', 'home'],
    ['#/', 'home'],
    ['#/settings', 'settings'],
    ['#/%D7%90?x', 'home'],
    ['#/signed-in/abc.def', 'signed-in'],
    ['#/report', 'report'],
  ])('%s is %s', (hash, screen) => {
    expect(errorScreen(hash)).toBe(screen);
  });
});

describe('readBrowser', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';
  const phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';
  it.each([
    [`${mac} (KHTML, like Gecko) Version/18.1 Safari/605.1.15`, 'Safari 18 · Mac'],
    [`${phone} (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1`, 'Chrome 140 · iOS'],
    [`${CHROME} SamsungBrowser/28.0`, 'Samsung 28 · Android'],
    [`${CHROME} Edg/140.0`, 'Edge 140 · Android'],
    [
      'Mozilla/5.0 (Windows NT 10.0; rv:140.0) Gecko/20100101 Firefox/140.0',
      'Firefox 140 · Windows',
    ],
    ['something else', 'Other · Other'],
  ])('%s', (userAgent, name) => {
    expect(readBrowser(userAgent)).toEqual({ name, supported: true });
  });
});

describe('readSent', () => {
  it('reads what was sent of this version, and nothing of another or a bad one', () => {
    const saved = (value: unknown) => readSent(JSON.stringify(value), '1.0.0').sent;
    expect(saved({ version: '1.0.0', sent: ['a', 3, 'b'] })).toEqual(['a', 'b']);
    expect(saved({ version: '0.9.0', sent: ['a'] })).toEqual([]);
    expect(saved({ version: '1.0.0', sent: 'a' })).toEqual([]);
    expect(saved({ version: '1.0.0', sent: Array(50).fill('a') })).toHaveLength(ERRORS_PER_DEVICE);
    expect(readSent('{', '1.0.0').sent).toEqual([]);
    expect(readSent(null, '1.0.0').sent).toEqual([]);
  });
});
