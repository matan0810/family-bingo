import { useSyncExternalStore } from 'react';

const SHOWN_MS = 4000;
let toastNow = { text: '', shown: false };
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: typeof toastNow) {
  toastNow = next;
  for (const listener of listeners) listener();
}

/** A short message over the bottom of the screen; a new one takes the place of the last. */
export function toast(text: string) {
  clearTimeout(timer);
  set({ text, shown: true });
  // The text stays while it slides away.
  timer = setTimeout(() => set({ text, shown: false }), SHOWN_MS);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const useToast = () => useSyncExternalStore(subscribe, () => toastNow);
