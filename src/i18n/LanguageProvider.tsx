import { useEffect, useMemo, type ReactNode } from 'react';
import { useStored } from '../hooks/storage';
import { SAVED } from '../saved';
import { I18nContext } from './context';
import { setCurrentStrings } from './current';
import { defaultLanguage, isLanguage, STRINGS, type Language } from './strings';

const parse = (value: unknown): Language | undefined => (isLanguage(value) ? value : undefined);
/** Saved only once chosen: until then the browser decides. */
const toSaved = (language: Language | null) => language ?? undefined;

/** The language: the visitor's choice if saved, else the browser's. Sets lang and dir. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [stored, setLanguage] = useStored<Language | null>(SAVED.language, null, parse, toSaved);
  const language =
    stored ??
    defaultLanguage(navigator.languages, Intl.DateTimeFormat().resolvedOptions().timeZone);
  const t = STRINGS[language];

  useEffect(() => {
    setCurrentStrings(t);
    document.documentElement.lang = language;
    document.documentElement.dir = t.dir;
  }, [language, t]);

  const value = useMemo(() => ({ language, t, setLanguage }), [language, t, setLanguage]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
