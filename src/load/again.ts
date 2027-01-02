import { freshAddress } from './freshAddress';

/**
 * Asks for a part of the site that is downloaded when it is needed. When the network drops on the
 * way, its file is asked for once more at a fresh address, and so at every later call, where the
 * browser would go on failing until the page is refreshed. `name` is what the part must hold.
 * Whoever asks while it is on its way waits for the same answer.
 */
export function again<T extends object>(load: () => Promise<T>, name: keyof T): () => Promise<T> {
  let failures = 0;
  let failure: unknown;
  const isPart = (value: unknown): value is T =>
    typeof value === 'object' && value !== null && name in value;
  const ask = async (): Promise<T> => {
    const address = freshAddress(failure, window.location.origin, failures);
    if (!address) return load();
    const part: unknown = await import(/* @vite-ignore */ address);
    if (!isPart(part)) throw new Error('Not a part of the site');
    return part;
  };
  const failed = (error: unknown) => {
    failures += 1;
    // A failure that names no file is no news of where to ask.
    if (freshAddress(error, window.location.origin, failures)) failure = error;
  };
  const askTwice = async () => {
    try {
      return await ask();
    } catch (error) {
      failed(error);
    }
    try {
      return await ask();
    } catch (error) {
      failed(error);
      throw error;
    }
  };
  let onItsWay: Promise<T> | null = null;
  return () =>
    (onItsWay ??= askTwice().finally(() => {
      onItsWay = null;
    }));
}
