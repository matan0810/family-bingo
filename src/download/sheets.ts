import { listOf } from '../i18n/listOf';
import { isAudit } from '../../shared/audit';
import type { Strings } from '../i18n/strings';
import type { GameData } from './data';
import type { Cell, Sheet } from './xlsx';

const time = (at: string | null): Cell => (at === null ? null : new Date(at));

/** The data as tables, one a sheet; one with nothing in it is left out. */
export function sheetsOf(data: GameData, t: Strings): Sheet[] {
  const c = t.columns;
  const names = (of: readonly string[]) => listOf(t.locale, of);
  const all: Sheet[] = [
    {
      name: t.sheets.results,
      head: [c.place, c.player, c.marked, c.cells, c.bingoAt, c.fullAt],
      rows: data.results.map((r) => [
        r.place,
        r.player,
        r.marked,
        r.cells,
        time(r.bingoAt),
        time(r.fullAt),
      ]),
    },
    {
      name: t.sheets.predictions,
      head: [c.prediction, c.about, c.author, c.stars, c.markedBy],
      rows: data.predictions.map((p) => [
        p.text,
        p.about.length ? names(p.about) : t.general,
        p.author,
        p.stars === null ? null : Math.round(p.stars * 10) / 10,
        names(p.markedBy.map((m) => m.player)),
      ]),
    },
    {
      name: t.sheets.cards,
      head: [c.player, c.cell, c.prediction, c.markedAt],
      rows: data.cards.map((x) => [x.player, x.cell, x.prediction, time(x.markedAt)]),
    },
    {
      name: t.sheets.past,
      head: [c.game, c.endedAt, c.place, c.player, c.marked, c.cells],
      rows: data.pastGames.flatMap((g) =>
        g.results.map((r) => [g.title, time(g.endedAt), r.place, r.player, r.marked, g.size ** 2]),
      ),
    },
    {
      name: t.sheets.log,
      head: [c.when, c.player, c.what],
      rows: (data.log ?? []).map((e) => [
        time(e.at),
        e.what === 'owner.change' ? t.group.site : (e.who ?? t.group.former),
        isAudit(e.what) ? t.group.logged[e.what](e.whom ?? t.group.former) : e.what,
      ]),
    },
  ];
  const full = all.filter((sheet) => sheet.rows.length > 0);
  // A workbook has at least one sheet.
  return full.length ? full : all.slice(1, 2);
}
