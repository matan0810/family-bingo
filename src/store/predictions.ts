/** Predictions and their wording: the author edits until the rating ends, raters suggest. */
import type { Item, Suggestion } from '../../shared/game/types';
import { strings } from '../i18n/current';
import { toast } from '../ui/toast';
import { db, newRef, ref, writeBatch } from './firebase';
import { textOf } from './select';
import { closeDialog, getState, openDialog } from './store';
import { setTextHere } from './texts';
import { add, inBatch, remove, removeQuietly, serverTimestamp, set } from './write';

/** Who a prediction is about, and its text apart from it: the rules guard the text. */
export function addPrediction(about: string[], text: string) {
  const { me } = getState();
  const item = newRef('items');
  setTextHere(item.id, text);
  return inBatch((b) => {
    b.set(item, { about, author: me, weight: 1, at: serverTimestamp() });
    b.set(ref('texts', item.id), { text });
  });
}

export function deletePrediction(id: string) {
  if (!window.confirm(strings().removeAsk)) return;
  void inBatch((b) => {
    b.delete(ref('items', id));
    b.delete(ref('texts', id));
  });
}

const moved = new Set<string>();
/** Predictions of the first version still hold their text; their author's device moves them. */
export function migrate() {
  const { items, me, game } = getState();
  if (!me || game.status !== 'entry') return;
  for (const i of items) {
    const { text } = i;
    if (i.author !== me || text === undefined || moved.has(i.id)) continue;
    moved.add(i.id);
    const item = newRef('items');
    setTextHere(item.id, text);
    const b = writeBatch(db);
    b.set(item, { about: i.about, author: me, weight: 1, at: serverTimestamp() });
    b.set(ref('texts', item.id), { text });
    b.delete(ref('items', i.id));
    b.commit().catch((e: unknown) => console.warn('migrate', e));
  }
}

export function rate(id: string, stars: number) {
  const { me } = getState();
  if (me) void set('ratings', `${id}_${me}`, { item: id, player: me, stars });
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
  if (!text || text === textOf(s, i)) return;
  if (kind === 'edit') {
    // Shown at once: with no reception the write waits, and so would the new text.
    const before = textOf(s, i);
    setTextHere(i.id, text);
    if (!(await set('texts', i.id, { text }))) setTextHere(i.id, before);
    return;
  }
  const sent = await add('suggestions', {
    item: i.id,
    from: s.me,
    fromUid: s.uid,
    toUid: s.claims[i.author],
    text,
    at: serverTimestamp(),
  });
  if (sent) toast(strings().suggestionSentTo(i.author));
}

/** The new text in and the suggestion gone, together. */
export async function acceptSuggestion({ id, item, text }: Omit<Suggestion, 'from'>) {
  const held = getState().texts[item];
  const before = held && held !== 'loading' ? held.text : null;
  setTextHere(item, text);
  const done = await inBatch((b) => {
    b.set(ref('texts', item), { text });
    b.delete(ref('suggestions', id));
  });
  if (done) toast(strings().wordingUpdated);
  else setTextHere(item, before);
}
export const declineSuggestion = (id: string) => void remove('suggestions', id);

const cleaned = new Set<string>();
/** Suggestions live only while rating, and only for predictions that still exist. */
export function cleanSuggestions() {
  const { suggestionsIn, suggestionsOut, game, items } = getState();
  for (const { id, item } of [...suggestionsIn, ...suggestionsOut]) {
    if (cleaned.has(id) || (game.status === 'rate' && items.some((i) => i.id === item))) continue;
    cleaned.add(id);
    void removeQuietly('suggestions', id);
  }
}
