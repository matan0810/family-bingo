import { createValue } from '../hooks/value';

export interface Question {
  /** The question on the first line; what it means under it, a line each. */
  text: string;
  /** What going ahead is called. None: it only tells, and there is nothing to choose. */
  yes?: string;
  danger?: boolean;
  /** For what cannot be undone: typed first, so that a stray tap is never enough. */
  word?: string;
  /** Shown to be copied by hand. */
  copy?: string;
}
interface Asked extends Question {
  answer: (yes: boolean) => void;
}

const asked = createValue<Asked | null>(null);
export const useQuestion = asked.useValue;

/** Asks in a window of the site (AskDialog). Another question answers the last one with no. */
export function ask(question: Question): Promise<boolean> {
  asked.get()?.answer(false);
  return new Promise((resolve) => {
    asked.set({
      ...question,
      answer: (yes) => {
        asked.set(null);
        resolve(yes);
      },
    });
  });
}
