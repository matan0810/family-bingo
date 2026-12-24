/**
 * The texts of predictions, fetched one by one as the rules allow: items/{id} says only who a
 * prediction is about and who wrote it.
 */
import { useEffect } from 'react';
import { str } from '../game/parse';
import type { Item } from '../../shared/game/types';
import { getDoc, ref } from './firebase';
import { getState, update, useGame, type State } from './store';

/** Counts the times refused texts were forgotten, so an answer from before one is not kept. */
let round = 0;

export const fetchText = async (id: string) =>
  str((await getDoc(ref('texts', id))).data(), 'text') || null;

async function need(ids: readonly string[]) {
  const missing = ids.filter((id) => !(id in getState().texts));
  if (!missing.length) return;
  update({
    texts: { ...getState().texts, ...Object.fromEntries(missing.map((id) => [id, 'loading'])) },
  });
  const asked = round;
  const got = await Promise.all(
    missing.map(async (id) => [id, await fetchText(id).catch(() => null)] as const),
  );
  const texts: State['texts'] = { ...getState().texts };
  for (const [id, text] of got)
    if (text === null && asked !== round) Reflect.deleteProperty(texts, id);
    else texts[id] = { text };
  update({ texts });
}

export const setTextHere = (id: string, text: string | null) =>
  update({ texts: { ...getState().texts, [id]: { text } } });

/** Reads the texts held here again, keeping each until its new one comes. */
export async function refreshTexts() {
  const held = Object.entries(getState().texts).filter(
    ([, one]) => one !== 'loading' && one.text !== null,
  );
  const got = await Promise.all(
    held.map(async ([id]) => [id, { text: await fetchText(id).catch(() => null) }] as const),
  );
  const fresh = got.filter(([, { text }]) => text !== null);
  update({ texts: { ...getState().texts, ...Object.fromEntries(fresh) } });
}

/** Forgets the texts that could not be read, so that what is on screen asks for them again. */
export function retryTexts() {
  round++;
  const { texts } = getState();
  const kept = Object.entries(texts).filter(([, held]) => held === 'loading' || held.text !== null);
  if (kept.length < Object.keys(texts).length) update({ texts: Object.fromEntries(kept) });
}

/** Asks for the texts a component shows. */
export function useTexts(items: readonly Item[]) {
  const { texts } = useGame();
  const missing = items
    .filter((i) => i.text === undefined && !(i.id in texts))
    .map((i) => i.id)
    .join(' ');
  useEffect(() => {
    if (missing) void need(missing.split(' '));
  }, [missing]);
}
