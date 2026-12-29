/** Predictions and their wording: the author edits until the rating ends, raters suggest. */
import type { Item, Suggestion } from '../../shared/game/types';
import { strings } from '../i18n/current';
import * as server from '../server/actions';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { finishDialog, getState, openDialog } from './store';

export async function deletePrediction(id: string) {
  const t = strings();
  const { dialog } = getState();
  if (!(await ask({ text: t.removeAsk, yes: t.remove, danger: true }))) return;
  if (await server.deletePrediction(id)) finishDialog(dialog);
}

// ---- wording ----

export const openEdit = (i: Item) => openDialog({ kind: 'edit', id: i.id });
export function openSuggest(i: Item) {
  if (getState().claims[i.author] === undefined) toast(strings().noDevice);
  else openDialog({ kind: 'suggest', id: i.id });
}

/** Saves the author's new text, or sends the author a rater's. It stays open if that failed. */
export async function saveWording(kind: 'edit' | 'suggest', i: Item, text: string) {
  const t = strings();
  const { dialog } = getState();
  const kept = await (kind === 'edit' ? server.setText(i.id, text) : server.suggest(i, text));
  if (!kept) return;
  finishDialog(dialog);
  toast(kind === 'edit' ? t.saved : t.suggestionSentTo(i.author));
}

export async function acceptSuggestion(suggestion: Suggestion) {
  if (await server.acceptSuggestion(suggestion)) toast(strings().wordingUpdated);
}
