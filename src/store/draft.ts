/** The founders' changes to the game's settings, until "save" writes them (firebase/settings.ts). */
import { MAX_PLAYERS } from '../../shared/game/config';
import { without } from '../../shared/game/logic';
import type { Config } from '../../shared/game/types';
import { strings } from '../i18n/current';

export interface Draft {
  title: string;
  players: string[];
  admins: string[];
  code: string;
}

/** What a part of the settings needs to show the draft and change it; null drops it. */
export interface DraftProps {
  draft: Draft;
  onEdit: (draft: Draft | null) => void;
}

/** Admins in the players' order, so turning one off and on again is not a change. */
const inOrder = (players: readonly string[], admins: readonly string[]) =>
  players.filter((p) => admins.includes(p));

export const draftOf = ({ title, players, admins }: Config): Draft => ({
  title,
  players,
  admins: inOrder(players, admins),
  code: '',
});

export const isDirty = (draft: Draft, config: Config) =>
  JSON.stringify({ ...draft, title: draft.title.trim(), code: draft.code.trim() }) !==
  JSON.stringify(draftOf(config));

/** With one more player, or null after saying why not. */
export function withPlayer(draft: Draft, typed: string): Draft | null {
  const t = strings();
  const name = typed.trim();
  const refuse = (why: string) => {
    window.alert(why);
    return null;
  };
  // Names are document ids, which cannot hold these.
  if (!name || /[/.#$[\]]/.test(name)) return refuse(t.badName);
  if (draft.players.includes(name)) return refuse(t.nameExists);
  if (draft.players.length >= MAX_PLAYERS) return refuse(t.tooMany(MAX_PLAYERS));
  return { ...draft, players: [...draft.players, name] };
}

export const withAdmin = (draft: Draft, p: string): Draft => ({
  ...draft,
  admins: inOrder(
    draft.players,
    draft.admins.includes(p) ? without(draft.admins, p) : [...draft.admins, p],
  ),
});
