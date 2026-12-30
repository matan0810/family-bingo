import type { Language } from '../i18n/strings';
import type { Answer } from '../server/api';

/** The privacy page the owner's sites share (repository `matan0810.github.io`): Hebrew, then English. */
const PAGE = 'https://matan0810.github.io/privacy.html';
/** Where it is read as a page of its own. */
export const ADDRESS: Record<Language, string> = { he: PAGE, en: `${PAGE}#en` };
/** The part of the page that is in English. */
const ENGLISH = '.language';

/** What the page holds, title and first links aside, or null when it is not built as it was. */
function contentOf(page: Document, language: Language): Element[] | null {
  const root = page.querySelector(language === 'en' ? `main > ${ENGLISH}` : 'main');
  if (!root) return null;
  const all = [...root.children];
  const title = all.findIndex((one) => one.matches('h1'));
  const content = all.slice(title + 1).filter((one) => !one.matches(ENGLISH));
  return title >= 0 && content.some((one) => one.matches('h2')) ? content : null;
}

/**
 * The page as it stands now, so that its text is kept in one place. It is on this very origin; read
 * by a request that parses it into a document of its own, where nothing runs.
 */
export function fetchPrivacy(language: Language): Promise<Answer<Element[]>> {
  return new Promise((done) => {
    const request = new XMLHttpRequest();
    request.open('GET', new URL(PAGE).pathname);
    request.responseType = 'document';
    request.timeout = 10_000;
    request.onload = () => {
      const page: unknown = request.response;
      const content =
        request.status === 200 && page instanceof Document ? contentOf(page, language) : null;
      done(content ? { ok: true, body: content } : { ok: false, why: 'failed' });
    };
    request.onerror = request.ontimeout = () => done({ ok: false, why: 'none' });
    request.send();
  });
}
