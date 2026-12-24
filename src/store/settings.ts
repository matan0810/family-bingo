/** The founders' settings: a draft, written by "save". Removing a player acts at once. */
import { MAX_PLAYERS, MIN_CODE, MIN_PLAYERS } from '../../shared/game/config';
import { involves, without } from '../../shared/game/logic';
import type { Config } from '../../shared/game/types';
import { strings } from '../i18n/current';
import { toast } from '../ui/toast';
import { getState } from './store';
import { remove, saveConfig, set } from './write';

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

/** Whether everything was saved. */
export async function saveDraft(draft: Draft): Promise<boolean> {
  const t = strings();
  const code = draft.code.trim();
  if (code && code.length < MIN_CODE) {
    window.alert(t.codeShort(MIN_CODE));
    return false;
  }
  if (code && !window.confirm(t.codeAsk(code))) return false;
  const { players, admins } = draft;
  if (!(await saveConfig({ title: draft.title.trim(), players, admins }))) return false;
  if (code && !(await set('config', 'secret', { code }))) return false;
  toast(t.saved);
  return true;
}

/** Serious, so on its own: what leaves the game is spelled out, and the name typed. */
export async function removePlayer(p: string, dirty: boolean) {
  const { items, config, game, claims } = getState();
  const t = strings();
  if (!p) return window.alert(t.removeChoose);
  if (game.status !== 'entry' || config.founders.includes(p) || !config.players.includes(p)) return;
  if (dirty) return window.alert(t.removeUnsaved);
  if (config.players.length <= MIN_PLAYERS) return window.alert(t.removeTooFew(MIN_PLAYERS));
  const device = claims[p] !== undefined;
  const answer = window.prompt(
    t.removePlayerAsk(p, {
      wrote: items.filter((i) => i.author === p).length,
      about: items.filter((i) => involves(i, p)).length,
      admin: config.admins.includes(p),
      device,
    }),
  );
  if (answer === null) return;
  if (answer.trim() !== p) return window.alert(t.removeMismatch);
  const { players, admins } = config;
  if (!(await saveConfig({ players: without(players, p), admins: without(admins, p) }))) return;
  if (device) await remove('players', p);
  toast(t.removeDone(p));
}

export async function freeName(p: string) {
  if (!window.confirm(strings().freeAsk(p))) return;
  if (await remove('players', p)) toast(strings().freed(p));
}
