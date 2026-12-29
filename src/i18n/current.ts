import { he } from './he';
import type { Strings } from './strings';

let current: Strings = he;

/** The strings of the language on screen, for actions outside React (toasts, questions). */
export const strings = () => current;
export const setCurrentStrings = (t: Strings) => {
  current = t;
};
