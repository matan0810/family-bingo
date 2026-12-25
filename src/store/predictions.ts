/** Predictions and their wording: the author edits until the rating ends, raters suggest. */
import type { Item, Suggestion } from '../../shared/game/types';
import { strings } from '../i18n/current';
import * as server from '../server/actions';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { textOf } from './select';
import { closeDialog, getState, openDialog } from './store';

export async function deletePrediction(id: string) {
  const t = strings();
  if (await ask({ text: t.removeAsk, yes: t.remove, danger: true }))
    void server.deletePrediction(id);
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
  const text = typed.trim();
  if (!text || text === textOf(i)) return;
  if (kind === 'edit') await server.setText(i.id, text);
  else if (await server.suggest(i, text)) toast(strings().suggestionSentTo(i.author));
}

export async function acceptSuggestion(suggestion: Suggestion) {
  if (await server.acceptSuggestion(suggestion)) toast(strings().wordingUpdated);
}
