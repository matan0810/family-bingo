import { strings } from '../i18n/current';

/** For what cannot be undone: typing the word is deliberate, a stray tap on OK is not. */
export function typedWord(what: string) {
  const { typeWord, typeAsk } = strings();
  return window.prompt(typeAsk(what, typeWord))?.trim().toLowerCase() === typeWord;
}
