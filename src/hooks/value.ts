import { useSyncExternalStore } from 'react';

/** A value kept outside React, for code outside it to change and components to follow. */
export function createValue<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  const get = () => value;
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  return {
    get,
    set: (next: T) => {
      value = next;
      // A copy: a listener may set again, or leave.
      for (const listener of [...listeners]) listener();
    },
    subscribe,
    useValue: () => useSyncExternalStore(subscribe, get),
  };
}
