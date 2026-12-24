import { createContext, useContext } from 'react';

/** The visitor's choice, or null: follow the device. */
export type ThemeChoice = 'dark' | 'light' | null;

export interface Theme {
  choice: ThemeChoice;
  choose: (choice: ThemeChoice) => void;
}

export const ThemeContext = createContext<Theme>({ choice: null, choose: () => undefined });

export const useTheme = (): Theme => useContext(ThemeContext);

/** The choice as saved: the bare word, which public/theme-init.js reads too. */
export const readChoice = (saved: string | null): ThemeChoice =>
  saved === 'dark' || saved === 'light' ? saved : null;
