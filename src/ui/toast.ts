import { createValue } from '../hooks/value';

const SHOWN_MS = 4000;
const now = createValue({ text: '', shown: false });
let timer: ReturnType<typeof setTimeout> | undefined;

/** A short message over the bottom of the screen; a new one takes the place of the last. */
export function toast(text: string) {
  clearTimeout(timer);
  now.set({ text, shown: true });
  // The text stays while it slides away.
  timer = setTimeout(() => now.set({ text, shown: false }), SHOWN_MS);
}

export const useToast = now.useValue;
