import { createContext, useContext } from 'react';
import { he } from './he';
import type { Language, Strings } from './strings';

export interface I18n {
  language: Language;
  t: Strings;
  setLanguage: (language: Language) => void;
}

export const I18nContext = createContext<I18n>({
  language: 'he',
  t: he,
  setLanguage: () => undefined,
});

export function useI18n() {
  return useContext(I18nContext);
}
