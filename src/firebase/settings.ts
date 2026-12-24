/** Saving the founders' settings. Removing a player acts at once. */
import { MIN_CODE, MIN_PLAYERS } from '../../shared/game/config';
import { involves, without } from '../../shared/game/logic';
import { strings } from '../i18n/current';
import type { Draft } from '../store/draft';
import { getState } from '../store/store';
import { toast } from '../ui/toast';
import { remove, saveConfig, set } from './write';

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
