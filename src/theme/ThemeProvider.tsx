import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { readSaved, useOtherTabs, writeSaved } from '../hooks/storage';
import { SAVED } from '../saved';
import { readChoice, ThemeContext, type ThemeChoice } from './theme';

const DEVICE_DARK = '(prefers-color-scheme: dark)';

/**
 * The theme follows the device until the visitor chooses light or dark; the choice then wins
 * (`data-dark` on <html>, set before the first paint by public/theme-init.js).
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useState(() => readChoice(readSaved(SAVED.theme)));
  const [device, setDevice] = useState(() => window.matchMedia(DEVICE_DARK).matches);
  const dark = choice ? choice === 'dark' : device;
  useOtherTabs(
    SAVED.theme,
    useCallback(() => setChoice(readChoice(readSaved(SAVED.theme))), []),
  );

  useEffect(() => {
    const query = window.matchMedia(DEVICE_DARK);
    const follow = () => setDevice(query.matches);
    query.addEventListener('change', follow);
    return () => query.removeEventListener('change', follow);
  }, []);

  useEffect(() => {
    document.documentElement.toggleAttribute('data-dark', dark);
  }, [dark]);

  const choose = (next: ThemeChoice) => {
    writeSaved(SAVED.theme, next);
    setChoice(next);
  };
  return <ThemeContext.Provider value={{ choice, choose, dark }}>{children}</ThemeContext.Provider>;
}
