import { readSaved, readStored } from '../hooks/storage';
import { SAVED } from '../saved';
import { loadWords } from './load';
import { defaultLanguage, isLanguage, type Language } from './strings';

export const parse = (value: unknown): Language | undefined =>
  isLanguage(value) ? value : undefined;
/** Saved only once chosen: until then the browser decides. */
export const toSaved = (language: Language | null) => language ?? undefined;
export const orDefault = (chosen: Language | null) =>
  chosen ?? defaultLanguage(navigator.languages, Intl.DateTimeFormat().resolvedOptions().timeZone);

/** The language of this visit. */
export const chosenLanguage = () => orDefault(readStored(readSaved(SAVED.language), null, parse));

/**
 * The words of this visit's language, before the first screen. Without them the site opens all the
 * same, in Hebrew.
 */
export const firstWords = () => loadWords(chosenLanguage()).catch(() => undefined);
