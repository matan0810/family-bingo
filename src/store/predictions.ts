/** Predictions and their wording: the author edits until the rating ends, raters suggest. */
import { backend } from '@backend';
import type { Item, Suggestion } from '../../shared/game/types';
import { strings } from '../i18n/current';
import { toast } from '../ui/toast';
import { textOf } from './select';
import { closeDialog, getState, openDialog } from './store';
import { setTextHere } from './texts';

export const addPrediction = (about: string[], text: string) => backend.addPrediction(about, text);
export const rate = (id: string, stars: number) => backend.rate(id, stars);

export function deletePrediction(id: string) {
  if (window.confirm(strings().removeAsk)) void backend.deletePrediction(id);
}

// ---- wording ----

export const openEdit = (i: Item) => openDialog({ kind: 'edit', id: i.id });
export function openSuggest(i: Item) {
  if (getState().claims[i.author] === undefined) toast(strings().noDevice);
  else openDialog({ kind: 'suggest', id: i.id });
}

/** Saves the author's new text, or sends the author a rater's suggestion. */
export async function saveWording(kind: 'edit' | 'suggest', i: Item, typed: string) {
  closeDialog();
  const s = getState();
  const text = typed.trim();
  const before = textOf(s, i);
  if (!text || text === before) return;
  if (kind === 'edit') {
    // Shown at once: with no reception the write waits, and so would the new text.
    setTextHere(i.id, text);
    if (!(await backend.setText(i.id, text))) setTextHere(i.id, before);
    return;
  }
  if (await backend.suggest(i, text)) toast(strings().suggestionSentTo(i.author));
}

export async function acceptSuggestion(suggestion: Omit<Suggestion, 'from'>) {
  const { item, text } = suggestion;
  const held = getState().texts[item];
  const before = held && held !== 'loading' ? held.text : null;
  setTextHere(item, text);
  if (await backend.acceptSuggestion(suggestion)) toast(strings().wordingUpdated);
  else setTextHere(item, before);
}
export const declineSuggestion = (id: string) => void backend.declineSuggestion(id);
