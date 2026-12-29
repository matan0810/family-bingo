import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import type { Answer, Why } from '../server/api';

interface Options<T> {
  /** Whether to ask now. */
  wanted?: boolean;
  /** What it is asked about: another asks again. */
  about?: string;
  /** What is known before the server answers. */
  first?: () => T | null;
}

/** What the server answers, for a screen that shows it. An answer that comes too late is dropped. */
export function useAnswer<T>(
  ask: () => Promise<Answer<T>>,
  { wanted = true, about = '', first = () => null }: Options<T> = {},
) {
  const [body, set] = useState(first);
  /** Why the last one failed; what came before it stays. */
  const [why, setWhy] = useState<Why | null>(null);
  const [tries, setTries] = useState(0);
  const asked = useEffectEvent(ask);
  useEffect(() => {
    if (!wanted) return;
    let here = true;
    void asked().then((answer) => {
      if (!here) return;
      setWhy(answer.ok ? null : answer.why);
      if (answer.ok) set(answer.body);
    });
    return () => {
      here = false;
    };
  }, [wanted, about, tries]);
  const again = useCallback(() => setTries((n) => n + 1), []);
  return { body, why, again, set };
}
