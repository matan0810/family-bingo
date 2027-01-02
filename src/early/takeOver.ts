import { flushSync } from 'react-dom';
import { BUSY, EARLY, PRESSED } from './names';

const buttonsOf = (screen: Element | null) => [...(screen?.querySelectorAll('button') ?? [])];

/**
 * Draws the site in place of the early screen (show.ts), and then does what was tapped there: the
 * buttons are the same, in the same order.
 */
export function takeOver(root: HTMLElement, draw: () => void) {
  const early = root.querySelector(EARLY);
  if (!early) return draw();
  const before = buttonsOf(early);
  const focused = before.findIndex((button) => button === document.activeElement);
  flushSync(draw);
  // The same screen is there already: it does not come in again.
  for (const animation of root.getAnimations({ subtree: true }))
    if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
  const after = buttonsOf(root.querySelector('[data-stage="signin"]'));
  if (after.length !== before.length) return;
  after[focused]?.focus();
  // One by one: each tap is on the screen that the last one left.
  const tap = (button: HTMLElement | undefined) => flushSync(() => button?.click());
  before.forEach((button, k) => {
    const now = after[k];
    if (button.getAttribute(PRESSED) !== now?.getAttribute(PRESSED)) tap(now);
  });
  tap(after[before.findIndex((button) => button.hasAttribute(BUSY))]);
}
