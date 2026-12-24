/** Backup, restore and the wipes: only what the rules let this device read and write. */
import { COLORS } from '../../shared/game/config';
import {
  isRecord,
  parseConfig,
  parseGame,
  parseMarks,
  parsePast,
  parseRecord,
  str,
} from '../game/parse';
import { strings } from '../i18n/current';
import { typedWord } from '../ui/ask';
import { toast } from '../ui/toast';
import { getDoc, newRef, ref, serverTimestamp, type Collection } from './firebase';
import { textOf } from '../store/select';
import { getState } from '../store/store';
import { readText } from './actions';
import { clearMarks, inBatch } from './write';

const APP = 'family-bingo';
/** A batch holds up to 500 writes. */
const BATCH = 400;

/** The family code a founder set, or null: the one in the rules is in force, or no reception. */
export async function readCode() {
  try {
    return str((await getDoc(ref('config', 'secret'))).data(), 'code') || null;
  } catch {
    return null;
  }
}

export async function downloadBackup() {
  const s = getState();
  const items = await Promise.all(
    s.items.map(async (i) => ({
      ...i,
      text: await readText(i.id).catch(() => textOf(s, i)),
    })),
  );
  const code = await readCode();
  const backup = {
    app: APP,
    version: 1,
    at: new Date().toISOString(),
    by: s.me,
    settings: s.config,
    secret: code === null ? null : { code },
    game: s.game,
    marks: s.marks,
    looks: s.looks,
    players: s.claims,
    items,
    ratings: s.ratings,
    history: s.pastGames,
  };
  const link = document.createElement('a');
  const file = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  link.href = URL.createObjectURL(file);
  link.download = `bingo-backup-${backup.at.slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  toast(strings().backupDone);
}

/** A backup file, checked. */
export function parseBackup(text: string) {
  const raw: unknown = JSON.parse(text);
  const config = isRecord(raw) && raw.app === APP ? parseConfig(raw.settings) : null;
  if (!isRecord(raw) || !config) return null;
  return {
    at: str(raw, 'at'),
    config,
    code: str(raw.secret, 'code'),
    game: isRecord(raw.game) ? parseGame(raw.game) : null,
    marks: parseRecord(raw.marks, parseMarks),
    looks: parseRecord(raw.looks, (e) => (typeof e === 'string' && COLORS.has(e) ? e : null)),
    history: Array.isArray(raw.history) ? raw.history.map((h) => parsePast('', h)) : [],
  };
}

export async function restoreBackup(file: File) {
  const t = strings();
  let backup;
  try {
    backup = parseBackup(await file.text());
  } catch {
    return window.alert(t.restoreUnreadable);
  }
  if (!backup) return window.alert(t.restoreWrong);
  const { config, code, game, marks, looks, history } = backup;
  const s = getState();
  const withHistory = !s.pastGames.length;
  const when = new Date(backup.at).toLocaleString(t.locale);
  if (!window.confirm(t.restoreAsk(when, withHistory))) return;
  // The founders never change, not even here.
  const { founders } = s.config;
  const playing = (p: string) => config.players.includes(p);
  const now = serverTimestamp();
  const done = await inBatch((b) => {
    b.set(ref('config', 'settings'), {
      title: config.title,
      players: [...new Set([...config.players, ...founders])],
      founders,
      admins: config.admins.filter(playing),
    });
    if (code) b.set(ref('config', 'secret'), { code });
    if (game) {
      const { status, cards, size, win } = game;
      b.set(ref('game', 'state'), {
        status,
        cards,
        ...(size && { size }),
        ...(win === 'line' && { win }),
      });
    }
    for (const [p, m] of Object.entries(marks))
      if (playing(p))
        b.set(ref('marks', p), {
          marked: m.marked,
          bingo: m.bingo,
          blackout: m.blackout,
          bingoAt: m.bingo ? now : null,
          blackoutAt: m.blackout ? now : null,
        });
    for (const [p, e] of Object.entries(looks)) if (playing(p)) b.set(ref('looks', p), { e });
    if (withHistory)
      for (const { size, title, results, prophets } of history)
        b.set(newRef('history'), { at: now, size, title, results, prophets });
  });
  if (done) toast(t.restoreDone);
}

// ---- wipes: the typed word makes it deliberate, and a backup downloads first ----

export async function wipeTrip() {
  const s = getState();
  const t = strings();
  if (s.game.status !== 'entry') return window.alert(t.wipeOnlyEntry);
  if (!typedWord(t.wipeAsk(s.items.length, s.ratings.length))) return toast(t.nothingDeleted);
  await downloadBackup();
  const gone: [Collection, string][] = [
    ...s.items.flatMap(({ id }): [Collection, string][] => [
      ['items', id],
      ['texts', id],
    ]),
    ...s.ratings.map((r): [Collection, string] => ['ratings', `${r.item}_${r.player}`]),
    ...[...s.suggestionsIn, ...s.suggestionsOut].map((x): [Collection, string] => [
      'suggestions',
      x.id,
    ]),
  ];
  let done = true;
  for (let k = 0; k < gone.length; k += BATCH) {
    const part = gone.slice(k, k + BATCH);
    done = (await inBatch((b) => part.forEach(([name, id]) => b.delete(ref(name, id))))) && done;
  }
  done = (await inBatch(clearMarks)) && done;
  if (done) toast(t.wipeDone);
}

export async function wipeHistory() {
  const { pastGames } = getState();
  const t = strings();
  if (!pastGames.length) return window.alert(t.noHistory);
  if (!typedWord(t.wipeHistoryAsk(pastGames.length))) return toast(t.nothingDeleted);
  await downloadBackup();
  if (await inBatch((b) => pastGames.forEach((h) => b.delete(ref('history', h.id)))))
    toast(t.wipeHistoryDone);
}
