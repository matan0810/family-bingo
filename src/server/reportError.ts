import type { ErrorReport } from '../../shared/errorReport';
import { readSaved, writeSaved } from '../hooks/storage';
import { SAVED } from '../saved';
import { call } from './api';
import { ERRORS_PER_DEVICE, errorKey, errorReport, readSent } from './errorReport';

/**
 * Notes that this device sends the error, or says no: it did already in this version, or it
 * sent enough. A device that cannot save says no as well, or it would send on every visit
 * and be counted as many.
 */
function claim(report: ErrorReport): boolean {
  const { version, sent } = readSent(readSaved(SAVED.errorsSent), report.version);
  const key = errorKey(report);
  if (sent.includes(key) || sent.length >= ERRORS_PER_DEVICE) return false;
  const text = JSON.stringify({ version, sent: [...sent, key] });
  writeSaved(SAVED.errorsSent, text);
  return readSaved(SAVED.errorsSent) === text;
}

/** Sends an error the site met, if it is the site's (`errorReport`); quiet however it goes. */
export async function reportError(error: unknown, crash: boolean): Promise<void> {
  if (!navigator.onLine) return;
  const report = errorReport(error, crash, {
    href: window.location.href,
    scripts: new URL(`${import.meta.env.BASE_URL}assets/`, window.location.origin).href,
    version: __APP_VERSION__,
    userAgent: navigator.userAgent,
    translated: /\btranslated-(ltr|rtl)\b/.test(document.documentElement.className),
  });
  if (report && claim(report)) await call('POST', '/errors', { body: report, nameless: true });
}
