/**
 * What shows while the site's code is on its way: a small script of its own, run before it
 * (scripts/early.ts). Whoever is not signed in sees the first screen at once, in their language;
 * everyone else, and whoever has the code on the device already, the mark alone.
 */
import { readSaved } from '../hooks/storage';
import { chosenLanguage } from '../i18n/chosen';
import { readRoute } from '../router/address';
import { SAVED } from '../saved';
import { BUSY, EARLY, PRESSED, templateOf } from './names';

const root = document.getElementById('root');
const language = chosenLanguage();
const isFirstScreen =
  readSaved(SAVED.account) === null && !readRoute(window.location.hash).parts.length;
const isHere = Boolean('serviceWorker' in navigator && navigator.serviceWorker.controller);

const copyOf = (name: string) => {
  const template = document.getElementById(templateOf(name));
  return template instanceof HTMLTemplateElement ? template.content.cloneNode(true) : '';
};

/** Answers a tap at once; what it asks for is done when the code is here (takeOver.ts). */
function answerTaps(screen: HTMLElement) {
  let failed = false;
  window.addEventListener('error', (e) => (failed ||= e.target instanceof HTMLScriptElement), true);
  screen.addEventListener('click', ({ target }) => {
    const button = target instanceof Element ? target.closest('button') : null;
    if (!button) return;
    // The code did not come: the tap asks for it again.
    if (failed) return window.location.reload();
    const pressed = button.getAttribute(PRESSED);
    if (pressed !== null) {
      screen.querySelector('.beckon')?.classList.remove('beckon');
      return button.setAttribute(PRESSED, String(pressed !== 'true'));
    }
    for (const other of screen.querySelectorAll(`[${BUSY}]`)) other.removeAttribute(BUSY);
    button.setAttribute(BUSY, 'true');
  });
}

if (isFirstScreen && !isHere) {
  document.documentElement.lang = language;
  root?.replaceChildren(copyOf(language));
  const screen = root?.querySelector<HTMLElement>(EARLY);
  if (screen) {
    document.documentElement.dir = screen.dir;
    answerTaps(screen);
  }
} else root?.replaceChildren(copyOf('mark'));
