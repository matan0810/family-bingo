/** What a device puts in order by itself: predictions of the first version, old suggestions. */
import { getState } from '../store/store';
import { setTextHere } from '../store/texts';
import { db, newRef, ref, serverTimestamp, writeBatch } from './firebase';
import { removeQuietly } from './write';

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
