import { again } from '../load/again';
import { he } from './he';
import type { Language, Strings } from './strings';

/**
 * The words of each language. Hebrew is most visitors' and comes with the site; the others are
 * downloaded when they are wanted.
 */
const words: Partial<Record<Language, Strings>> = { he };
const english = again(() => import('./en'), 'en');

/** A language's words, if they are here. */
export const wordsOf = (language: Language) => words[language];

export async function loadWords(language: Language): Promise<Strings> {
  return (words[language] ??= (await english()).en);
}
