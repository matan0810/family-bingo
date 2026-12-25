import { createValue } from '../hooks/value';

interface Shown {
  text: string;
  shown: boolean;
  /** Takes back what the message tells of. */
  undo?: (() => void) | undefined;
}

const SHOWN_MS = 4000;
/** Long enough to notice a mistake, and reach the button. */
const UNDO_MS = 7000;
const now = createValue<Shown>({ text: '', shown: false });
let timer: ReturnType<typeof setTimeout> | undefined;

/** A short message over the bottom of the screen; a new one takes the place of the last. */
export function toast(text: string, undo?: () => void) {
  clearTimeout(timer);
  now.set({ text, shown: true, undo });
  timer = setTimeout(hideToast, undo ? UNDO_MS : SHOWN_MS);
}
/** The text stays while it slides away. */
export function hideToast() {
  clearTimeout(timer);
  now.set({ text: now.get().text, shown: false });
}

export const { get: getToast, useValue: useToast } = now;
