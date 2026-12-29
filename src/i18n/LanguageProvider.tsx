import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useStored } from '../hooks/storage';
import { SAVED } from '../saved';
import { toast } from '../ui/toast';
import { orDefault, parse, toSaved } from './chosen';
import { I18nContext } from './context';
import { setCurrentStrings, strings } from './current';
import { he } from './he';
import { loadWords, wordsOf } from './load';
import type { Language } from './strings';

/** The language: the visitor's choice if saved, else the browser's. Sets lang and dir. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [stored, setLanguage] = useStored<Language | null>(SAVED.language, null, parse, toSaved);
  const wanted = orDefault(stored);
  // The last one whose words are here stays on screen until the next one's are.
  const [here, setHere] = useState<Language>(wordsOf(wanted) ? wanted : 'he');
  const language = wordsOf(wanted) ? wanted : here;
  const t = wordsOf(language) ?? he;

  useEffect(() => {
    let last = true;
    loadWords(wanted).then(
      () => last && setHere(wanted),
      () => last && toast(strings().group.refused.none),
    );
    return () => {
      last = false;
    };
  }, [wanted]);

  useEffect(() => {
    setCurrentStrings(t);
    document.documentElement.lang = language;
    document.documentElement.dir = t.dir;
  }, [language, t]);

  const value = useMemo(() => ({ language, t, setLanguage }), [language, t, setLanguage]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
